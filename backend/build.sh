#!/usr/bin/env bash
set -o errexit
set -x

pip install --upgrade pip "setuptools<81"
pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput

# Sync the full v2 PTA catalog once (when empty or before tender-mango-pickle is seeded).
# Subsequent redeploys skip overwriting so Admin Dashboard edits are always preserved.
python -c "
import os, django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'pta_backend.settings')
django.setup()
from django.core.management import call_command
from store.models import Category, Product
if Product.objects.count() == 0 or not Product.objects.filter(slug='tender-mango-pickle').exists():
    print('Syncing v2 PTA catalog (22 products, 5 active categories, WebP jar images)...')
    call_command('import_wp_catalog', source='seed/pta_catalog.json', overwrite_media=True)
    # Hide legacy v1 categories that were reorganized into the 5 new categories
    Category.objects.filter(slug__in=['pickles', 'dates-fusion', 'garlic-specials']).update(is_active=False)
else:
    print('v2 catalog already present with', Product.objects.count(), 'products — preserving live Admin edits.')
    # Ensure the ₹1 free-shipping test product exists once if not yet created.
    if not Product.objects.filter(slug='test-product-1rs').exists():
        from decimal import Decimal
        from store.models import ProductVariant
        cat = Category.objects.filter(slug='pta-special').first() or Category.objects.first()
        tp = Product.objects.create(
            category=cat,
            name='Test Product (₹1)',
            slug='test-product-1rs',
            short_description='Temporary ₹1 test item with zero shipping charge for verifying live Razorpay checkout and order flow.',
            description='This temporary ₹1 product has Free Shipping enabled so you can manually test live Razorpay checkout, payment verification, webhook sync, and Admin order tracking. Hide or delete it from the Admin Dashboard once testing is complete.',
            ingredients='Test Item Only (Not a physical shipment)',
            price=Decimal('1.00'),
            weight='10g',
            stock=50,
            image='categories/cat-pta-special.webp',
            is_veg=True,
            free_shipping=True,
            is_best_seller=False,
            is_active=True,
        )
        ProductVariant.objects.create(
            product=tp, label='10g', price=Decimal('1.00'), sku='PTA-TEST-1RS', stock=50, is_default=True, is_active=True
        )
        print('Created test-product-1rs (₹1, free shipping).')

    # Ensure Combos category (display_order=0, FIRST on homepage!) + 3 example combos exist once.
    if not Category.objects.filter(slug='combos').exists() or not Product.objects.filter(slug='combo-classic-trio').exists():
        import json
        from decimal import Decimal
        from store.models import ComboItem, ProductVariant
        combos_cat, _ = Category.objects.update_or_create(
            slug='combos',
            defaults={
                'wp_category_id': 2000,
                'name': 'Combos',
                'description': 'Curated multi-jar PTA pickle value packs — save more when you order your favorite Kerala flavors together.',
                'image': 'categories/cat-combos.webp',
                'display_order': 0,
                'is_active': True,
            },
        )
        # Push other categories below Combos if they still sit at display_order=0
        Category.objects.exclude(slug='combos').filter(display_order=0).update(display_order=1)
        with open('seed/pta_catalog.json', 'r', encoding='utf-8') as fh:
            seed_data = json.load(fh)
        for p in seed_data.get('products', []):
            if not p.get('is_combo'):
                continue
            combo, _ = Product.objects.update_or_create(
                slug=p['slug'],
                defaults={
                    'category': combos_cat,
                    'name': p['name'],
                    'short_description': p.get('short_description', ''),
                    'description': p.get('description', ''),
                    'ingredients': p.get('ingredients', ''),
                    'price': Decimal(p['price']),
                    'compare_at_price': Decimal(p['compare_at_price']) if p.get('compare_at_price') else None,
                    'max_price': Decimal(p['max_price']) if p.get('max_price') else None,
                    'weight': p.get('weight', '280g'),
                    'stock': int(p.get('stock', 30)),
                    'image': p.get('local_image', 'categories/cat-combos.webp'),
                    'is_veg': bool(p.get('is_veg', True)),
                    'is_combo': True,
                    'combo_item_count': len(p.get('combo_product_slugs', [])),
                    'is_best_seller': bool(p.get('is_best_seller', False)),
                    'is_active': True,
                },
            )
            for idx, v in enumerate(p.get('variants', [])):
                ProductVariant.objects.update_or_create(
                    product=combo,
                    label=v['label'],
                    defaults={
                        'price': Decimal(v['price']),
                        'compare_at_price': Decimal(v['compare_at_price']) if v.get('compare_at_price') else None,
                        'sku': v.get('sku', ''),
                        'stock': int(v.get('stock', 30)),
                        'is_default': bool(v.get('is_default', idx == 0)),
                        'is_active': True,
                        'sort_order': idx,
                    },
                )
            included = [
                Product.objects.filter(slug=s).first()
                for s in p.get('combo_product_slugs', [])
            ]
            included = [it for it in included if it is not None]
            combo.combo_items.all().delete()
            ComboItem.objects.bulk_create(
                [ComboItem(combo=combo, included_product=it, sort_order=i) for i, it in enumerate(included)]
            )
            if included:
                combo.combo_item_count = len(included)
                combo.is_veg = all(it.is_veg for it in included)
                combo.save(update_fields=['combo_item_count', 'is_veg'])
        print('Seeded Combos category (first position) and 3 example combo packs.')

    # v3 price-list & custom jar image sync (runs once when beef-pickle is still unpriced or papaya uses placeholder)
    if Product.objects.filter(slug='beef-pickle', price=0).exists() or Product.objects.filter(slug='papaya-pickle', image='categories/cat-pta-special.webp').exists():
        print('Applying complete v3 price list (all 21 sheet products, 63 variants) & 7 matching studio jar images...')
        call_command('import_wp_catalog', source='seed/pta_catalog.json', overwrite_media=True)

    # Update real studio jar photos with cache-busted -v2.webp filenames
    photo_updates = {
        'lime-chilli-pickle': 'products/lime-chilli-pickle-v2.webp',
        'mango-chilli-pickle': 'products/mango-chilli-pickle-v2.webp',
        'tamarind-chilli-pickle': 'products/tamarind-chilli-pickle-v2.webp',
        'dates-pickle': 'products/dates-pickle-v2.webp',
        'garlic-pickle': 'products/garlic-pickle-v2.webp',
        'papaya-pickle': 'products/papaya-pickle-v2.webp',
        'tender-mango-pickle': 'products/tender-mango-pickle-v2.webp',
        'mixed-pickle': 'products/mixed-pickle-v2.webp',
        'yam-dates-mixed-pickle': 'products/yam-dates-mixed-pickle-v2.webp',
        'lemon-dates-pickle': 'products/lemon-dates-pickle-v2.webp',
        'mango-pickle': 'products/mango-pickle-v2.webp',
    }
    for slug, img_path in photo_updates.items():
        prod = Product.objects.filter(slug=slug).first()
        if prod and prod.image.name != img_path:
            prod.image = img_path
            prod.image_asset = None
            prod.save(update_fields=['image', 'image_asset'])
            print(f'Updated photo for {slug} -> {img_path}')

    # Convert all 200g -> 280g and 500g -> 580g labels & weights across all products & variants (prices preserved)
    from store.models import ProductVariant
    weight_renames = [('200g', '280g', 280, '-200', '-280'), ('500g', '580g', 580, '-500', '-580')]
    for old_w, new_w, new_order, old_sku_sfx, new_sku_sfx in weight_renames:
        p_cnt = Product.objects.filter(weight=old_w).update(weight=new_w)
        v_qs = list(ProductVariant.objects.filter(label=old_w))
        v_cnt = 0
        for v in v_qs:
            if not ProductVariant.objects.filter(product_id=v.product_id, label=new_w).exists():
                v.label = new_w
                v.sort_order = new_order
                if v.sku and v.sku.endswith(old_sku_sfx):
                    v.sku = v.sku[:-len(old_sku_sfx)] + new_sku_sfx
                v.save(update_fields=['label', 'sort_order', 'sku'])
                v_cnt += 1
        if p_cnt or v_cnt:
            print(f'Renamed {old_w} -> {new_w}: {p_cnt} products, {v_cnt} variants')
    ProductVariant.objects.filter(label='1kg', sort_order__lt=1000).update(sort_order=1000)
"

# Optional initial admin account driven solely by Render env vars (no hardcoded passwords).
if [ -n "${DJANGO_SUPERUSER_USERNAME:-}" ] && [ -n "${DJANGO_SUPERUSER_PASSWORD:-}" ]; then
  python -c "
import os, django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'pta_backend.settings')
django.setup()
from django.contrib.auth import get_user_model
User = get_user_model()
username = os.environ['DJANGO_SUPERUSER_USERNAME']
email = os.environ.get('DJANGO_SUPERUSER_EMAIL', 'ptapickles@gmail.com')
password = os.environ['DJANGO_SUPERUSER_PASSWORD']
if not User.objects.filter(username=username).exists():
    User.objects.create_superuser(username=username, email=email, password=password)
    print('Created superuser:', username)
else:
    print('Superuser already exists:', username)
"
fi
