# PTA Pickles — Full-Stack E-Commerce Store

Modern full-stack rebuild of **PTA Pickles** (`https://ptapickles.com`, Calicut, Kerala) using:
- **Frontend:** React 18, Vite, Tailwind CSS, Framer Motion, Lucide React
- **Backend:** Django 5, Django REST Framework, SimpleJWT, PostgreSQL (with SQLite local fallback), Razorpay Python SDK

---

## Project Structure

```text
pickles/
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── manage.py
│   ├── pta_backend/
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── store/
│   │   ├── models.py          # Category, Product, ProductVariant, Order, OrderItem
│   │   ├── serializers.py
│   │   ├── views.py           # Public catalog, JWT Admin CRUD, Orders, Razorpay create/verify
│   │   ├── permissions.py
│   │   ├── urls.py
│   │   ├── admin.py           # Django Admin with best-seller actions & inline variants
│   │   └── management/commands/
│   │       └── import_wp_catalog.py
│   ├── media/                 # Downloaded PTA Pickles product, category, and brand images
│   └── seed/
│       ├── pta_catalog.json
│       └── pta_catalog_sample.csv
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── public/images/
    │   ├── pta-logo.png
    │   ├── pta-brand.webp
    │   ├── pta-hero.webp
    │   └── story/             # 5-stage Tree-to-Box hero frames (swappable)
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── lib/api.js
        ├── context/
        │   ├── AuthContext.jsx
        │   └── CartContext.jsx
        ├── components/
        │   ├── Navbar.jsx
        │   ├── Footer.jsx
        │   ├── TreeToBoxHero.jsx
        │   ├── ProductCard.jsx
        │   ├── ProductDetailModal.jsx
        │   └── CartDrawer.jsx
        └── pages/
            ├── HomePage.jsx
            ├── ProductsPage.jsx
            ├── CheckoutPage.jsx
            ├── AdminLoginPage.jsx
            └── AdminDashboardPage.jsx
```

---

## Local Run Commands

### 1. Backend (Django + DRF + PostgreSQL)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# Copy env template and update PostgreSQL / Razorpay keys
copy .env.example .env

# Apply migrations & import the exact PTA Pickles seed catalog
python manage.py migrate
python manage.py import_wp_catalog --source seed/pta_catalog.json

# Create your staff admin user (used for both /admin Django Admin and React /admin dashboard)
python manage.py createsuperuser

# Run the API server
python manage.py runserver 8000
```

> **Database Note:** `backend/.env` defaults to SQLite (`sqlite:///db.sqlite3`) so you can run locally immediately. Switch `DATABASE_URL=postgres://postgres:password@localhost:5432/pta_pickles` once PostgreSQL is running.

### 2. Frontend (React + Vite + Tailwind + Framer Motion)

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Catalog & Media Migration (`import_wp_catalog`)

No WordPress admin passwords are required or embedded anywhere.

```powershell
# Import from bundled exact PTA Pickles JSON export
python manage.py import_wp_catalog --source seed/pta_catalog.json

# Import from CSV schema
python manage.py import_wp_catalog --source seed/pta_catalog_sample.csv

# Sync directly from public WordPress/WooCommerce feeds (auto-downloads images into MEDIA_ROOT)
python manage.py import_wp_catalog --source https://ptapickles.com --download-media

# Preview without modifying the database
python manage.py import_wp_catalog --source https://ptapickles.com --dry-run
```

The live site's WooCommerce Store API (`/wp-json/wc/store/v1/products`) currently returns HTTP 500 while single product pages show "Coming Soon", so the importer automatically falls back to `/wp-json/wp/v2/product`, `/wp-json/wp/v2/product_cat`, and `/wp-json/wp/v2/media`.

---

## Razorpay Configuration

Add your keys from the Razorpay Dashboard:

- `backend/.env`:
  ```env
  RAZORPAY_KEY_ID=rzp_test_xxxxxxxxx
  RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx
  ```
- `frontend/.env`:
  ```env
  VITE_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxx
  ```

Payments are created on `POST /api/payments/create-order/` and verified server-side with HMAC signature verification (`client.utility.verify_payment_signature`) on `POST /api/payments/verify/`.

---

## Key API Endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/token/` | Public | Obtain JWT access & refresh tokens |
| `POST` | `/api/auth/token/refresh/` | Public | Refresh JWT access token |
| `GET` | `/api/categories/` | Public | Active categories with product counts |
| `POST/PATCH/DELETE` | `/api/categories/<id>/` | Admin JWT | Manage categories & image uploads |
| `GET` | `/api/products/` | Public | Filter by `?category=`, `?best_seller=true`, `?search=`, `?ordering=` |
| `POST/PATCH/DELETE` | `/api/products/<id>/` | Admin JWT | Manage products, variants, and `is_best_seller` toggle |
| `GET/PATCH` | `/api/orders/` | Admin JWT | Inspect Razorpay orders & update fulfillment status |
| `POST` | `/api/payments/create-order/` | Public | Create Django Order + Razorpay order |
| `POST` | `/api/payments/verify/` | Public | Verify Razorpay payment signature & decrement stock |
