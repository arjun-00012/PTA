from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve

admin.site.site_header = "PTA Pickles Administration"
admin.site.site_title = "PTA Pickles Admin"
admin.site.index_title = "Store & Catalog Management"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("store.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
elif not settings.USE_CLOUDINARY:
    # Serve bundled/uploaded media on single-service hosts like Render when Cloudinary is off.
    urlpatterns += [
        re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
    ]
