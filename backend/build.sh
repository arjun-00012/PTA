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
