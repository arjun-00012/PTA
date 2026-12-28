from django.contrib import admin
from django.utils.html import format_html

from .notifications import format_order_time_ist

from .models import (
    Category,
    ComboItem,
    CustomerProfile,
    MediaAsset,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    SavedAddress,
)


@admin.register(MediaAsset)
class MediaAssetAdmin(admin.ModelAdmin):
    list_display = ("id", "filename", "content_type", "size_kb", "created_at")
    readonly_fields = ("id", "filename", "content_type", "size_bytes", "created_at")
    exclude = ("data",)

    def size_kb(self, obj):
        return f"{obj.size_bytes / 1024:.1f} KB"
    size_kb.short_description = "Size"


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "phone", "updated_at")
    search_fields = ("user__username", "user__email", "phone")


@admin.register(SavedAddress)
class SavedAddressAdmin(admin.ModelAdmin):
    list_display = ("user", "label", "full_name", "phone", "city", "state", "pincode", "is_primary")
    list_filter = ("label", "is_primary", "state")
    search_fields = ("user__username", "full_name", "phone", "address_line1", "city", "pincode")


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("thumbnail", "name", "slug", "display_order", "is_active", "wp_category_id")
    list_editable = ("display_order", "is_active")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name", "slug")

    def thumbnail(self, obj):
        src = f"/api/media/{obj.image_asset_id}/" if obj.image_asset_id else (obj.image.url if obj.image else "")
        if src:
            return format_html('<img src="{}" style="height:40px;width:40px;object-fit:cover;border-radius:6px;" />', src)
        return "-"
    thumbnail.short_description = "Image"


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1
    fields = ("label", "price", "compare_at_price", "sku", "stock", "is_default", "is_active", "sort_order")


class ComboItemInline(admin.TabularInline):
    model = ComboItem
    fk_name = "combo"
    extra = 1
    fields = ("included_product", "sort_order")


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "thumbnail",
        "name",
        "category",
        "is_combo",
        "is_veg",
        "free_shipping",
        "price",
        "weight",
        "stock",
        "is_best_seller",
        "is_active",
        "wp_product_id",
    )
    list_editable = ("price", "stock", "is_best_seller", "is_active")
    list_filter = ("category", "is_combo", "is_veg", "is_best_seller", "is_active")
    search_fields = ("name", "slug", "description", "wp_product_id")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [ProductVariantInline, ComboItemInline]
    actions = ["mark_best_seller", "unmark_best_seller"]

    def thumbnail(self, obj):
        src = f"/api/media/{obj.image_asset_id}/" if obj.image_asset_id else (obj.image.url if obj.image else "")
        if src:
            return format_html('<img src="{}" style="height:44px;width:44px;object-fit:contain;border-radius:6px;background:#fff;" />', src)
        return "-"
    thumbnail.short_description = "Image"

    @admin.action(description="Mark selected products as Most Selling")
    def mark_best_seller(self, request, queryset):
        queryset.update(is_best_seller=True)

    @admin.action(description="Remove selected products from Most Selling")
    def unmark_best_seller(self, request, queryset):
        queryset.update(is_best_seller=False)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("product", "variant", "product_name", "weight", "unit_price", "quantity", "line_total")


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_number",
        "customer_name",
        "customer_phone",
        "total_amount",
        "payment_status",
        "order_status",
        "courier_name",
        "tracking_number",
        "razorpay_order_id",
        "created_at_ist",
    )
    list_filter = ("order_status", "payment_status", "state")
    list_editable = ("order_status", "courier_name", "tracking_number")
    search_fields = (
        "order_number",
        "customer_name",
        "customer_email",
        "customer_phone",
        "razorpay_order_id",
        "razorpay_payment_id",
        "tracking_number",
    )
    readonly_fields = ("order_number", "subtotal", "shipping_fee", "total_amount", "razorpay_order_id", "razorpay_payment_id", "razorpay_signature", "created_at", "updated_at")
    inlines = [OrderItemInline]

    def created_at_ist(self, obj):
        return format_order_time_ist(obj.created_at)
    created_at_ist.short_description = "Order Time (IST)"
    created_at_ist.admin_order_field = "created_at"
