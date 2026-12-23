"""Resize and compress uploaded images to WebP and persist them in PostgreSQL."""

from io import BytesIO
from pathlib import Path

from PIL import Image, ImageOps

from .models import MediaAsset


def optimize_and_store_image(
    uploaded_file,
    *,
    max_dim: int = 1200,
    quality: int = 82,
) -> MediaAsset:
    raw_name = getattr(uploaded_file, "name", "image") or "image"
    stem = Path(raw_name).stem[:120] or "image"
    uploaded_file.seek(0)
    raw_bytes = uploaded_file.read()

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            has_alpha = img.mode in ("RGBA", "LA") or (
                img.mode == "P" and "transparency" in img.info
            )
            img = img.convert("RGBA" if has_alpha else "RGB")

            if max(img.size) > max_dim:
                img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

            buf = BytesIO()
            img.save(buf, format="WEBP", quality=quality, method=4)
            webp_bytes = buf.getvalue()

        return MediaAsset.objects.create(
            filename=f"{stem}.webp",
            content_type="image/webp",
            data=webp_bytes,
            size_bytes=len(webp_bytes),
        )
    except Exception:
        # Preserve original bytes if Pillow cannot decode the input (e.g. SVG).
        content_type = getattr(uploaded_file, "content_type", None) or "application/octet-stream"
        return MediaAsset.objects.create(
            filename=raw_name[:255],
            content_type=content_type,
            data=raw_bytes,
            size_bytes=len(raw_bytes),
        )
