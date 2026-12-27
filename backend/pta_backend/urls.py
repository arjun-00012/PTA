from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve

admin.site.site_header = "PTA Pickles Administration"
admin.site.site_title = "PTA Pickles Admin"
admin.site.index_title = "Store & Catalog Management"


def cached_media_serve(request, path, document_root=None):
    """Serve media files with 7-day browser cache headers so repeat visits are instant."""
    response = serve(request, path, document_root=document_root)
    if response.status_code in (200, 304):
        response["Cache-Control"] = "public, max-age=604800, stale-while-revalidate=86400"
    return response


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("store.urls")),
]

if settings.DEBUG or not settings.USE_CLOUDINARY:
    urlpatterns += [
        re_path(
            r"^media/(?P<path>.*)$",
            cached_media_serve,
            {"document_root": settings.MEDIA_ROOT},
        ),
    ]
