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
