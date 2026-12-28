"""
Import WordPress/WooCommerce catalog data into PTA Pickles Django models.

Zero WordPress admin passwords are required or accepted.

Supported --source formats:
  1. Local JSON file (custom PTA export schema, or WooCommerce Store API JSON array)
  2. Local CSV file (see backend/seed/pta_catalog_sample.csv)
  3. Public WordPress base URL (e.g. https://ptapickles.com)
     - Attempts /wp-json/wc/store/v1/products + /products/categories
     - Falls back gracefully to /wp-json/wp/v2/product + /product_cat + /media
       if WooCommerce Store API returns 4xx/5xx (e.g. store in Coming Soon mode).

Usage:
  python manage.py import_wp_catalog --source seed/pta_catalog.json
  python manage.py import_wp_catalog --source seed/pta_catalog_sample.csv
  python manage.py import_wp_catalog --source https://ptapickles.com --download-media
  python manage.py import_wp_catalog --source https://ptapickles.com --dry-run
"""

import csv
import html
import json
import mimetypes
import os
import re
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import urlparse

import requests
from bs4 import BeautifulSoup
from django.conf import settings
from django.core.files import File
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.utils.text import slugify

from store.models import Category, ComboItem, Product, ProductVariant


def strip_html(value: str) -> str:
    if not value:
        return ""
    text = BeautifulSoup(value, "html.parser").get_text(" ", strip=True)
    return html.unescape(re.sub(r"\s+", " ", text)).strip()


def to_decimal(value, default="0.00") -> Decimal:
    if value in (None, ""):
        return Decimal(default)
    cleaned = re.sub(r"[^\d.]", "", str(value))
    if not cleaned:
        return Decimal(default)
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return Decimal(default)


def to_bool(value, default=False) -> bool:
    if isinstance(value, bool):
        return value
    if value in (None, ""):
        return default
    return str(value).strip().lower() in ("1", "true", "yes", "y", "on")


def guess_extension(url: str, content_type: str = "") -> str:
    ext = Path(urlparse(url).path).suffix.lower()
    if ext in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
        return ext
    guessed = mimetypes.guess_extension((content_type or "").split(";")[0].strip())
    return guessed if guessed in (".jpg", ".jpeg", ".png", ".webp", ".gif") else ".jpg"


def split_description_and_ingredients(text: str):
    """Separate trailing 'Ingredients ...' block from description when present."""
    match = re.search(r"\bIngredients\b\s*:?\s*(.+)$", text, flags=re.IGNORECASE)
    if match:
        desc = text[: match.start()].strip()
        ingredients = match.group(1).strip()
        return desc, ingredients
    return text.strip(), ""


class Command(BaseCommand):
    help = "Import products and categories from WooCommerce/WordPress JSON, CSV, or public URL."

    def add_arguments(self, parser):
        parser.add_argument(
            "--source",
            required=True,
            help="Path to JSON/CSV file or public WordPress base URL (e.g. https://ptapickles.com).",
        )
        parser.add_argument(
            "--download-media",
            action="store_true",
            default=True,
            help="Download remote image URLs into MEDIA_ROOT (default: True).",
        )
        parser.add_argument(
            "--no-download-media",
            action="store_true",
            default=False,
            help="Skip downloading remote images and only store source URLs.",
        )
        parser.add_argument(
            "--overwrite-media",
            action="store_true",
            default=False,
            help="Re-download images even if the model already has a local image file.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            default=False,
            help="Parse and log what would be imported without writing to the database.",
        )

    def handle(self, *args, **options):
        source = options["source"].strip()
        download_media = options["download_media"] and not options["no_download_media"]
        overwrite_media = options["overwrite_media"]
        dry_run = options["dry_run"]

        self.stdout.write(self.style.NOTICE(f"Importing catalog from: {source}"))
        if dry_run:
            self.stdout.write(self.style.WARNING("Running in --dry-run mode (no DB writes)."))

        if source.startswith(("http://", "https://")):
            payload = self._fetch_from_wordpress_url(source.rstrip("/"))
        else:
            path = Path(source)
            if not path.exists():
                raise CommandError(f"Source file not found: {source}")
            if path.suffix.lower() == ".json":
                payload = self._load_json(path)
            elif path.suffix.lower() == ".csv":
                payload = self._load_csv(path)
            else:
                raise CommandError("Unsupported file extension. Use .json, .csv, or an http(s) URL.")

        categories_data = payload.get("categories", [])
        products_data = payload.get("products", [])

        self.stdout.write(
            f"Parsed {len(categories_data)} categories and {len(products_data)} products."
        )

        if dry_run:
            for c in categories_data:
                self.stdout.write(f"  [Category] wp_id={c.get('wp_category_id')} slug={c.get('slug')} name={c.get('name')}")
            for p in products_data:
                self.stdout.write(
                    f"  [Product] wp_id={p.get('wp_product_id')} slug={p.get('slug')} "
                    f"name={p.get('name')} price={p.get('price')} best_seller={p.get('is_best_seller')} "
                    f"variants={len(p.get('variants', []))}"
                )
            return

        category_map = self._import_categories(
            categories_data, download_media=download_media, overwrite_media=overwrite_media
        )
        self._import_products(
            products_data,
            category_map,
            download_media=download_media,
            overwrite_media=overwrite_media,
        )
        self.stdout.write(self.style.SUCCESS("Catalog import complete!"))

    # ------------------------------------------------------------------
    # Source loaders
    # ------------------------------------------------------------------
    def _load_json(self, path: Path) -> dict:
        with path.open("r", encoding="utf-8") as fh:
            data = json.load(fh)
        # Accept either {"categories": [...], "products": [...]} or raw WC Store API list
        if isinstance(data, dict):
            return {
                "categories": data.get("categories", []),
                "products": data.get("products", []),
            }
        if isinstance(data, list):
            return self._normalize_wc_store_products(data, [])
        raise CommandError("JSON root must be an object or array.")

    def _load_csv(self, path: Path) -> dict:
        categories_by_slug = {}
        products = []
        with path.open("r", encoding="utf-8-sig", newline="") as fh:
            reader = csv.DictReader(fh)
            for row in reader:
                cat_name = (row.get("category") or "Pickles").strip()
                cat_slug = slugify(row.get("category_slug") or cat_name)
                if cat_slug not in categories_by_slug:
                    categories_by_slug[cat_slug] = {
                        "wp_category_id": int(row["wp_category_id"]) if row.get("wp_category_id") else None,
                        "name": cat_name,
                        "slug": cat_slug,
                        "description": "",
                        "image_source_url": (row.get("category_image") or "").strip(),
                    }
                variants = []
                raw_variants = (row.get("variants") or "").strip()
                if raw_variants:
                    # Format: "100g:45:60|250g:100:120|500g:190:220"
                    for idx, chunk in enumerate(raw_variants.split("|")):
                        parts = [x.strip() for x in chunk.split(":")]
                        if len(parts) >= 2:
                            variants.append(
                                {
                                    "label": parts[0],
                                    "price": str(to_decimal(parts[1])),
                                    "compare_at_price": str(to_decimal(parts[2])) if len(parts) >= 3 and parts[2] else None,
                                    "stock": int(row.get("stock") or 50),
                                    "is_default": idx == 0,
                                }
                            )
                products.append(
                    {
                        "wp_product_id": int(row["wp_product_id"]) if row.get("wp_product_id") else None,
                        "name": (row.get("name") or "").strip(),
                        "slug": (row.get("slug") or slugify(row.get("name") or "")).strip(),
                        "category_slug": cat_slug,
                        "short_description": (row.get("short_description") or "").strip(),
                        "description": (row.get("description") or "").strip(),
                        "ingredients": (row.get("ingredients") or "").strip(),
                        "price": str(to_decimal(row.get("price"))),
                        "compare_at_price": str(to_decimal(row["compare_at_price"])) if row.get("compare_at_price") else None,
                        "max_price": str(to_decimal(row["max_price"])) if row.get("max_price") else None,
                        "weight": (row.get("weight") or "250g").strip(),
                        "stock": int(row.get("stock") or 50),
                        "image_source_url": (row.get("image_url") or "").strip(),
                        "is_best_seller": to_bool(row.get("is_best_seller"), False),
                        "is_active": to_bool(row.get("is_active"), True),
                        "variants": variants,
                    }
                )
        return {"categories": list(categories_by_slug.values()), "products": products}

    def _fetch_from_wordpress_url(self, base_url: str) -> dict:
        session = requests.Session()
        session.headers.update({"User-Agent": "PTAPicklesCatalogImporter/1.0"})

        # Fetch categories from WC Store API or WP v2 product_cat
        raw_cats = []
        for cat_endpoint in (
            f"{base_url}/wp-json/wc/store/v1/products/categories?per_page=100",
            f"{base_url}/wp-json/wp/v2/product_cat?per_page=100",
        ):
            try:
                resp = session.get(cat_endpoint, timeout=20)
                if resp.status_code == 200:
                    raw_cats = resp.json()
                    self.stdout.write(f"Fetched {len(raw_cats)} categories from {cat_endpoint}")
                    break
            except requests.RequestException as exc:
                self.stdout.write(self.style.WARNING(f"Category endpoint failed ({cat_endpoint}): {exc}"))

        # Attempt WooCommerce Store API products first
        wc_products_url = f"{base_url}/wp-json/wc/store/v1/products?per_page=100"
        try:
            resp = session.get(wc_products_url, timeout=25)
            if resp.status_code == 200 and isinstance(resp.json(), list):
                self.stdout.write(f"Fetched products from WooCommerce Store API ({wc_products_url})")
                return self._normalize_wc_store_products(resp.json(), raw_cats)
            self.stdout.write(
                self.style.WARNING(
                    f"WC Store API returned HTTP {resp.status_code}; falling back to /wp-json/wp/v2/product + /media."
                )
            )
        except requests.RequestException as exc:
            self.stdout.write(self.style.WARNING(f"WC Store API unavailable: {exc}"))

        # Fallback: WP REST API v2 product + media
        prod_resp = session.get(f"{base_url}/wp-json/wp/v2/product?per_page=100", timeout=25)
        if prod_resp.status_code != 200:
            raise CommandError(
                f"Both WooCommerce Store API and WP v2 product endpoint failed (HTTP {prod_resp.status_code})."
            )
        wp_products = prod_resp.json()

        media_map = {}
        try:
            media_resp = session.get(f"{base_url}/wp-json/wp/v2/media?per_page=100", timeout=25)
            if media_resp.status_code == 200:
                for m in media_resp.json():
                    media_map[m["id"]] = m.get("source_url", "")
        except requests.RequestException as exc:
            self.stdout.write(self.style.WARNING(f"Media feed skipped: {exc}"))

        cats_by_id = {}
        categories = []
        for idx, c in enumerate(raw_cats):
            if c.get("slug") == "uncategorized":
                continue
            item = {
                "wp_category_id": c.get("id"),
                "name": html.unescape(c.get("name", "")),
                "slug": c.get("slug") or slugify(c.get("name", "")),
                "description": strip_html(c.get("description", "")),
                "image_source_url": (c.get("image") or {}).get("src", "") if isinstance(c.get("image"), dict) else "",
                "display_order": idx,
            }
            categories.append(item)
            cats_by_id[c.get("id")] = item["slug"]

        products = []
        for p in wp_products:
            title = html.unescape((p.get("title") or {}).get("rendered", "")).strip()
            raw_content = strip_html((p.get("content") or {}).get("rendered", ""))
            raw_excerpt = strip_html((p.get("excerpt") or {}).get("rendered", ""))
            desc, ingredients = split_description_and_ingredients(raw_content)
            cat_ids = p.get("product_cat") or []
            cat_slug = next((cats_by_id[cid] for cid in cat_ids if cid in cats_by_id), "pickles")
            feat_id = p.get("featured_media")
            image_url = media_map.get(feat_id, "")
            products.append(
                {
                    "wp_product_id": p.get("id"),
                    "name": title,
                    "slug": p.get("slug") or slugify(title),
                    "category_slug": cat_slug,
                    "short_description": raw_excerpt,
                    "description": desc,
                    "ingredients": ingredients,
                    "price": "0.00",  # WP v2 does not expose WooCommerce prices; preserve existing on update
                    "preserve_existing_price_if_zero": True,
                    "weight": "250g",
                    "stock": 50,
                    "image_source_url": image_url,
                    "is_best_seller": False,
                    "is_active": True,
                    "variants": [],
                }
            )
        return {"categories": categories, "products": products}

    def _normalize_wc_store_products(self, wc_products: list, raw_cats: list) -> dict:
        categories = []
        seen_cats = set()
        for idx, c in enumerate(raw_cats):
            slug = c.get("slug") or slugify(c.get("name", ""))
            if slug == "uncategorized" or slug in seen_cats:
                continue
            seen_cats.add(slug)
            categories.append(
                {
                    "wp_category_id": c.get("id"),
                    "name": html.unescape(c.get("name", "")),
                    "slug": slug,
                    "description": strip_html(c.get("description", "")),
                    "image_source_url": (c.get("image") or {}).get("src", "") if isinstance(c.get("image"), dict) else "",
                    "display_order": idx,
                }
            )

        products = []
        for p in wc_products:
            p_cats = p.get("categories") or []
            cat_slug = "pickles"
            if p_cats:
                c0 = p_cats[0]
                cat_slug = c0.get("slug") or slugify(c0.get("name", "pickles"))
                if cat_slug not in seen_cats:
                    seen_cats.add(cat_slug)
                    categories.append(
                        {
                            "wp_category_id": c0.get("id"),
                            "name": html.unescape(c0.get("name", "Pickles")),
                            "slug": cat_slug,
                            "description": "",
                            "image_source_url": "",
                        }
                    )

            prices = p.get("prices") or {}
            minor = int(prices.get("currency_minor_unit", 2) or 2)
            divisor = Decimal(10**minor)
            raw_price = Decimal(prices.get("price") or 0) / divisor
            raw_reg = Decimal(prices.get("regular_price") or 0) / divisor
            price_range = prices.get("price_range") or {}
            min_p = Decimal(price_range.get("min_amount") or 0) / divisor if price_range else raw_price
            max_p = Decimal(price_range.get("max_amount") or 0) / divisor if price_range else None

            desc, ingredients = split_description_and_ingredients(strip_html(p.get("description", "")))
            images = p.get("images") or []
            img_url = images[0].get("src", "") if images else ""

            products.append(
                {
                    "wp_product_id": p.get("id"),
                    "name": html.unescape(p.get("name", "")).strip(),
                    "slug": p.get("slug") or slugify(p.get("name", "")),
                    "category_slug": cat_slug,
                    "short_description": strip_html(p.get("short_description", "")),
                    "description": desc,
                    "ingredients": ingredients,
                    "price": str(min_p or raw_price),
                    "compare_at_price": str(raw_reg) if raw_reg and raw_reg > (min_p or raw_price) else None,
                    "max_price": str(max_p) if max_p and max_p > (min_p or raw_price) else None,
                    "weight": "250g",
                    "stock": 50 if p.get("is_in_stock", True) else 0,
                    "image_source_url": img_url,
                    "is_best_seller": False,
                    "is_active": True,
                    "variants": [],
                }
            )
        return {"categories": categories, "products": products}

    # ------------------------------------------------------------------
    # Media & DB persistence
    # ------------------------------------------------------------------
    def _attach_media(self, instance, local_rel_path: str, source_url: str, subfolder: str, filename_stem: str, overwrite: bool):
        if instance.image and not overwrite:
            return

        # 1) Reuse local file inside MEDIA_ROOT if specified
        if local_rel_path:
            full_path = Path(settings.MEDIA_ROOT) / local_rel_path
            if full_path.exists():
                target_name = f"{subfolder}/{full_path.name}"
                # If file is already inside MEDIA_ROOT, point straight to it without duplicating
                instance.image.name = local_rel_path.replace("\\", "/")
                instance.save(update_fields=["image"])
                self.stdout.write(f"  -> Linked local media: {instance.image.name}")
                return
            self.stdout.write(self.style.WARNING(f"  -> Local media not found: {full_path}"))

        # 2) Download from remote URL
        if not source_url:
            return
        try:
            resp = requests.get(
                source_url,
                timeout=25,
                headers={"User-Agent": "PTAPicklesCatalogImporter/1.0"},
            )
            resp.raise_for_status()
        except requests.RequestException as exc:
            self.stdout.write(self.style.WARNING(f"  -> Failed downloading {source_url}: {exc}"))
            return

        ext = guess_extension(source_url, resp.headers.get("Content-Type", ""))
        safe_name = f"{slugify(filename_stem) or 'image'}{ext}"
        instance.image.save(safe_name, ContentFile(resp.content), save=True)
        self.stdout.write(f"  -> Downloaded media to MEDIA_ROOT/{instance.image.name}")

    def _import_categories(self, categories_data, download_media: bool, overwrite_media: bool) -> dict:
        category_map = {}
        for idx, c in enumerate(categories_data):
            slug = c.get("slug") or slugify(c.get("name", ""))
            wp_id = c.get("wp_category_id")
            lookup = {"wp_category_id": wp_id} if wp_id else {"slug": slug}
            defaults = {
                "name": c.get("name") or slug.replace("-", " ").title(),
                "slug": slug,
                "description": c.get("description", ""),
                "image_source_url": c.get("image_source_url", ""),
                "display_order": int(c.get("display_order", idx)),
                "is_active": to_bool(c.get("is_active"), True),
            }
            if wp_id:
                existing_slug = Category.objects.filter(slug=slug).exclude(wp_category_id=wp_id).first()
                if existing_slug:
                    lookup = {"slug": slug}
                    defaults["wp_category_id"] = wp_id
            category, created = Category.objects.update_or_create(defaults=defaults, **lookup)
            if download_media or c.get("local_image"):
                self._attach_media(
                    category,
                    c.get("local_image", ""),
                    c.get("image_source_url", "") if download_media else "",
                    "categories",
                    slug,
                    overwrite_media,
                )
            category_map[slug] = category
            action = "Created" if created else "Updated"
            self.stdout.write(self.style.SUCCESS(f"  [{action}] Category: {category.name} ({category.slug})"))
        return category_map

    def _import_products(self, products_data, category_map: dict, download_media: bool, overwrite_media: bool):
        for p in products_data:
            slug = p.get("slug") or slugify(p.get("name", ""))
            wp_id = p.get("wp_product_id")
            cat_slug = p.get("category_slug") or "pickles"
            category = category_map.get(cat_slug) or Category.objects.filter(slug=cat_slug).first()

            existing = None
            if wp_id:
                existing = Product.objects.filter(wp_product_id=wp_id).first()
            if not existing:
                existing = Product.objects.filter(slug=slug).first()

            price = to_decimal(p.get("price"))
            if p.get("preserve_existing_price_if_zero") and price == 0 and existing:
                price = existing.price

            compare_at = to_decimal(p["compare_at_price"]) if p.get("compare_at_price") not in (None, "") else None
            max_price = to_decimal(p["max_price"]) if p.get("max_price") not in (None, "") else None

            defaults = {
                "wp_product_id": wp_id,
                "category": category,
                "name": p.get("name") or slug.replace("-", " ").title(),
                "slug": slug,
                "short_description": p.get("short_description", ""),
                "description": p.get("description", ""),
                "ingredients": p.get("ingredients", ""),
                "price": price,
                "compare_at_price": compare_at,
                "max_price": max_price,
                "weight": p.get("weight", "200g"),
                "stock": int(p.get("stock", 50)),
                "image_source_url": p.get("image_source_url", ""),
                "is_veg": to_bool(p.get("is_veg"), existing.is_veg if existing else True),
                "free_shipping": to_bool(p.get("free_shipping"), existing.free_shipping if existing else False),
                "is_combo": to_bool(p.get("is_combo"), existing.is_combo if existing else False),
                "combo_item_count": len(p.get("combo_product_slugs") or []) if p.get("is_combo") else (existing.combo_item_count if existing else 0),
                "is_best_seller": to_bool(p.get("is_best_seller"), existing.is_best_seller if existing else False),
                "is_active": to_bool(p.get("is_active"), True),
            }

            if existing:
                for field, value in defaults.items():
                    setattr(existing, field, value)
                existing.save()
                product = existing
                created = False
            else:
                product = Product.objects.create(**defaults)
                created = True

            if download_media or p.get("local_image"):
                self._attach_media(
                    product,
                    p.get("local_image", ""),
                    p.get("image_source_url", "") if download_media else "",
                    "products",
                    slug,
                    overwrite_media,
                )

            variants = p.get("variants") or []
            if variants:
                keep_labels = []
                for idx, v in enumerate(variants):
                    label = str(v.get("label", "")).strip()
                    if not label:
                        continue
                    keep_labels.append(label)
                    ProductVariant.objects.update_or_create(
                        product=product,
                        label=label,
                        defaults={
                            "wp_variation_id": v.get("wp_variation_id"),
                            "price": to_decimal(v.get("price")),
                            "compare_at_price": to_decimal(v["compare_at_price"]) if v.get("compare_at_price") not in (None, "") else None,
                            "sku": v.get("sku", ""),
                            "stock": int(v.get("stock", product.stock)),
                            "is_default": to_bool(v.get("is_default"), idx == 0),
                            "is_active": to_bool(v.get("is_active"), True),
                            "sort_order": idx,
                        },
                    )
                if keep_labels:
                    product.variants.exclude(label__in=keep_labels).delete()
                    active_prices = [v.price for v in product.variants.filter(is_active=True)]
                    if active_prices:
                        product.price = min(active_prices)
                        product.max_price = max(active_prices) if max(active_prices) > min(active_prices) else None
                        default_v = product.variants.filter(is_default=True).first() or product.variants.first()
                        if default_v:
                            product.weight = default_v.label
                        product.save(update_fields=["price", "max_price", "weight"])
            elif p.get("clear_variants_if_empty"):
                product.variants.all().delete()

            action = "Created" if created else "Updated"
            self.stdout.write(
                self.style.SUCCESS(
                    f"  [{action}] Product #{product.wp_product_id or product.id}: {product.name} "
                    f"(₹{product.price}, best_seller={product.is_best_seller}, {product.variants.count()} variants)"
                )
            )

        # Second pass: link combo_product_slugs -> ComboItem rows
        for p in products_data:
            combo_slugs = p.get("combo_product_slugs") or []
            if not combo_slugs:
                continue
            slug = p.get("slug") or slugify(p.get("name", ""))
            combo = Product.objects.filter(slug=slug).first()
            if not combo:
                continue
            included = []
            for s in combo_slugs:
                item = Product.objects.filter(slug=s).first()
                if item and item.id != combo.id:
                    included.append(item)
            combo.combo_items.all().delete()
            ComboItem.objects.bulk_create(
                [ComboItem(combo=combo, included_product=it, sort_order=i) for i, it in enumerate(included)]
            )
            combo.is_combo = True
            combo.combo_item_count = len(included)
            combo.is_veg = all(it.is_veg for it in included) if included else combo.is_veg
            combo.save(update_fields=["is_combo", "combo_item_count", "is_veg"])
            self.stdout.write(
                self.style.SUCCESS(
                    f"  [Combo Links] {combo.name} -> {', '.join(it.name for it in included)}"
                )
            )
