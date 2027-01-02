import json
from decimal import Decimal

import razorpay
from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Category, MediaAsset, Order, OrderItem, Product, ProductVariant, SavedAddress
from .notifications import build_admin_whatsapp_link, send_order_paid_notifications
from .permissions import IsAdminOrReadOnly, IsAdminUserStaff
from .serializers import (
    CategorySerializer,
    CreateRazorpayOrderSerializer,
    OrderSerializer,
    ProductSerializer,
    RegisterSerializer,
    SavedAddressSerializer,
    UserSerializer,
    VerifyRazorpayPaymentSerializer,
)


def _razorpay_keys_configured() -> bool:
    key_id = (settings.RAZORPAY_KEY_ID or "").strip()
    key_secret = (settings.RAZORPAY_KEY_SECRET or "").strip()
    if not key_id or not key_secret:
        return False
    if "placeholder" in key_id.lower() or "replace_with" in key_secret.lower():
        return False
    return True


def _get_razorpay_client() -> razorpay.Client:
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def _mark_order_paid(order: Order, payment_id: str, signature: str = "") -> Order:
    """Idempotently mark an order paid, decrement stock once, and notify after commit."""
    with transaction.atomic():
        locked = Order.objects.select_for_update().get(pk=order.pk)
        if locked.payment_status == "paid":
            return locked
        locked.payment_status = "paid"
        if locked.order_status == "pending":
            locked.order_status = "confirmed"
        if payment_id:
            locked.razorpay_payment_id = payment_id
        if signature:
            locked.razorpay_signature = signature
        locked.save(
            update_fields=[
                "payment_status",
                "order_status",
                "razorpay_payment_id",
                "razorpay_signature",
                "updated_at",
            ]
        )
        for item in locked.items.select_related("product", "variant"):
            if item.variant:
                item.variant.stock = max(0, item.variant.stock - item.quantity)
                item.variant.save(update_fields=["stock"])
            if item.product:
                item.product.stock = max(0, item.product.stock - item.quantity)
                item.product.save(update_fields=["stock"])

        order_id = locked.id
        transaction.on_commit(
            lambda: send_order_paid_notifications(
                Order.objects.prefetch_related("items").get(pk=order_id)
            )
        )
        return locked


def health_check(request):
    """Lightweight plain-JSON health check for uptime monitors (GET & HEAD, always tiny)."""
    if request.method == "HEAD":
        return HttpResponse(status=200)
    return JsonResponse({"status": "ok", "service": "pta-pickles-backend"})


def serve_media_asset(request, asset_id):
    """Serve compressed WebP images stored in PostgreSQL with aggressive immutable caching."""
    etag = f'"{asset_id}"'
    if request.headers.get("If-None-Match") == etag:
        resp = HttpResponse(status=304)
        resp["ETag"] = etag
        resp["Cache-Control"] = "public, max-age=31536000, immutable"
        return resp

    asset = get_object_or_404(MediaAsset, pk=asset_id)
    resp = HttpResponse(bytes(asset.data), content_type=asset.content_type)
    resp["ETag"] = etag
    resp["Cache-Control"] = "public, max-age=31536000, immutable"
    resp["Content-Length"] = str(asset.size_bytes or len(bytes(asset.data)))
    return resp


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def auth_me(request):
    if request.method == "PATCH":
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    return Response(UserSerializer(request.user).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_orders(request):
    orders = Order.objects.filter(user=request.user).prefetch_related("items")
    return Response(OrderSerializer(orders, many=True).data)


class SavedAddressViewSet(viewsets.ModelViewSet):
    serializer_class = SavedAddressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return SavedAddress.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_destroy(self, instance):
        was_primary = instance.is_primary
        user = instance.user
        instance.delete()
        if was_primary:
            next_addr = SavedAddress.objects.filter(user=user).order_by("-updated_at").first()
            if next_addr:
                next_addr.is_primary = True
                next_addr.save(update_fields=["is_primary"])


@api_view(["POST"])
@permission_classes([AllowAny])
def register_user(request):
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    refresh = RefreshToken.for_user(user)
    return Response(
        {
            "user": UserSerializer(user).data,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        },
        status=status.HTTP_201_CREATED,
    )


def _compute_admin_stats():
    order_agg = Order.objects.aggregate(
        total_orders=Count("id"),
        paid_orders=Count("id", filter=Q(payment_status="paid")),
        pending_orders=Count("id", filter=Q(order_status="pending")),
        total_revenue=Sum("total_amount", filter=Q(payment_status="paid")),
    )
    prod_agg = Product.objects.aggregate(
        total_products=Count("id"),
        best_sellers_count=Count("id", filter=Q(is_best_seller=True)),
        low_stock_count=Count("id", filter=Q(stock__lte=10)),
    )
    return {
        "total_categories": Category.objects.count(),
        "total_products": prod_agg["total_products"] or 0,
        "best_sellers_count": prod_agg["best_sellers_count"] or 0,
        "low_stock_count": prod_agg["low_stock_count"] or 0,
        "total_orders": order_agg["total_orders"] or 0,
        "paid_orders": order_agg["paid_orders"] or 0,
        "pending_orders": order_agg["pending_orders"] or 0,
        "total_revenue": str(order_agg["total_revenue"] or Decimal("0.00")),
        "razorpay_configured": _razorpay_keys_configured(),
    }


TEST_PRODUCT_SLUGS = ("test-product-1rs",)


def _is_staff_user(user) -> bool:
    return bool(user and user.is_authenticated and user.is_staff)


@api_view(["GET"])
@permission_classes([AllowAny])
def public_bootstrap(request):
    """Return active categories + full active catalog in ONE cached round-trip.
    Admin-only test products (e.g. test-product-1rs) are excluded for public visitors
    and returned ONLY to authenticated staff admins (never cached publicly).
    """
    is_staff = _is_staff_user(request.user)
    if not is_staff:
        cache_key = f"pta:bootstrap:{request.get_host()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp

    cat_filter = Q(products__is_active=True)
    prod_qs = Product.objects.filter(is_active=True)
    if not is_staff:
        cat_filter &= ~Q(products__slug__in=TEST_PRODUCT_SLUGS)
        prod_qs = prod_qs.exclude(slug__in=TEST_PRODUCT_SLUGS)

    categories = Category.objects.filter(is_active=True).annotate(
        active_product_count=Count("products", filter=cat_filter)
    ).order_by("display_order", "name")
    products = prod_qs.select_related("category").prefetch_related(
        "variants", "combo_items__included_product"
    )
    payload = {
        "categories": CategorySerializer(categories, many=True, context={"request": request}).data,
        "products": ProductSerializer(products, many=True, context={"request": request}).data,
    }
    resp = Response(payload)
    if is_staff:
        resp["Cache-Control"] = "no-store, private"
    else:
        cache.set(f"pta:bootstrap:{request.get_host()}", payload, timeout=180)
        resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return resp


@api_view(["GET"])
@permission_classes([IsAdminUserStaff])
def admin_bootstrap(request):
    """Load stats + categories + products + orders in ONE authenticated round-trip."""
    categories = Category.objects.annotate(
        active_product_count=Count("products", filter=Q(products__is_active=True))
    ).order_by("display_order", "name")
    products = Product.objects.select_related("category").prefetch_related(
        "variants", "combo_items__included_product"
    )
    orders = Order.objects.prefetch_related("items")
    return Response(
        {
            "stats": _compute_admin_stats(),
            "categories": CategorySerializer(categories, many=True, context={"request": request}).data,
            "products": ProductSerializer(products, many=True, context={"request": request}).data,
            "orders": OrderSerializer(orders, many=True, context={"request": request}).data,
        }
    )


@api_view(["GET"])
@permission_classes([IsAdminUserStaff])
def admin_stats(request):
    return Response(_compute_admin_stats())


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "slug", "description"]
    ordering_fields = ["display_order", "name", "created_at"]

    def get_queryset(self):
        is_staff = _is_staff_user(self.request.user)
        count_filter = Q(products__is_active=True)
        if not is_staff:
            count_filter &= ~Q(products__slug__in=TEST_PRODUCT_SLUGS)
        qs = Category.objects.annotate(
            active_product_count=Count("products", filter=count_filter)
        ).order_by("display_order", "name")
        include_inactive = self.request.query_params.get("include_inactive") == "true"
        if not (include_inactive and is_staff) and self.action == "list":
            qs = qs.filter(is_active=True)
        return qs

    def list(self, request, *args, **kwargs):
        is_staff = _is_staff_user(request.user)
        include_inactive = request.query_params.get("include_inactive") == "true"
        if is_staff:
            resp = super().list(request, *args, **kwargs)
            resp["Cache-Control"] = "no-store, private"
            return resp
        cache_key = f"pta:cats:{request.get_full_path()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp
        resp = super().list(request, *args, **kwargs)
        if resp.status_code == 200:
            cache.set(cache_key, resp.data, timeout=180)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return resp

    def perform_create(self, serializer):
        serializer.save()
        cache.clear()

    def perform_update(self, serializer):
        serializer.save()
        cache.clear()

    def perform_destroy(self, instance):
        asset_id = instance.image_asset_id
        instance.delete()
        if asset_id:
            MediaAsset.objects.filter(pk=asset_id).delete()
        cache.clear()


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "slug", "short_description", "description", "ingredients"]
    ordering_fields = ["price", "name", "created_at", "stock"]

    def get_queryset(self):
        qs = Product.objects.select_related("category").prefetch_related(
            "variants", "combo_items__included_product"
        )
        params = self.request.query_params
        is_staff = _is_staff_user(self.request.user)
        include_inactive = params.get("include_inactive") == "true"
        if not (include_inactive and is_staff) and self.action in ("list", "by_slug", "retrieve"):
            qs = qs.filter(is_active=True)
        if not is_staff:
            qs = qs.exclude(slug__in=TEST_PRODUCT_SLUGS)

        category_param = params.get("category")
        if category_param:
            if category_param.isdigit():
                qs = qs.filter(category_id=int(category_param))
            else:
                qs = qs.filter(category__slug=category_param)

        best_seller_param = params.get("best_seller")
        if best_seller_param is not None:
            if best_seller_param.lower() in ("true", "1", "yes"):
                qs = qs.filter(is_best_seller=True)
            elif best_seller_param.lower() in ("false", "0", "no"):
                qs = qs.filter(is_best_seller=False)

        combo_param = params.get("is_combo")
        if combo_param is not None:
            if combo_param.lower() in ("true", "1", "yes"):
                qs = qs.filter(is_combo=True)
            elif combo_param.lower() in ("false", "0", "no"):
                qs = qs.filter(is_combo=False)

        return qs

    def list(self, request, *args, **kwargs):
        is_staff = _is_staff_user(request.user)
        if is_staff:
            resp = super().list(request, *args, **kwargs)
            resp["Cache-Control"] = "no-store, private"
            return resp
        cache_key = f"pta:prods:{request.get_full_path()}"
        cached = cache.get(cache_key)
        if cached is not None:
            resp = Response(cached)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
            return resp
        resp = super().list(request, *args, **kwargs)
        if resp.status_code == 200:
            cache.set(cache_key, resp.data, timeout=180)
            resp["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return resp

    def perform_create(self, serializer):
        serializer.save()
        cache.clear()

    def perform_update(self, serializer):
        serializer.save()
        cache.clear()

    def perform_destroy(self, instance):
        asset_id = instance.image_asset_id
        instance.delete()
        if asset_id:
            MediaAsset.objects.filter(pk=asset_id).delete()
        cache.clear()

    @action(detail=False, methods=["get"], url_path=r"by-slug/(?P<slug>[-\w]+)")
    def by_slug(self, request, slug=None):
        product = get_object_or_404(self.get_queryset(), slug=slug)
        return Response(self.get_serializer(product).data)


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAdminUserStaff]
    http_method_names = ["get", "patch", "head", "options"]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "order_number",
        "customer_name",
        "customer_email",
        "customer_phone",
        "razorpay_order_id",
        "razorpay_payment_id",
    ]
    ordering_fields = ["created_at", "total_amount", "order_status"]

    def get_queryset(self):
        qs = Order.objects.prefetch_related("items")
        status_param = self.request.query_params.get("order_status")
        payment_param = self.request.query_params.get("payment_status")
        if status_param:
            qs = qs.filter(order_status=status_param)
        if payment_param:
            qs = qs.filter(payment_status=payment_param)
        return qs


@api_view(["POST"])
@permission_classes([AllowAny])
def create_razorpay_order(request):
    serializer = CreateRazorpayOrderSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    with transaction.atomic():
        subtotal = Decimal("0.00")
        prepared_items = []

        for entry in data["items"]:
            product = get_object_or_404(
                Product, pk=entry["product_id"], is_active=True
            )
            if product.slug in TEST_PRODUCT_SLUGS and not _is_staff_user(request.user):
                return Response(
                    {"detail": "This test product is restricted to administrators only."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            variant = None
            unit_price = product.price
            weight = product.weight

            if entry.get("variant_id"):
                variant = get_object_or_404(
                    ProductVariant,
                    pk=entry["variant_id"],
                    product=product,
                    is_active=True,
                )
                unit_price = variant.price
                weight = variant.label
                available_stock = variant.stock
            else:
                available_stock = product.stock

            qty = entry["quantity"]
            if unit_price <= 0:
                return Response(
                    {
                        "detail": (
                            f"{product.name} is currently available on WhatsApp Enquiry only."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if available_stock < qty:
                return Response(
                    {
                        "detail": (
                            f"Only {available_stock} unit(s) left for "
                            f"{product.name} ({weight})."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            line_total = unit_price * qty
            subtotal += line_total
            prepared_items.append(
                {
                    "product": product,
                    "variant": variant,
                    "product_name": product.name,
                    "weight": weight,
                    "unit_price": unit_price,
                    "quantity": qty,
                    "line_total": line_total,
                }
            )

        threshold = Decimal(settings.FREE_SHIPPING_THRESHOLD)
        all_free_shipping = bool(prepared_items) and all(
            item["product"].free_shipping for item in prepared_items
        )
        shipping_fee = (
            Decimal("0.00")
            if all_free_shipping or (threshold > 0 and subtotal >= threshold)
            else Decimal(settings.FLAT_SHIPPING_FEE)
        )
        total_amount = subtotal + shipping_fee

        order = Order.objects.create(
            user=request.user if request.user.is_authenticated else None,
            customer_name=data["customer_name"],
            customer_email=data["customer_email"],
            customer_phone=data["customer_phone"],
            address_line1=data["address_line1"],
            address_line2=data.get("address_line2", ""),
            city=data["city"],
            state=data.get("state", "Kerala"),
            pincode=data["pincode"],
            notes=data.get("notes", ""),
            subtotal=subtotal,
            shipping_fee=shipping_fee,
            total_amount=total_amount,
            currency="INR",
            order_status="pending",
            payment_status="pending",
        )
        OrderItem.objects.bulk_create(
            [OrderItem(order=order, **item) for item in prepared_items]
        )

    if not _razorpay_keys_configured():
        return Response(
            {
                "order_id": order.id,
                "order_number": order.order_number,
                "amount": int(total_amount * 100),
                "currency": "INR",
                "razorpay_configured": False,
                "detail": (
                    "Order saved, but Razorpay keys are not yet configured. "
                    "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env "
                    "and VITE_RAZORPAY_KEY_ID in frontend/.env to accept live payments."
                ),
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    try:
        client = _get_razorpay_client()
        rzp_order = client.order.create(
            {
                "amount": int(total_amount * 100),  # paise
                "currency": "INR",
                "receipt": order.order_number,
                "notes": {
                    "order_number": order.order_number,
                    "customer_name": order.customer_name,
                    "customer_phone": order.customer_phone,
                },
            }
        )
    except Exception as exc:
        order.payment_status = "failed"
        order.save(update_fields=["payment_status"])
        return Response(
            {"detail": f"Unable to initialize Razorpay order: {exc}"},
            status=status.HTTP_502_BAD_GATEWAY,
        )

    order.razorpay_order_id = rzp_order["id"]
    order.payment_status = "created"
    order.save(update_fields=["razorpay_order_id", "payment_status"])

    return Response(
        {
            "order_id": order.id,
            "order_number": order.order_number,
            "razorpay_order_id": rzp_order["id"],
            "razorpay_key_id": settings.RAZORPAY_KEY_ID,
            "amount": rzp_order["amount"],
            "currency": rzp_order["currency"],
            "subtotal": str(subtotal),
            "shipping_fee": str(shipping_fee),
            "total_amount": str(total_amount),
            "razorpay_configured": True,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_razorpay_payment(request):
    serializer = VerifyRazorpayPaymentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    order = get_object_or_404(Order, pk=data["order_id"])

    if order.razorpay_order_id != data["razorpay_order_id"]:
        return Response(
            {"detail": "Razorpay order ID does not match this order."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not _razorpay_keys_configured():
        return Response(
            {"detail": "Razorpay credentials are not configured on the server."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    client = _get_razorpay_client()
    try:
        client.utility.verify_payment_signature(
            {
                "razorpay_order_id": data["razorpay_order_id"],
                "razorpay_payment_id": data["razorpay_payment_id"],
                "razorpay_signature": data["razorpay_signature"],
            }
        )
    except razorpay.errors.SignatureVerificationError:
        order.payment_status = "failed"
        order.razorpay_payment_id = data["razorpay_payment_id"]
        order.save(update_fields=["payment_status", "razorpay_payment_id"])
        return Response(
            {"detail": "Payment signature verification failed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    order = _mark_order_paid(
        order,
        payment_id=data["razorpay_payment_id"],
        signature=data["razorpay_signature"],
    )

    return Response(
        {
            "verified": True,
            "message": "Payment verified and order confirmed.",
            "order": OrderSerializer(order).data,
            "whatsapp_notify_url": build_admin_whatsapp_link(order),
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def check_razorpay_payment_status(request, order_id):
    """Allow desktop checkout (especially UPI QR) to detect paid orders via webhook or Razorpay API."""
    rzp_order_id = (request.query_params.get("razorpay_order_id") or "").strip()
    if not rzp_order_id:
        return Response(
            {"detail": "razorpay_order_id query parameter is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    order = Order.objects.filter(pk=order_id, razorpay_order_id=rzp_order_id).prefetch_related("items").first()
    if not order:
        return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

    if order.payment_status == "paid":
        return Response(
            {
                "paid": True,
                "payment_status": "paid",
                "order": OrderSerializer(order).data,
            }
        )

    # Fallback: directly ask Razorpay if a payment for this order succeeded (handles missed/delayed webhooks or desktop QR scans)
    if _razorpay_keys_configured():
        try:
            client = _get_razorpay_client()
            resp = client.order.payments(rzp_order_id)
            payments = resp.get("items", []) if isinstance(resp, dict) else []
            for pay in payments:
                p_status = pay.get("status")
                p_id = pay.get("id", "")
                if p_status == "captured" and p_id:
                    order = _mark_order_paid(order, payment_id=p_id)
                    return Response(
                        {
                            "paid": True,
                            "payment_status": "paid",
                            "source": "razorpay_api",
                            "order": OrderSerializer(order).data,
                        }
                    )
                if p_status == "authorized" and p_id:
                    # Capture authorized UPI/card payment safely when matching exact order amount
                    try:
                        expected_paise = int(Decimal(order.total_amount) * 100)
                        if int(pay.get("amount", 0)) == expected_paise:
                            captured = client.payment.capture(p_id, expected_paise)
                            if captured.get("status") == "captured":
                                order = _mark_order_paid(order, payment_id=p_id)
                                return Response(
                                    {
                                        "paid": True,
                                        "payment_status": "paid",
                                        "source": "razorpay_auto_capture",
                                        "order": OrderSerializer(order).data,
                                    }
                                )
                    except Exception:
                        pass
                    return Response(
                        {
                            "paid": False,
                            "payment_status": "authorized",
                            "razorpay_payment_id": p_id,
                        }
                    )
        except Exception:
            pass

    return Response(
        {
            "paid": False,
            "payment_status": order.payment_status,
        }
    )


@csrf_exempt
@api_view(["POST"])
@permission_classes([AllowAny])
def razorpay_webhook(request):
    """Handle Razorpay server-to-server webhooks so orders stay in sync even if a client drops."""
    webhook_secret = (settings.RAZORPAY_WEBHOOK_SECRET or "").strip()
    if not webhook_secret:
        return Response(
            {"detail": "RAZORPAY_WEBHOOK_SECRET is not configured."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    signature = request.headers.get("X-Razorpay-Signature", "")
    raw_body = request.body.decode("utf-8")

    client = _get_razorpay_client()
    try:
        client.utility.verify_webhook_signature(raw_body, signature, webhook_secret)
    except razorpay.errors.SignatureVerificationError:
        return Response(
            {"detail": "Invalid webhook signature."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        payload = json.loads(raw_body)
    except json.JSONDecodeError:
        return Response({"detail": "Invalid JSON."}, status=status.HTTP_400_BAD_REQUEST)

    event = payload.get("event", "")
    entity_payload = payload.get("payload") or {}
    payment_entity = (entity_payload.get("payment") or {}).get("entity") or {}
    order_entity = (entity_payload.get("order") or {}).get("entity") or {}

    rzp_order_id = payment_entity.get("order_id") or order_entity.get("id") or ""
    rzp_payment_id = payment_entity.get("id") or ""

    if not rzp_order_id:
        return Response({"received": True, "ignored": True})

    order = Order.objects.filter(razorpay_order_id=rzp_order_id).first()
    if not order:
        return Response({"received": True, "order_found": False})

    if event in ("payment.captured", "order.paid"):
        _mark_order_paid(order, payment_id=rzp_payment_id)
        return Response({"received": True, "updated": "paid", "order_number": order.order_number})

    if event == "payment.failed" and order.payment_status != "paid":
        order.payment_status = "failed"
        if rzp_payment_id:
            order.razorpay_payment_id = rzp_payment_id
        order.save(update_fields=["payment_status", "razorpay_payment_id", "updated_at"])
        return Response({"received": True, "updated": "failed", "order_number": order.order_number})

    return Response({"received": True, "event": event})
