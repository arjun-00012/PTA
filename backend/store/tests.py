from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import Category, Order, Product, ProductVariant

User = get_user_model()


class StoreAPITests(TestCase):
    def setUp(self):
        cache.clear()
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
        self.assertEqual(order.shipping_fee, Decimal("60.00"))
        self.assertEqual(order.total_amount, Decimal("360.00"))

    @override_settings(RAZORPAY_KEY_ID="rzp_test_live123", RAZORPAY_KEY_SECRET="secret_live123")
    @patch("store.views.razorpay.Client")
    def test_razorpay_create_and_verify_payment_flow(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_MOCK123",
            "amount": 66000,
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
        # Flat ₹60 shipping on all orders (FREE_SHIPPING_THRESHOLD=0)
        self.assertEqual(Decimal(data["shipping_fee"]), Decimal("60.00"))
        self.assertEqual(Decimal(data["total_amount"]), Decimal("660.00"))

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

    def test_health_endpoint(self):
        resp = self.client.get("/api/health/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "ok")

        # Always returns tiny JSON even for text/html uptime monitors, and supports HEAD
        html_accept = self.client.get("/api/health/", HTTP_ACCEPT="text/html")
        self.assertEqual(html_accept.status_code, 200)
        self.assertIn("application/json", html_accept["Content-Type"])
        self.assertLess(len(html_accept.content), 200)

        head_resp = self.client.head("/api/health/")
        self.assertEqual(head_resp.status_code, 200)

    @override_settings(
        RAZORPAY_KEY_ID="rzp_test_live123",
        RAZORPAY_KEY_SECRET="secret_live123",
        RAZORPAY_WEBHOOK_SECRET="whsec_test123",
    )
    @patch("store.views.razorpay.Client")
    def test_webhook_marks_order_paid_idempotently_and_tracking_update(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.utility.verify_webhook_signature.return_value = None
        mock_client_cls.return_value = mock_client

        order = Order.objects.create(
            user=self.admin,
            customer_name="Arjun",
            customer_email="arjun@example.com",
            customer_phone="+919747196573",
            address_line1="SM Street",
            city="Calicut",
            state="Kerala",
            pincode="673001",
            subtotal=Decimal("150.00"),
            shipping_fee=Decimal("50.00"),
            total_amount=Decimal("200.00"),
            razorpay_order_id="order_WH123",
            payment_status="created",
        )
        from .models import OrderItem
        OrderItem.objects.create(
            order=order,
            product=self.mango,
            variant=self.mango_500,
            product_name=self.mango.name,
            weight="500g",
            unit_price=Decimal("150.00"),
            quantity=2,
            line_total=Decimal("300.00"),
        )

        webhook_body = {
            "event": "payment.captured",
            "payload": {
                "payment": {"entity": {"id": "pay_WH999", "order_id": "order_WH123"}}
            },
        }
        w1 = self.client.post(
            "/api/payments/webhook/",
            webhook_body,
            format="json",
            HTTP_X_RAZORPAY_SIGNATURE="valid_sig",
        )
        self.assertEqual(w1.status_code, 200)
        self.assertEqual(w1.json()["updated"], "paid")
        order.refresh_from_db()
        self.assertEqual(order.payment_status, "paid")
        self.assertEqual(order.razorpay_payment_id, "pay_WH999")
        self.mango_500.refresh_from_db()
        self.assertEqual(self.mango_500.stock, 18)

        # Replay webhook — stock must NOT decrement twice!
        w2 = self.client.post(
            "/api/payments/webhook/",
            webhook_body,
            format="json",
            HTTP_X_RAZORPAY_SIGNATURE="valid_sig",
        )
        self.assertEqual(w2.status_code, 200)
        self.mango_500.refresh_from_db()
        self.assertEqual(self.mango_500.stock, 18)

        # Admin saves tracking info -> visible in /api/orders/my/
        tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok.json()['access']}")
        patch_resp = self.client.patch(
            f"/api/orders/{order.id}/",
            {
                "order_status": "shipped",
                "courier_name": "DTDC",
                "tracking_number": "DTDC123456",
                "tracking_url": "https://www.dtdc.in/track",
            },
            format="json",
        )
        self.assertEqual(patch_resp.status_code, 200)
        self.assertEqual(patch_resp.json()["tracking_number"], "DTDC123456")

        my_resp = self.client.get("/api/orders/my/")
        self.assertEqual(my_resp.status_code, 200)
        self.assertEqual(my_resp.json()[0]["courier_name"], "DTDC")
        self.assertEqual(my_resp.json()[0]["tracking_number"], "DTDC123456")

    def test_db_media_asset_webp_upload_and_caching(self):
        from io import BytesIO
        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image
        from .models import MediaAsset

        buf = BytesIO()
        Image.new("RGB", (1800, 1200), color=(211, 32, 39)).save(buf, format="PNG")
        upload = SimpleUploadedFile("big-jar.png", buf.getvalue(), content_type="image/png")

        tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok.json()['access']}")

        resp = self.client.patch(
            f"/api/products/{self.mango.id}/",
            {"image": upload},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 200)
        image_url = resp.json()["image_url"]
        self.assertIn("/api/media/", image_url)

        asset = MediaAsset.objects.first()
        self.assertIsNotNone(asset)
        self.assertEqual(asset.content_type, "image/webp")
        # Resized to <= 1200px wide
        with Image.open(BytesIO(bytes(asset.data))) as out_img:
            self.assertLessEqual(max(out_img.size), 1200)

        # Served with immutable caching + ETag 304
        img_resp = self.client.get(f"/api/media/{asset.id}/")
        self.assertEqual(img_resp.status_code, 200)
        self.assertEqual(img_resp["Content-Type"], "image/webp")
        self.assertIn("immutable", img_resp["Cache-Control"])
        etag = img_resp["ETag"]

        cached_resp = self.client.get(f"/api/media/{asset.id}/", HTTP_IF_NONE_MATCH=etag)
        self.assertEqual(cached_resp.status_code, 304)

    def test_standard_weight_variants_default_200g_and_omit_blank(self):
        import json
        tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok.json()['access']}")

        # Save 200g, 500g, and 1kg — leaving 400g omitted/blank
        payload = {
            "price": "80.00",
            "weight": "200g",
            "variants_json": json.dumps([
                {"label": "1kg", "price": 320, "stock": 15},
                {"label": "400g", "price": "", "stock": 20},
                {"label": "200g", "price": 80, "stock": 40},
                {"label": "500g", "price": 175, "stock": 25},
            ]),
        }
        resp = self.client.patch(f"/api/products/{self.mango.id}/", payload, format="json")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        labels = [v["label"] for v in data["variants"]]
        self.assertEqual(labels, ["200g", "500g", "1kg"])
        self.assertNotIn("400g", labels)
        self.assertEqual(data["weight"], "200g")
        self.assertEqual(Decimal(data["price"]), Decimal("80.00"))
        self.assertTrue(data["variants"][0]["is_default"])

        # Adding a smaller weight (100g) automatically switches default to 100g
        resp2 = self.client.patch(
            f"/api/products/{self.mango.id}/",
            {
                "variants_json": json.dumps([
                    {"label": "500g", "price": 175, "stock": 25},
                    {"label": "100g", "price": 45, "stock": 30},
                    {"label": "200g", "price": 80, "stock": 40},
                ])
            },
            format="json",
        )
        self.assertEqual(resp2.status_code, 200)
        d2 = resp2.json()
        self.assertEqual([v["label"] for v in d2["variants"]], ["100g", "200g", "500g"])
        self.assertEqual(d2["weight"], "100g")
        self.assertEqual(Decimal(d2["price"]), Decimal("45.00"))
        self.assertTrue(d2["variants"][0]["is_default"])
        self.assertFalse(d2["variants"][1]["is_default"])

    def test_multiple_simultaneous_independent_jwt_logins(self):
        # Register two customers concurrently alongside admin
        c1 = self.client.post(
            "/api/auth/register/",
            {
                "username": "tabuser1",
                "email": "tab1@example.com",
                "password": "TabPassword1!",
            },
            format="json",
        ).json()["access"]
        c2 = self.client.post(
            "/api/auth/register/",
            {
                "username": "tabuser2",
                "email": "tab2@example.com",
                "password": "TabPassword2!",
            },
            format="json",
        ).json()["access"]
        adm = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        ).json()["access"]

        # All three tokens remain independently valid at the exact same time
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {c1}")
        self.assertEqual(self.client.get("/api/auth/me/").json()["username"], "tabuser1")
        self.assertEqual(self.client.get("/api/admin/stats/").status_code, 403)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {c2}")
        self.assertEqual(self.client.get("/api/auth/me/").json()["username"], "tabuser2")
        self.assertEqual(self.client.get("/api/admin/stats/").status_code, 403)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {adm}")
        self.assertEqual(self.client.get("/api/auth/me/").json()["username"], "testadmin")
        self.assertEqual(self.client.get("/api/admin/stats/").status_code, 200)

    def test_non_veg_flag_and_enquiry_only_checkout_blocked(self):
        non_veg_cat = Category.objects.create(name="Non-Veg Pickles", slug="non-veg", is_active=True)
        tuna = Product.objects.create(
            category=non_veg_cat,
            name="Tuna (Fish) Pickle",
            slug="tuna-pickle",
            price=Decimal("0.00"),
            weight="200g",
            stock=20,
            is_veg=False,
        )
        prod_resp = self.client.get("/api/products/?category=non-veg")
        self.assertEqual(prod_resp.status_code, 200)
        self.assertFalse(prod_resp.json()[0]["is_veg"])

        # Attempting checkout with an Enquiry-Only (₹0) item must fail cleanly with 400
        bad_order = self.client.post(
            "/api/payments/create-order/",
            {
                "customer_name": "Test Buyer",
                "customer_email": "buyer@example.com",
                "customer_phone": "+919747196573",
                "address_line1": "Beach Road",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673001",
                "items": [{"product_id": tuna.id, "quantity": 1}],
            },
            format="json",
        )
        self.assertEqual(bad_order.status_code, 400)
        self.assertIn("WhatsApp Enquiry", bad_order.json()["detail"])

    def test_delete_product_cleans_up_media_asset_and_media_cache_headers(self):
        from io import BytesIO
        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image
        from .models import MediaAsset

        buf = BytesIO()
        Image.new("RGB", (600, 600), color=(46, 139, 49)).save(buf, format="PNG")
        upload = SimpleUploadedFile("del-test.png", buf.getvalue(), content_type="image/png")

        tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        ).json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")

        upd = self.client.patch(f"/api/products/{self.mango.id}/", {"image": upload}, format="multipart")
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(MediaAsset.objects.count(), 1)

        del_resp = self.client.delete(f"/api/products/{self.mango.id}/")
        self.assertEqual(del_resp.status_code, 204)
        self.assertEqual(MediaAsset.objects.count(), 0)

        # Static/media fallback should send Cache-Control headers
        media_resp = self.client.get("/media/products/mango-pickle.webp")
        if media_resp.status_code == 200:
            self.assertIn("max-age=", media_resp.get("Cache-Control", ""))

    @override_settings(RAZORPAY_KEY_ID="rzp_test_live123", RAZORPAY_KEY_SECRET="secret_live123")
    @patch("store.views.razorpay.Client")
    def test_free_shipping_test_product_charges_zero_shipping(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.create.return_value = {
            "id": "order_FREE1",
            "amount": 100,
            "currency": "INR",
        }
        mock_client_cls.return_value = mock_client

        tp = Product.objects.create(
            category=self.cat_pickles,
            name="Test Product (₹1)",
            slug="test-product-1rs",
            price=Decimal("1.00"),
            weight="10g",
            stock=50,
            free_shipping=True,
            is_active=True,
        )
        # Only staff admins may order test-product-1rs
        adm_tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        ).json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {adm_tok}")

        # Only free-shipping ₹1 item -> shipping ₹0, total ₹1
        r1 = self.client.post(
            "/api/payments/create-order/",
            {
                "customer_name": "Tester",
                "customer_email": "tester@example.com",
                "customer_phone": "+919747196573",
                "address_line1": "Beach Road",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673001",
                "items": [{"product_id": tp.id, "quantity": 1}],
            },
            format="json",
        )
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(Decimal(r1.json()["shipping_fee"]), Decimal("0.00"))
        self.assertEqual(Decimal(r1.json()["total_amount"]), Decimal("1.00"))

        # Mixed with normal product -> standard flat ₹60 shipping applies
        r2 = self.client.post(
            "/api/payments/create-order/",
            {
                "customer_name": "Tester",
                "customer_email": "tester@example.com",
                "customer_phone": "+919747196573",
                "address_line1": "Beach Road",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673001",
                "items": [
                    {"product_id": tp.id, "quantity": 1},
                    {"product_id": self.mango.id, "quantity": 1},
                ],
            },
            format="json",
        )
        self.assertEqual(r2.status_code, 201)
        self.assertEqual(Decimal(r2.json()["shipping_fee"]), Decimal("60.00"))

    @override_settings(RAZORPAY_KEY_ID="rzp_test_live123", RAZORPAY_KEY_SECRET="secret_live123")
    @patch("store.views.razorpay.Client")
    def test_payment_status_endpoint_confirms_qr_payment_via_razorpay_api(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.order.payments.return_value = {
            "items": [{"id": "pay_QR777", "status": "captured", "amount": 100}]
        }
        mock_client_cls.return_value = mock_client

        order = Order.objects.create(
            customer_name="QR Buyer",
            customer_email="qr@example.com",
            customer_phone="+919747196573",
            address_line1="Beach Road",
            city="Calicut",
            state="Kerala",
            pincode="673001",
            subtotal=Decimal("1.00"),
            shipping_fee=Decimal("0.00"),
            total_amount=Decimal("1.00"),
            razorpay_order_id="order_QR123",
            payment_status="created",
        )

        # Wrong razorpay_order_id must return 404
        bad = self.client.get(f"/api/payments/status/{order.id}/?razorpay_order_id=order_WRONG")
        self.assertEqual(bad.status_code, 404)

        # Matching ID queries Razorpay API, marks order paid idempotently, returns confirmed order
        ok = self.client.get(f"/api/payments/status/{order.id}/?razorpay_order_id=order_QR123")
        self.assertEqual(ok.status_code, 200)
        self.assertTrue(ok.json()["paid"])
        self.assertEqual(ok.json()["order"]["razorpay_payment_id"], "pay_QR777")
        order.refresh_from_db()
        self.assertEqual(order.payment_status, "paid")

    def test_combo_category_first_and_admin_creates_3_product_combo(self):
        import json
        combos_cat = Category.objects.create(
            name="Combos", slug="combos", display_order=0, is_active=True
        )
        # First category returned publicly must be Combos
        cat_resp = self.client.get("/api/categories/")
        self.assertEqual(cat_resp.status_code, 200)
        self.assertEqual(cat_resp.json()[0]["slug"], "combos")

        lemon = Product.objects.create(
            category=self.cat_pickles,
            name="Lemon Pickle",
            slug="lemon-pickle",
            price=Decimal("45.00"),
            weight="200g",
            stock=50,
            is_veg=True,
        )
        tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        ).json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")

        create_resp = self.client.post(
            "/api/products/",
            {
                "name": "Sample Trio Combo",
                "category": combos_cat.id,
                "price": "125.00",
                "weight": "200g",
                "stock": 25,
                "is_combo": "true",
                "combo_item_count": 3,
                "combo_product_ids_json": json.dumps([self.mango.id, self.dates.id, lemon.id]),
                "variants_json": json.dumps([
                    {"label": "200g", "price": 125, "stock": 25},
                    {"label": "500g", "price": 240, "stock": 20},
                    {"label": "1kg", "price": 410, "stock": 10},
                ]),
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, 201)
        data = create_resp.json()
        self.assertTrue(data["is_combo"])
        self.assertEqual(data["combo_item_count"], 3)
        self.assertEqual(len(data["combo_items"]), 3)
        self.assertEqual([v["label"] for v in data["variants"]], ["200g", "500g", "1kg"])

        # Visible on public products listing under both All and ?category=combos
        list_all = self.client.get("/api/products/")
        self.assertTrue(any(p["slug"] == data["slug"] for p in list_all.json()))
        list_combos = self.client.get("/api/products/?category=combos")
        self.assertEqual(len(list_combos.json()), 1)

    def test_public_and_admin_bootstrap_endpoints(self):
        pub = self.client.get("/api/bootstrap/")
        self.assertEqual(pub.status_code, 200)
        self.assertIn("categories", pub.json())
        self.assertIn("products", pub.json())
        self.assertIn("max-age=60", pub.get("Cache-Control", ""))

        # Unauthenticated admin bootstrap must reject with 401
        unauth = self.client.get("/api/admin/bootstrap/")
        self.assertEqual(unauth.status_code, 401)

        tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        ).json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")
        adm = self.client.get("/api/admin/bootstrap/")
        self.assertEqual(adm.status_code, 200)
        for key in ("stats", "categories", "products", "orders"):
            self.assertIn(key, adm.json())

    def test_test_product_1rs_visible_and_buyable_only_for_admin(self):
        tp = Product.objects.create(
            category=self.cat_pickles,
            name="Test Product (₹1)",
            slug="test-product-1rs",
            price=Decimal("1.00"),
            weight="10g",
            stock=50,
            free_shipping=True,
            is_active=True,
        )
        # 1) Guest / anonymous: hidden from bootstrap, products, detail, and blocked on checkout
        self.assertFalse(any(p["slug"] == "test-product-1rs" for p in self.client.get("/api/bootstrap/").json()["products"]))
        self.assertFalse(any(p["slug"] == "test-product-1rs" for p in self.client.get("/api/products/").json()))
        self.assertEqual(self.client.get("/api/products/by-slug/test-product-1rs/").status_code, 404)
        guest_buy = self.client.post(
            "/api/payments/create-order/",
            {
                "customer_name": "Guest",
                "customer_email": "guest@example.com",
                "customer_phone": "+919747196573",
                "address_line1": "Road",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673001",
                "items": [{"product_id": tp.id, "quantity": 1}],
            },
            format="json",
        )
        self.assertEqual(guest_buy.status_code, 403)

        # 2) Regular customer: still hidden and blocked on checkout
        cust_tok = self.client.post(
            "/api/auth/register/",
            {"username": "normalbuyer", "email": "normal@example.com", "password": "SafePassword123!"},
            format="json",
        ).json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {cust_tok}")
        self.assertFalse(any(p["slug"] == "test-product-1rs" for p in self.client.get("/api/products/").json()))
        self.assertFalse(any(p["slug"] == "test-product-1rs" for p in self.client.get("/api/bootstrap/").json()["products"]))
        cust_buy = self.client.post(
            "/api/payments/create-order/",
            {
                "customer_name": "Normal",
                "customer_email": "normal@example.com",
                "customer_phone": "+919747196573",
                "address_line1": "Road",
                "city": "Calicut",
                "state": "Kerala",
                "pincode": "673001",
                "items": [{"product_id": tp.id, "quantity": 1}],
            },
            format="json",
        )
        self.assertEqual(cust_buy.status_code, 403)

        # 3) Admin: visible in bootstrap, products, and detail!
        adm_tok = self.client.post(
            "/api/auth/token/",
            {"username": "testadmin", "password": "StrongTestPassword123!"},
            format="json",
        ).json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {adm_tok}")
        self.assertTrue(any(p["slug"] == "test-product-1rs" for p in self.client.get("/api/bootstrap/").json()["products"]))
        self.assertTrue(any(p["slug"] == "test-product-1rs" for p in self.client.get("/api/products/").json()))
        self.assertEqual(self.client.get("/api/products/by-slug/test-product-1rs/").status_code, 200)
