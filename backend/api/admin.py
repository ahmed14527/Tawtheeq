from django.contrib import admin

from .models import (
    Baby,
    BabyFacePhoto,
    BabyFootPrint,
    BabyRetinaPrint,
    BottleQRCode,
    EBMBottle,
    EBMUse,
    MilkVerification,
    MotherID,
    MotherInfo,
)


@admin.register(Baby)
class BabyAdmin(admin.ModelAdmin):
    list_display = ('mrn', 'name_en', 'name_ar', 'gender', 'date_of_birth', 'birth_weight', 'parent')
    list_filter = ('gender', 'date_of_birth')
    search_fields = ('mrn', 'name_en', 'name_ar', 'visit_number', 'birth_certificate_id')


@admin.register(MotherInfo)
class MotherInfoAdmin(admin.ModelAdmin):
    list_display = ('name_en', 'mother_mrn', 'baby', 'delivery_type', 'delivery_date')
    list_filter = ('delivery_type', 'delivery_date')
    search_fields = ('name_en', 'name_ar', 'mother_mrn', 'baby__mrn')


@admin.register(MotherID)
class MotherIDAdmin(admin.ModelAdmin):
    list_display = ('baby', 'scanned_at')


@admin.register(BabyFacePhoto)
class BabyFacePhotoAdmin(admin.ModelAdmin):
    list_display = ('baby', 'captured_at')


@admin.register(BabyFootPrint)
class BabyFootPrintAdmin(admin.ModelAdmin):
    list_display = ('baby', 'captured_at')


@admin.register(BabyRetinaPrint)
class BabyRetinaPrintAdmin(admin.ModelAdmin):
    list_display = ('baby', 'captured_at')


@admin.register(BottleQRCode)
class BottleQRCodeAdmin(admin.ModelAdmin):
    list_display = ('unique_number', 'bottle_number', 'baby', 'created_at')
    search_fields = ('unique_number', 'baby__mrn', 'baby__name_en')


@admin.register(EBMBottle)
class EBMBottleAdmin(admin.ModelAdmin):
    list_display = (
        'unique_number',
        'bottle_number',
        'baby',
        'volume_ml',
        'variable_volume',
        'status',
        'date_expressed',
    )
    list_filter = ('status', 'variable_volume', 'date_expressed')
    search_fields = ('unique_number', 'baby__mrn', 'baby__name_en')


@admin.register(EBMUse)
class EBMUseAdmin(admin.ModelAdmin):
    list_display = ('ebm_bottle', 'volume_used_ml', 'discarded_volume_ml', 'recorded_by', 'used_at')
    list_filter = ('used_at',)


@admin.register(MilkVerification)
class MilkVerificationAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'baby',
        'bottle',
        'nurse_one',
        'nurse_two',
        'status',
        'verified',
        'reprint_required',
        'timestamp',
    )
    list_filter = ('status', 'verified', 'reprint_required', 'match_with_mother')
    search_fields = ('baby__mrn', 'baby__name_en', 'bottle__unique_number')
