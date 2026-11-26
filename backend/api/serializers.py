from rest_framework import serializers

from accounts.models import CustomUser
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
from .services import validate_image_file


class BabySerializer(serializers.ModelSerializer):
    parent_username = serializers.CharField(source='parent.username', read_only=True, default=None)
    parent_full_name = serializers.SerializerMethodField()
    has_mother_info = serializers.SerializerMethodField()
    has_mother_id = serializers.SerializerMethodField()
    biometrics_count = serializers.SerializerMethodField()
    bottles_count = serializers.SerializerMethodField()
    pending_verifications_count = serializers.SerializerMethodField()

    class Meta:
        model = Baby
        fields = [
            'id',
            'name_en',
            'name_ar',
            'mrn',
            'visit_number',
            'passport_or_id',
            'birth_certificate_id',
            'date_of_birth',
            'current_date',
            'days_of_life',
            'gestational_age_at_birth',
            'corrected_gestational_age',
            'gender',
            'birth_weight',
            'parent',
            'parent_username',
            'parent_full_name',
            'has_mother_info',
            'has_mother_id',
            'biometrics_count',
            'bottles_count',
            'pending_verifications_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
        extra_kwargs = {
            'days_of_life': {'required': False},
            'current_date': {'required': False},
        }

    def validate_parent(self, value):
        if value is not None and value.role != CustomUser.Role.PARENT:
            raise serializers.ValidationError('Linked parent user must have the Parent role.')
        return value

    def validate(self, attrs):
        dob = attrs.get('date_of_birth', getattr(self.instance, 'date_of_birth', None))
        curr = attrs.get('current_date', getattr(self.instance, 'current_date', None))
        if dob and curr and curr < dob:
            raise serializers.ValidationError(
                {'current_date': 'Current date cannot be earlier than date of birth.'}
            )
        if 'days_of_life' not in attrs and dob and curr:
            attrs['days_of_life'] = (curr - dob).days
        return attrs

    def get_parent_full_name(self, obj) -> str | None:
        if not obj.parent:
            return None
        full = f'{obj.parent.first_name} {obj.parent.last_name}'.strip()
        return full or obj.parent.username

    def get_has_mother_info(self, obj) -> bool:
        return hasattr(obj, 'mother_info')

    def get_has_mother_id(self, obj) -> bool:
        return hasattr(obj, 'mother_id')

    def get_biometrics_count(self, obj) -> dict:
        return {
            'face': obj.face_photos.count(),
            'footprint': obj.foot_prints.count(),
            'retina': obj.retina_prints.count(),
        }

    def get_bottles_count(self, obj) -> int:
        return obj.ebm_bottles.count()

    def get_pending_verifications_count(self, obj) -> int:
        return obj.milk_verifications.filter(
            status=MilkVerification.VerificationStatus.PENDING
        ).count()


class BabyFacePhotoSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)

    class Meta:
        model = BabyFacePhoto
        fields = ['id', 'baby', 'baby_name_en', 'baby_mrn', 'photo', 'captured_at']
        read_only_fields = ['id', 'captured_at']

    def validate_photo(self, value):
        validate_image_file(value)
        return value


class BabyFootPrintSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)

    class Meta:
        model = BabyFootPrint
        fields = ['id', 'baby', 'baby_name_en', 'baby_mrn', 'image', 'captured_at']
        read_only_fields = ['id', 'captured_at']

    def validate_image(self, value):
        validate_image_file(value)
        return value


class BabyRetinaPrintSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)

    class Meta:
        model = BabyRetinaPrint
        fields = ['id', 'baby', 'baby_name_en', 'baby_mrn', 'image', 'captured_at']
        read_only_fields = ['id', 'captured_at']

    def validate_image(self, value):
        validate_image_file(value)
        return value


class MotherInfoSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)

    class Meta:
        model = MotherInfo
        fields = [
            'id',
            'baby',
            'baby_name_en',
            'baby_mrn',
            'name_ar',
            'name_en',
            'age',
            'mother_mrn',
            'gravida',
            'para',
            'abortion',
            'delivery_date',
            'delivery_type',
        ]
        read_only_fields = ['id']


class MotherIDSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)

    class Meta:
        model = MotherID
        fields = ['id', 'baby', 'baby_name_en', 'baby_mrn', 'id_image', 'scanned_at']
        read_only_fields = ['id', 'scanned_at']

    def validate_id_image(self, value):
        validate_image_file(value)
        return value


class BottleQRCodeSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)

    class Meta:
        model = BottleQRCode
        fields = [
            'id',
            'baby',
            'baby_name_en',
            'baby_mrn',
            'bottle_number',
            'unique_number',
            'qr_code_image',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']
        extra_kwargs = {
            'qr_code_image': {'required': False},
        }

    def validate_qr_code_image(self, value):
        validate_image_file(value)
        return value


class EBMBottleSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_name_ar = serializers.CharField(source='baby.name_ar', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)
    qr_code_url = serializers.SerializerMethodField()
    auto_generate_qr = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = EBMBottle
        fields = [
            'id',
            'baby',
            'baby_name_en',
            'baby_name_ar',
            'baby_mrn',
            'order',
            'date_expressed',
            'date_delivered',
            'bottle_number',
            'unique_number',
            'volume_ml',
            'variable_volume',
            'status',
            'expires_at',
            'notes',
            'created_at',
            'qr_code_url',
            'auto_generate_qr',
        ]
        read_only_fields = ['id', 'created_at', 'qr_code_url']

    def validate(self, attrs):
        expressed = attrs.get('date_expressed', getattr(self.instance, 'date_expressed', None))
        delivered = attrs.get('date_delivered', getattr(self.instance, 'date_delivered', None))
        if expressed and delivered and delivered < expressed:
            raise serializers.ValidationError(
                {'date_delivered': 'Delivery date cannot be earlier than expression date.'}
            )
        return attrs

    def get_qr_code_url(self, obj) -> str | None:
        qr = BottleQRCode.objects.filter(unique_number=obj.unique_number).first()
        if not qr or not qr.qr_code_image:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(qr.qr_code_image.url) if request else qr.qr_code_image.url

    def create(self, validated_data):
        auto_generate_qr = validated_data.pop('auto_generate_qr', True)
        bottle = super().create(validated_data)
        if auto_generate_qr and not BottleQRCode.objects.filter(unique_number=bottle.unique_number).exists():
            BottleQRCode.objects.create(
                baby=bottle.baby,
                bottle_number=bottle.bottle_number,
                unique_number=bottle.unique_number,
            )
        return bottle


class EBMUseCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = EBMUse
        fields = ['ebm_bottle', 'volume_used_ml', 'notes']


class EBMUseSerializer(serializers.ModelSerializer):
    bottle_unique_number = serializers.CharField(source='ebm_bottle.unique_number', read_only=True)
    bottle_volume_ml = serializers.FloatField(source='ebm_bottle.volume_ml', read_only=True)
    baby_id = serializers.IntegerField(source='ebm_bottle.baby_id', read_only=True)
    baby_name_en = serializers.CharField(source='ebm_bottle.baby.name_en', read_only=True)
    baby_mrn = serializers.CharField(source='ebm_bottle.baby.mrn', read_only=True)
    recorded_by_username = serializers.CharField(
        source='recorded_by.username', read_only=True, default=None
    )

    class Meta:
        model = EBMUse
        fields = [
            'id',
            'ebm_bottle',
            'bottle_unique_number',
            'bottle_volume_ml',
            'baby_id',
            'baby_name_en',
            'baby_mrn',
            'volume_used_ml',
            'discarded_volume_ml',
            'total_used_bottles',
            'total_volume_used',
            'total_milk_discards',
            'total_variable_ebm_bottles',
            'recorded_by',
            'recorded_by_username',
            'used_at',
            'notes',
        ]
        read_only_fields = [
            'id',
            'discarded_volume_ml',
            'total_used_bottles',
            'total_volume_used',
            'total_milk_discards',
            'total_variable_ebm_bottles',
            'recorded_by',
            'used_at',
        ]

    def validate(self, attrs):
        bottle = attrs.get('ebm_bottle', getattr(self.instance, 'ebm_bottle', None))
        volume_used = attrs.get('volume_used_ml', getattr(self.instance, 'volume_used_ml', None))
        if volume_used is not None and volume_used < 0:
            raise serializers.ValidationError({'volume_used_ml': 'Volume used cannot be negative.'})
        if bottle and volume_used is not None and volume_used > bottle.volume_ml:
            raise serializers.ValidationError(
                {
                    'volume_used_ml': (
                        f'Volume used ({volume_used} mL) cannot exceed bottle volume ({bottle.volume_ml} mL).'
                    )
                }
            )
        return attrs


class EBMUseStatsSerializer(serializers.Serializer):
    total_used_bottles = serializers.IntegerField()
    total_volume_used = serializers.FloatField()
    total_milk_discards = serializers.IntegerField()
    total_discarded_volume = serializers.FloatField(default=0.0)
    total_variable_ebm_bottles = serializers.IntegerField()
    total_bottles = serializers.IntegerField(default=0)
    available_bottles = serializers.IntegerField(default=0)


class MilkVerificationSerializer(serializers.ModelSerializer):
    baby_name_en = serializers.CharField(source='baby.name_en', read_only=True)
    baby_name_ar = serializers.CharField(source='baby.name_ar', read_only=True)
    baby_mrn = serializers.CharField(source='baby.mrn', read_only=True)
    bottle_unique_number = serializers.CharField(source='bottle.unique_number', read_only=True)
    bottle_number = serializers.IntegerField(source='bottle.bottle_number', read_only=True)
    bottle_volume_ml = serializers.FloatField(source='bottle.volume_ml', read_only=True)
    bottle_belongs_to_baby = serializers.SerializerMethodField()
    nurse_one_username = serializers.CharField(
        source='nurse_one.username', read_only=True, default=None
    )
    nurse_one_name = serializers.SerializerMethodField()
    nurse_two_username = serializers.CharField(
        source='nurse_two.username', read_only=True, default=None
    )
    nurse_two_name = serializers.SerializerMethodField()

    class Meta:
        model = MilkVerification
        fields = [
            'id',
            'baby',
            'baby_name_en',
            'baby_name_ar',
            'baby_mrn',
            'bottle',
            'bottle_unique_number',
            'bottle_number',
            'bottle_volume_ml',
            'bottle_belongs_to_baby',
            'nurse_one',
            'nurse_one_username',
            'nurse_one_name',
            'nurse_two',
            'nurse_two_username',
            'nurse_two_name',
            'verified',
            'status',
            'verify_face_with_qr',
            'verify_footprint_with_qr',
            'verify_retina_with_qr',
            'verify_mother_id_or_fingerprint',
            'match_with_mother',
            'reprint_required',
            'failure_reason',
            'notes',
            'timestamp',
            'verified_at',
        ]
        read_only_fields = ['verified', 'status', 'timestamp', 'verified_at']

    def get_bottle_belongs_to_baby(self, obj) -> bool:
        return obj.bottle.baby_id == obj.baby_id

    def get_nurse_one_name(self, obj) -> str | None:
        if not obj.nurse_one:
            return None
        full = f'{obj.nurse_one.first_name} {obj.nurse_one.last_name}'.strip()
        return full or obj.nurse_one.username

    def get_nurse_two_name(self, obj) -> str | None:
        if not obj.nurse_two:
            return None
        full = f'{obj.nurse_two.first_name} {obj.nurse_two.last_name}'.strip()
        return full or obj.nurse_two.username
