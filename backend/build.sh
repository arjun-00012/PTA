#!/usr/bin/env bash
set -o errexit
set -x

pip install --upgrade pip "setuptools<81"
pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput

# Seed catalog ONLY when database has zero products so live Admin edits are never overwritten.
python -c "
import os, django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'pta_backend.settings')
django.setup()
from django.core.management import call_command
from store.models import Product
if Product.objects.count() == 0:
    print('Empty catalog detected — importing seed/pta_catalog.json')
    call_command('import_wp_catalog', source='seed/pta_catalog.json')
else:
    print('Catalog already has', Product.objects.count(), 'products — skipping seed import.')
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
