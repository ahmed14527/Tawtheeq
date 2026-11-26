"""Clinical domain services: safe media uploads, QR code generation, and validation."""

import io
import os
import re
import uuid

import qrcode
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile

ALLOWED_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def _slugify_segment(value: str, fallback: str = 'record') -> str:
    cleaned = re.sub(r'[^A-Za-z0-9_-]+', '_', (value or '').strip())
    cleaned = cleaned.strip('_')
    return cleaned[:48] if cleaned else fallback


def safe_baby_upload_path(folder: str, instance, filename: str) -> str:
    """Build a collision-free, path-traversal-safe upload path for baby-related media."""
    _, raw_ext = os.path.splitext(filename or '')
    ext = raw_ext.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        ext = '.png'

    baby = getattr(instance, 'baby', None)
    name_part = _slugify_segment(getattr(baby, 'name_en', ''), 'baby')
    mrn_part = _slugify_segment(getattr(baby, 'mrn', ''), 'unknown')
    token = uuid.uuid4().hex[:8]
    return f'{folder}/{name_part}_{mrn_part}_{token}{ext}'


def safe_profile_picture_path(instance, filename: str) -> str:
    """Build a safe upload path for user profile pictures."""
    _, raw_ext = os.path.splitext(filename or '')
    ext = raw_ext.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        ext = '.png'
    username_part = _slugify_segment(getattr(instance, 'username', ''), 'user')
    token = uuid.uuid4().hex[:8]
    return f'profile_pictures/{username_part}_{token}{ext}'


def validate_image_file(file_obj) -> None:
    """Validate uploaded image extension and size."""
    if not file_obj:
        return
    _, ext = os.path.splitext(getattr(file_obj, 'name', '') or '')
    if ext and ext.lower() not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError(
            f'Unsupported image format "{ext}". Allowed formats: JPG, JPEG, PNG, WEBP.'
        )
    size = getattr(file_obj, 'size', None)
    if size is not None and size > MAX_IMAGE_SIZE_BYTES:
        raise ValidationError('Image file size must not exceed 10 MB.')


def generate_bottle_qr_image(unique_number: str, baby_mrn: str, bottle_number: int) -> ContentFile:
    """Generate a real scannable QR code PNG image for an EBM bottle."""
    payload = f'TAWTHEEQ|MRN:{baby_mrn}|BOTTLE:{bottle_number}|UID:{unique_number}'
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=3,
    )
    qr.add_data(payload)
    qr.make(fit=True)
    img = qr.make_image(fill_color='#0f172a', back_color='#ffffff')

    buffer = io.BytesIO()
    img.save(buffer, format='PNG')
    filename = f'qr_{_slugify_segment(unique_number, "bottle")}.png'
    return ContentFile(buffer.getvalue(), name=filename)
