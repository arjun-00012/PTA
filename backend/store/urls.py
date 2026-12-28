from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import (
    CategoryViewSet,
    OrderViewSet,
    ProductViewSet,
    SavedAddressViewSet,
    admin_bootstrap,
    admin_stats,
    auth_me,
    check_razorpay_payment_status,
    create_razorpay_order,
    health_check,
    my_orders,
    public_bootstrap,
    razorpay_webhook,
    register_user,
    serve_media_asset,
    verify_razorpay_payment,
)

router = DefaultRouter()
router.register(r"categories", CategoryViewSet, basename="category")
router.register(r"products", ProductViewSet, basename="product")
router.register(r"orders", OrderViewSet, basename="order")
router.register(r"addresses", SavedAddressViewSet, basename="address")

urlpatterns = [
    path("health/", health_check, name="health_check"),
    path("bootstrap/", public_bootstrap, name="public_bootstrap"),
    path("media/<uuid:asset_id>/", serve_media_asset, name="serve_media_asset"),
    path("auth/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/register/", register_user, name="auth_register"),
    path("auth/me/", auth_me, name="auth_me"),
    path("orders/my/", my_orders, name="my_orders"),
    path("admin/bootstrap/", admin_bootstrap, name="admin_bootstrap"),
    path("admin/stats/", admin_stats, name="admin_stats"),
    path("payments/create-order/", create_razorpay_order, name="create_razorpay_order"),
    path("payments/verify/", verify_razorpay_payment, name="verify_razorpay_payment"),
    path("payments/status/<int:order_id>/", check_razorpay_payment_status, name="check_razorpay_payment_status"),
    path("payments/webhook/", razorpay_webhook, name="razorpay_webhook"),
    path("", include(router.urls)),
]
