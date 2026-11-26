from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from .services import generate_bottle_qr_image, safe_baby_upload_path, validate_image_file


# Upload path functions (names preserved for existing migration compatibility)
def face_photo_upload(instance, filename):
    return safe_baby_upload_path('face_photos', instance, filename)


def footprint_upload(instance, filename):
    return safe_baby_upload_path('foot_prints', instance, filename)


def retina_upload(instance, filename):
    return safe_baby_upload_path('retina_prints', instance, filename)


def mother_id_upload(instance, filename):
    return safe_baby_upload_path('mother_ids', instance, filename)


def qr_code_upload(instance, filename):
    return safe_baby_upload_path('qr_codes', instance, filename)


def validate_nurse(user_or_pk):
    """Validate that a ForeignKey target is a CustomUser with role='Nurse'."""
    if user_or_pk is None:
        return
    if hasattr(user_or_pk, 'role'):
        user = user_or_pk
    else:
        user_model = get_user_model()
        user = user_model.objects.filter(pk=user_or_pk).first()
    if not user or user.role != 'Nurse':
        raise ValidationError('User must be a nurse.')


class Baby(models.Model):
    GENDER_CHOICES = (
        ('male', 'Male'),
        ('female', 'Female'),
    )

    name_en = models.CharField(max_length=100)
    name_ar = models.CharField(max_length=100)
    mrn = models.CharField(max_length=50, unique=True)
    visit_number = models.CharField(max_length=50)
    passport_or_id = models.CharField(max_length=50)
    birth_certificate_id = models.CharField(max_length=50)

    date_of_birth = models.DateField()
    current_date = models.DateField(default=timezone.localdate)
    days_of_life = models.IntegerField(validators=[MinValueValidator(0)])

    gestational_age_at_birth = models.IntegerField(
        help_text='Gestational age at birth in weeks',
        validators=[MinValueValidator(20)],
    )
    corrected_gestational_age = models.IntegerField(
        help_text='Corrected gestational age in weeks',
        validators=[MinValueValidator(20)],
    )

    gender = models.CharField(max_length=6, choices=GENDER_CHOICES)
    birth_weight = models.FloatField(
        help_text='Birth weight in grams',
        validators=[MinValueValidator(200.0)],
    )

    parent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='babies',
    )
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['mrn']),
            models.Index(fields=['date_of_birth']),
        ]
        verbose_name_plural = 'Babies'

    @property
    def name(self) -> str:
        """Backward-compatible alias for name_en."""
        return self.name_en

    def save(self, *args, **kwargs):
        if self.current_date is None:
            self.current_date = timezone.localdate()
        if self.days_of_life is None and self.date_of_birth and self.current_date:
            self.days_of_life = max(0, (self.current_date - self.date_of_birth).days)
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.name_en} ({self.mrn})'


class BabyFacePhoto(models.Model):
    baby = models.ForeignKey(Baby, on_delete=models.CASCADE, related_name='face_photos')
    photo = models.ImageField(upload_to=face_photo_upload, validators=[validate_image_file])
    captured_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-captured_at']

    def __str__(self):
        return f'Face Photo - {self.baby.name_en} ({self.baby.mrn})'


class BabyFootPrint(models.Model):
    baby = models.ForeignKey(Baby, on_delete=models.CASCADE, related_name='foot_prints')
    image = models.ImageField(upload_to=footprint_upload, validators=[validate_image_file])
    captured_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-captured_at']

    def __str__(self):
        return f'Footprint - {self.baby.name_en} ({self.baby.mrn})'


class BabyRetinaPrint(models.Model):
    baby = models.ForeignKey(Baby, on_delete=models.CASCADE, related_name='retina_prints')
    image = models.ImageField(upload_to=retina_upload, validators=[validate_image_file])
    captured_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-captured_at']

    def __str__(self):
        return f'Retina Print - {self.baby.name_en} ({self.baby.mrn})'


class MotherInfo(models.Model):
    baby = models.OneToOneField(Baby, on_delete=models.CASCADE, related_name='mother_info')
    name_ar = models.CharField(max_length=100)
    name_en = models.CharField(max_length=100)
    age = models.PositiveSmallIntegerField()
    mother_mrn = models.CharField(max_length=50)
    gravida = models.PositiveSmallIntegerField()
    para = models.PositiveSmallIntegerField()
    abortion = models.PositiveSmallIntegerField()
    delivery_date = models.DateField()

    class DeliveryType(models.TextChoices):
        NORMAL = 'Normal', _('Normal Vaginal Delivery')
        C_SECTION = 'C-Section', _('C-Section')

    delivery_type = models.CharField(
        max_length=10,
        choices=DeliveryType.choices,
        default=DeliveryType.NORMAL,
    )

    class Meta:
        verbose_name_plural = 'Mother info records'

    def __str__(self):
        return f'{self.name_en} (Mother of {self.baby.name_en})'


class MotherID(models.Model):
    baby = models.OneToOneField(Baby, on_delete=models.CASCADE, related_name='mother_id')
    id_image = models.ImageField(upload_to=mother_id_upload, validators=[validate_image_file])
    scanned_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'Mother ID - {self.baby.name_en} ({self.baby.mrn})'


class BottleQRCode(models.Model):
    baby = models.ForeignKey(Baby, on_delete=models.CASCADE, related_name='bottle_qr_codes')
    bottle_number = models.PositiveIntegerField()
    unique_number = models.CharField(max_length=100, unique=True)
    qr_code_image = models.ImageField(
        upload_to=qr_code_upload,
        blank=True,
        validators=[validate_image_file],
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.qr_code_image and self.baby_id and self.unique_number:
            qr_file = generate_bottle_qr_image(
                unique_number=self.unique_number,
                baby_mrn=self.baby.mrn,
                bottle_number=self.bottle_number,
            )
            self.qr_code_image.save(qr_file.name, qr_file, save=False)
        super().save(*args, **kwargs)

    def __str__(self):
        return f'QR #{self.bottle_number} ({self.unique_number}) - {self.baby.name_en}'


class EBMBottle(models.Model):
    class BottleStatus(models.TextChoices):
        STORED = 'stored', 'Stored'
        IN_USE = 'in_use', 'In Use'
        CONSUMED = 'consumed', 'Consumed'
        DISCARDED = 'discarded', 'Discarded'

    baby = models.ForeignKey(Baby, on_delete=models.CASCADE, related_name='ebm_bottles')
    order = models.PositiveIntegerField()
    date_expressed = models.DateField()
    date_delivered = models.DateField()
    bottle_number = models.PositiveIntegerField()
    unique_number = models.CharField(max_length=100, unique=True)
    volume_ml = models.FloatField(validators=[MinValueValidator(0.1)])
    variable_volume = models.BooleanField(default=False)
    status = models.CharField(
        max_length=16,
        choices=BottleStatus.choices,
        default=BottleStatus.STORED,
    )
    expires_at = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['baby', 'status']),
            models.Index(fields=['unique_number']),
        ]

    def __str__(self):
        return f'Bottle_{self.bottle_number}_{self.unique_number}_{self.baby.name_en}_{self.baby.mrn}'


class EBMUse(models.Model):
    ebm_bottle = models.ForeignKey(EBMBottle, on_delete=models.CASCADE, related_name='uses')
    volume_used_ml = models.FloatField(validators=[MinValueValidator(0.0)])
    discarded_volume_ml = models.FloatField(blank=True, null=True)
    total_used_bottles = models.IntegerField(default=0)
    total_volume_used = models.FloatField(default=0.0)
    total_milk_discards = models.IntegerField(default=0)
    total_variable_ebm_bottles = models.IntegerField(default=0)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='recorded_ebm_uses',
    )
    used_at = models.DateTimeField(default=timezone.now)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-used_at', '-id']

    def clean(self):
        if self.volume_used_ml is not None and self.volume_used_ml < 0:
            raise ValidationError({'volume_used_ml': 'Volume used cannot be negative.'})
        if self.ebm_bottle_id and self.volume_used_ml is not None:
            if self.volume_used_ml > self.ebm_bottle.volume_ml:
                raise ValidationError(
                    {
                        'volume_used_ml': (
                            f'Volume used ({self.volume_used_ml} mL) cannot exceed '
                            f'bottle volume ({self.ebm_bottle.volume_ml} mL).'
                        )
                    }
                )

    def save(self, *args, **kwargs):
        if self.ebm_bottle_id and self.volume_used_ml is not None:
            self.discarded_volume_ml = round(
                max(0.0, self.ebm_bottle.volume_ml - self.volume_used_ml),
                2,
            )
        super().save(*args, **kwargs)
        # Update parent bottle status cleanly
        if self.ebm_bottle_id:
            new_status = (
                EBMBottle.BottleStatus.DISCARDED
                if (self.discarded_volume_ml or 0) > 0
                else EBMBottle.BottleStatus.CONSUMED
            )
            if self.ebm_bottle.status != new_status:
                EBMBottle.objects.filter(pk=self.ebm_bottle_id).update(status=new_status)

    def __str__(self):
        return f'EBM Use for Bottle {self.ebm_bottle_id} ({self.volume_used_ml} mL)'


class MilkVerification(models.Model):
    class VerificationStatus(models.TextChoices):
        PENDING = 'pending', 'Pending'
        VERIFIED = 'verified', 'Verified'
        FAILED = 'failed', 'Failed'

    baby = models.ForeignKey(Baby, on_delete=models.CASCADE, related_name='milk_verifications')
    bottle = models.ForeignKey(EBMBottle, on_delete=models.CASCADE, related_name='verifications')
    nurse_one = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='verifications_as_nurse_one',
        validators=[validate_nurse],
    )
    nurse_two = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='verifications_as_nurse_two',
        validators=[validate_nurse],
    )
    verified = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
    )
    verify_face_with_qr = models.BooleanField(default=False)
    verify_footprint_with_qr = models.BooleanField(default=False)
    verify_retina_with_qr = models.BooleanField(default=False)
    verify_mother_id_or_fingerprint = models.BooleanField(default=False)
    match_with_mother = models.BooleanField(default=False)
    reprint_required = models.BooleanField(default=False)
    failure_reason = models.TextField(blank=True, default='')
    notes = models.TextField(blank=True, default='')
    timestamp = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-timestamp', '-id']
        indexes = [
            models.Index(fields=['status', '-timestamp']),
            models.Index(fields=['baby', 'bottle']),
        ]

    def __str__(self):
        return f'Verification for {self.baby.name_en} - {self.bottle.unique_number}'
