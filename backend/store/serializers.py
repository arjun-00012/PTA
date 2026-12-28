import json
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .media_store import optimize_and_store_image
from .models import (
    Category,
    ComboItem,
    CustomerProfile,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    SavedAddress,
)


def _store_db_image(instance_or_none, uploaded_file):
    """Store upload as WebP in PostgreSQL and clean up replaced MediaAsset."""
    old_asset = getattr(instance_or_none, "image_asset", None) if instance_or_none else None
    new_asset = optimize_and_store_image(uploaded_file)
    if old_asset and old_asset.pk != new_asset.pk:
        old_asset.delete()
    return new_asset


def _build_image_url(obj, request):
    if getattr(obj, "image_asset_id", None):
        url = f"/api/media/{obj.image_asset_id}/"
        return request.build_absolute_uri(url) if request else url
    if obj.image:
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url
    return obj.image_source_url or None

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    phone = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "phone", "is_staff"]
        read_only_fields = ["id", "username", "is_staff"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        profile = getattr(instance, "profile", None)
        data["phone"] = profile.phone if profile else ""
        return data

    def update(self, instance, validated_data):
        phone = validated_data.pop("phone", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if phone is not None:
            profile, _ = CustomerProfile.objects.get_or_create(user=instance)
            profile.phone = phone.strip()
            profile.save(update_fields=["phone", "updated_at"])
        return instance


class SavedAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedAddress
        fields = [
            "id",
            "label",
            "full_name",
            "email",
            "phone",
            "address_line1",
            "address_line2",
            "city",
            "state",
            "pincode",
            "is_primary",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    email = serializers.EmailField(required=True)

    class Meta:
        model = User
        fields = ["username", "email", "first_name", "last_name", "password"]

    def validate_username(self, value):
        cleaned = value.strip()
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("That username is already taken.")
        return cleaned

    def validate_email(self, value):
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return cleaned

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"].strip(),
            email=validated_data["email"].strip().lower(),
            first_name=validated_data.get("first_name", "").strip(),
            last_name=validated_data.get("last_name", "").strip(),
            password=validated_data["password"],
            is_staff=False,
            is_superuser=False,
        )


class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = [
            "id",
            "wp_category_id",
            "name",
            "slug",
            "description",
            "image",
            "image_url",
            "image_source_url",
            "display_order",
            "is_active",
            "product_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_product_count(self, obj):
        if hasattr(obj, "active_product_count"):
            return obj.active_product_count
        return obj.products.filter(is_active=True).count()

    def create(self, validated_data):
        uploaded = validated_data.get("image")
        if uploaded and settings.USE_DB_MEDIA and not settings.USE_CLOUDINARY:
            validated_data.pop("image", None)
            validated_data["image_asset"] = _store_db_image(None, uploaded)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        uploaded = validated_data.get("image")
        if uploaded and settings.USE_DB_MEDIA and not settings.USE_CLOUDINARY:
            validated_data.pop("image", None)
            validated_data["image_asset"] = _store_db_image(instance, uploaded)
        return super().update(instance, validated_data)

    def get_image_url(self, obj):
        return _build_image_url(obj, self.context.get("request"))


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "wp_variation_id",
            "label",
            "price",
            "compare_at_price",
            "sku",
            "stock",
            "is_default",
            "is_active",
            "sort_order",
        ]


class ComboItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="included_product.id", read_only=True)
    name = serializers.CharField(source="included_product.name", read_only=True)
    slug = serializers.CharField(source="included_product.slug", read_only=True)
    is_veg = serializers.BooleanField(source="included_product.is_veg", read_only=True)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ComboItem
        fields = ["id", "product_id", "name", "slug", "is_veg", "image_url", "sort_order"]

    def get_image_url(self, obj):
        return _build_image_url(obj.included_product, self.context.get("request"))


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True, default="")
    category_slug = serializers.CharField(source="category.slug", read_only=True, default="")
    image_url = serializers.SerializerMethodField()
    variants = ProductVariantSerializer(many=True, read_only=True)
    variants_json = serializers.CharField(write_only=True, required=False, allow_blank=True)
    combo_items = ComboItemSerializer(many=True, read_only=True)
    combo_product_ids_json = serializers.CharField(write_only=True, required=False, allow_blank=True)
    min_price = serializers.SerializerMethodField()
    display_max_price = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "wp_product_id",
            "category",
            "category_name",
            "category_slug",
            "name",
            "slug",
            "short_description",
            "description",
            "ingredients",
            "price",
            "compare_at_price",
            "max_price",
            "min_price",
            "display_max_price",
            "weight",
            "stock",
            "image",
            "image_url",
            "image_source_url",
            "is_veg",
            "free_shipping",
            "is_combo",
            "combo_item_count",
            "combo_items",
            "combo_product_ids_json",
            "is_best_seller",
            "is_active",
            "variants",
            "variants_json",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_image_url(self, obj):
        return _build_image_url(obj, self.context.get("request"))

    def get_min_price(self, obj):
        active_variants = [v.price for v in obj.variants.all() if v.is_active]
        return str(min(active_variants)) if active_variants else str(obj.price)

    def get_display_max_price(self, obj):
        active_variants = [v.price for v in obj.variants.all() if v.is_active]
        if active_variants:
            high = max(active_variants)
            low = min(active_variants)
            return str(high) if high > low else None
        if obj.max_price and obj.max_price > obj.price:
            return str(obj.max_price)
        return None

    def _sync_variants(self, product, raw_variants_json):
        if raw_variants_json is None or raw_variants_json == "":
            return
        try:
            items = json.loads(raw_variants_json)
        except json.JSONDecodeError as exc:
            raise serializers.ValidationError({"variants_json": f"Invalid JSON: {exc}"})
        if not isinstance(items, list):
            raise serializers.ValidationError({"variants_json": "Must be a JSON array."})

        def _norm_weight(lbl):
            return str(lbl or "").strip().lower().replace(" ", "").replace("grams", "g").replace("gm", "g")

        def _weight_order(lbl, fallback_idx):
            import re
            clean = _norm_weight(lbl)
            m_kg = re.match(r"^([\d.]+)kg$", clean)
            if m_kg:
                return int(float(m_kg.group(1)) * 1000)
            m_g = re.match(r"^([\d.]+)g$", clean)
            if m_g:
                return int(float(m_g.group(1)))
            return 100000 + fallback_idx

        valid_items = []
        for idx, item in enumerate(items):
            label = str(item.get("label", "")).strip()
            raw_price = item.get("price")
            if not label or raw_price in (None, ""):
                continue
            price = Decimal(str(raw_price))
            if price <= 0:
                continue
            valid_items.append((idx, label, price, item))

        valid_items.sort(key=lambda tup: _weight_order(tup[1], tup[0]))

        # Always default to the smallest available weight (already sorted ascending).
        default_label = valid_items[0][1] if valid_items else None

        keep_labels = set()
        for sort_idx, (_, label, price, item) in enumerate(valid_items):
            keep_labels.add(label)
            compare_raw = item.get("compare_at_price")
            compare_at = (
                Decimal(str(compare_raw))
                if compare_raw not in (None, "") and Decimal(str(compare_raw)) > 0
                else None
            )
            ProductVariant.objects.update_or_create(
                product=product,
                label=label,
                defaults={
                    "price": price,
                    "compare_at_price": compare_at,
                    "sku": str(item.get("sku", "")).strip(),
                    "stock": int(item.get("stock", product.stock) or 0),
                    "is_default": label == default_label,
                    "is_active": bool(item.get("is_active", True)),
                    "sort_order": _weight_order(label, sort_idx),
                },
            )

        if keep_labels:
            product.variants.exclude(label__in=keep_labels).delete()
            active_qs = product.variants.filter(is_active=True)
            prices = [v.price for v in active_qs]
            if prices:
                default_v = active_qs.filter(is_default=True).first() or active_qs.first()
                product.price = default_v.price if default_v else min(prices)
                product.weight = default_v.label if default_v else product.weight
                product.max_price = max(prices) if max(prices) > min(prices) else None
                product.save(update_fields=["price", "max_price", "weight"])
        else:
            # All variants cleared — delete old rows so unavailable sizes disappear on storefront.
            product.variants.all().delete()

    def _sync_combo_items(self, product, raw_ids_json):
        if raw_ids_json is None or raw_ids_json == "":
            return
        try:
            id_list = json.loads(raw_ids_json)
        except json.JSONDecodeError as exc:
            raise serializers.ValidationError({"combo_product_ids_json": f"Invalid JSON: {exc}"})
        if not isinstance(id_list, list):
            raise serializers.ValidationError({"combo_product_ids_json": "Must be a JSON array of product IDs."})

        valid_ids = []
        for raw_id in id_list:
            try:
                pid = int(raw_id)
            except (TypeError, ValueError):
                continue
            if pid and pid != product.id:
                valid_ids.append(pid)

        existing_map = {p.id: p for p in Product.objects.filter(id__in=valid_ids)}
        ordered_products = [existing_map[pid] for pid in valid_ids if pid in existing_map]

        product.combo_items.all().delete()
        ComboItem.objects.bulk_create(
            [
                ComboItem(combo=product, included_product=p, sort_order=idx)
                for idx, p in enumerate(ordered_products)
            ]
        )
        updates = {}
        if ordered_products:
            product.is_combo = True
            product.combo_item_count = len(ordered_products)
            product.is_veg = all(p.is_veg for p in ordered_products)
            updates = ["is_combo", "combo_item_count", "is_veg"]
        else:
            product.combo_item_count = 0
            updates = ["combo_item_count"]
        product.save(update_fields=updates)

    def create(self, validated_data):
        variants_json = validated_data.pop("variants_json", None)
        combo_ids_json = validated_data.pop("combo_product_ids_json", None)
        uploaded = validated_data.get("image")
        if uploaded and settings.USE_DB_MEDIA and not settings.USE_CLOUDINARY:
            validated_data.pop("image", None)
            validated_data["image_asset"] = _store_db_image(None, uploaded)
        product = super().create(validated_data)
        self._sync_variants(product, variants_json)
        self._sync_combo_items(product, combo_ids_json)
        return product

    def update(self, instance, validated_data):
        variants_json = validated_data.pop("variants_json", None)
        combo_ids_json = validated_data.pop("combo_product_ids_json", None)
        uploaded = validated_data.get("image")
        if uploaded and settings.USE_DB_MEDIA and not settings.USE_CLOUDINARY:
            validated_data.pop("image", None)
            validated_data["image_asset"] = _store_db_image(instance, uploaded)
        product = super().update(instance, validated_data)
        self._sync_variants(product, variants_json)
        self._sync_combo_items(product, combo_ids_json)
        return product


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "variant",
            "product_name",
            "weight",
            "unit_price",
            "quantity",
            "line_total",
        ]


from .notifications import build_admin_whatsapp_link, format_order_time_ist


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    whatsapp_alert_url = serializers.SerializerMethodField()
    created_at_ist = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "customer_email",
            "customer_phone",
            "address_line1",
            "address_line2",
            "city",
            "state",
            "pincode",
            "notes",
            "subtotal",
            "shipping_fee",
            "total_amount",
            "currency",
            "order_status",
            "payment_status",
            "razorpay_order_id",
            "razorpay_payment_id",
            "razorpay_signature",
            "courier_name",
            "tracking_number",
            "tracking_url",
            "whatsapp_alert_url",
            "items",
            "created_at",
            "created_at_ist",
            "updated_at",
        ]
        read_only_fields = [
            "order_number",
            "subtotal",
            "shipping_fee",
            "total_amount",
            "currency",
            "razorpay_order_id",
            "razorpay_payment_id",
            "razorpay_signature",
            "whatsapp_alert_url",
            "created_at",
            "created_at_ist",
            "updated_at",
        ]

    def get_created_at_ist(self, obj):
        return format_order_time_ist(obj.created_at)

    def get_whatsapp_alert_url(self, obj):
        request = self.context.get("request")
        if request and request.user and request.user.is_staff:
            return build_admin_whatsapp_link(obj)
        return None


class CheckoutItemInputSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    variant_id = serializers.IntegerField(required=False, allow_null=True)
    quantity = serializers.IntegerField(min_value=1, max_value=50)


class CreateRazorpayOrderSerializer(serializers.Serializer):
    customer_name = serializers.CharField(max_length=150)
    customer_email = serializers.EmailField()
    customer_phone = serializers.CharField(max_length=30)
    address_line1 = serializers.CharField(max_length=255)
    address_line2 = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100)
    state = serializers.CharField(max_length=100, default="Kerala")
    pincode = serializers.CharField(max_length=16)
    notes = serializers.CharField(required=False, allow_blank=True)
    items = CheckoutItemInputSerializer(many=True)

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Cart cannot be empty.")
        return value


class VerifyRazorpayPaymentSerializer(serializers.Serializer):
    order_id = serializers.IntegerField()
    razorpay_order_id = serializers.CharField(max_length=120)
    razorpay_payment_id = serializers.CharField(max_length=120)
    razorpay_signature = serializers.CharField(max_length=255)
