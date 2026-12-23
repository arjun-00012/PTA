from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import Category, Order, Product, ProductVariant

User = get_user_model()


class StoreAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_superuser(
            username="testadmin",
            email="admin@ptapickles.test",
            password="StrongTestPassword123!",
        )
        self.cat_pickles = Category.objects.create(name="Pickles", slug="pickles", is_active=True)
        self.cat_fusion = Category.objects.create(
            name="Dates & Fusion", slug="dates-fusion", is_active=True
        )
        self.mango = Product.objects.create(
            wp_product_id=8919,
            category=self.cat_pickles,
            name="Mango Pickle",
            slug="mango-pickle",
            price=Decimal("45.00"),
            max_price=Decimal("150.00"),
            weight="150g",
            stock=50,
            is_best_seller=False,
        )
        self.mango_500 = ProductVariant.objects.create(
            product=self.mango, label="500g", price=Decimal("150.00"), stock=20, is_default=False
        )
        self.dates = Product.objects.create(
            wp_product_id=8940,
            category=self.cat_fusion,
            name="Dates Pickle",
            slug="dates-pickle",
            price=Decimal("45.00"),
            max_price=Decimal("190.00"),
            weight="100g",
            stock=30,
            is_best_seller=True,
        )

    def test_public_categories_and_best_seller_filter(self):
        cat_resp = self.client.get("/api/categories/")
        self.assertEqual(cat_resp.status_code, 200)
        self.assertEqual(len(cat_resp.json()), 2)

        best_resp = self.client.get("/api/products/?best_seller=true")
        self.assertEqual(best_resp.status_code, 200)
        names = [p["name"] for p in best_resp.json()]
        self.assertEqual(names, ["Dates Pickle"])

        search_resp = self.client.get("/api/products/?search=mango")
        self.assertEqual(search_resp.status_code, 200)
        self.assertEqual(search_resp.json()[0]["slug"], "mango-pickle")

        cat_filter = self.client.get("/api/products/?category=dates-fusion")
        self.assertEqual(len(cat_filter.json()), 1)
        self.assertEqual(cat_filter.json()[0]["slug"], "dates-pickle")

    def test_unauthenticated_admin_writes_rejected(self):
        resp = self.client.patch(
            f"/api/products/{self.mango.id}/", {"is_best_seller": True}, format="json"
        )
        self.assertEqual(resp.status_code, 401)
        orders_resp = self.client.get("/api/orders/")
        self.assertEqual(orders_resp.status_code, 401)

    def test_jwt_admin_best_seller_toggle_and_stats(self):
        tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        )
        self.assertEqual(tok.status_code, 200)
        access = tok.json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        patch_resp = self.client.patch(
            f"/api/products/{self.mango.id}/", {"is_best_seller": True}, format="json"
        )
        self.assertEqual(patch_resp.status_code, 200)
        self.assertTrue(patch_resp.json()["is_best_seller"])

        stats = self.client.get("/api/admin/stats/")
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(stats.json()["best_sellers_count"], 2)

    @override_settings(RAZORPAY_KEY_ID="rzp_test_placeholder", RAZORPAY_KEY_SECRET="replace_with_secret")
    def test_create_order_returns_503_when_razorpay_keys_placeholder(self):
        payload = {
            "customer_name": "Adhil",
            "customer_email": "adhil@example.com",
            "customer_phone": "+919747196573",
            "address_line1": "Beach Road",
            "city": "Calicut",
            "state": "Kerala",
            "pincode": "673001",
            "items": [{"product_id": self.mango.id, "variant_id": self.mango_500.id, "quantity": 2}],
        }
        resp = self.client.post("/api/payments/create-order/", payload, format="json")
        self.assertEqual(resp.status_code, 503)
        self.assertFalse(resp.json()["razorpay_configured"])
        self.assertEqual(Order.objects.count(), 1)
        order = Order.objects.first()
        self.assertEqual(order.subtotal, Decimal("300.00"))
        self.assertEqual(order.shipping_fee, Decimal("50.00"))
        self.assertEqual(order.total_amount, Decimal("350.00"))

    @override_settings(RAZORPAY_KEY_ID="rzp_test_live123", RAZORPAY_KEY_SECRET="secret_live123")
    @patch("store.views.razorpay.Client")
    def test_razorpay_create_and_verify_payment_flow(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_MOCK123",
            "amount": 60000,
            "currency": "INR",
        }
        mock_client.utility.verify_payment_signature.return_value = None
        mock_client_cls.return_value = mock_client

        create_resp = self.client.post(
            "/api/payments/create-order/",
            {
                "customer_name": "Vinal",
                "customer_email": "vinal@example.com",
                "customer_phone": "+919747196573",
                "address_line1": "SM Street",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673001",
                "items": [{"product_id": self.mango.id, "variant_id": self.mango_500.id, "quantity": 4}],
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, 201)
        data = create_resp.json()
        self.assertEqual(data["razorpay_order_id"], "order_MOCK123")
        # Subtotal = 600 >= 499 => free shipping
        self.assertEqual(Decimal(data["shipping_fee"]), Decimal("0.00"))

        verify_resp = self.client.post(
            "/api/payments/verify/",
            {
                "order_id": data["order_id"],
                "razorpay_order_id": "order_MOCK123",
                "razorpay_payment_id": "pay_MOCK456",
                "razorpay_signature": "sig_valid",
            },
            format="json",
        )
        self.assertEqual(verify_resp.status_code, 200)
        self.assertTrue(verify_resp.json()["verified"])

        order = Order.objects.get(pk=data["order_id"])
        self.assertEqual(order.payment_status, "paid")
        self.assertEqual(order.order_status, "confirmed")
        self.mango_500.refresh_from_db()
        self.assertEqual(self.mango_500.stock, 16)

    def test_customer_registration_creates_non_staff_user(self):
        resp = self.client.post(
            "/api/auth/register/",
            {
                "username": "newbuyer",
                "email": "buyer@example.com",
                "first_name": "Arun",
                "last_name": "Kumar",
                "password": "SafePassword123!",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        data = resp.json()
        self.assertIn("access", data)
        self.assertFalse(data["user"]["is_staff"])

        # Customer must NOT access admin stats
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {data['access']}")
        stats_resp = self.client.get("/api/admin/stats/")
        self.assertEqual(stats_resp.status_code, 403)
        me_resp = self.client.get("/api/auth/me/")
        self.assertEqual(me_resp.status_code, 200)
        self.assertEqual(me_resp.json()["username"], "newbuyer")

    def test_saved_addresses_primary_promotion_and_profile_update(self):
        reg = self.client.post(
            "/api/auth/register/",
            {
                "username": "addruser",
                "email": "addr@example.com",
                "first_name": "Maya",
                "last_name": "Nair",
                "password": "SafePassword123!",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 201)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg.json()['access']}")

        # Update phone on profile
        upd = self.client.patch("/api/auth/me/", {"phone": "+919747196573"}, format="json")
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["phone"], "+919747196573")

        # First address automatically becomes primary
        a1 = self.client.post(
            "/api/addresses/",
            {
                "label": "Home",
                "full_name": "Maya Nair",
                "email": "addr@example.com",
                "phone": "+919747196573",
                "address_line1": "SM Street",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673001",
                "is_primary": False,
            },
            format="json",
        )
        self.assertEqual(a1.status_code, 201)
        self.assertTrue(a1.json()["is_primary"])

        # Second address marked primary clears first
        a2 = self.client.post(
            "/api/addresses/",
            {
                "label": "Work",
                "full_name": "Maya Nair",
                "email": "addr@example.com",
                "phone": "+919747196573",
                "address_line1": "Cyberpark",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673016",
                "is_primary": True,
            },
            format="json",
        )
        self.assertEqual(a2.status_code, 201)
        self.assertTrue(a2.json()["is_primary"])
        self.assertFalse(self.client.get(f"/api/addresses/{a1.json()['id']}/").json()["is_primary"])

        # Deleting primary promotes remaining address to primary
        del_resp = self.client.delete(f"/api/addresses/{a2.json()['id']}/")
        self.assertEqual(del_resp.status_code, 204)
        self.assertTrue(self.client.get(f"/api/addresses/{a1.json()['id']}/").json()["is_primary"])

        # Personal orders endpoint works
        my_orders = self.client.get("/api/orders/my/")
        self.assertEqual(my_orders.status_code, 200)
        self.assertEqual(my_orders.json(), [])
