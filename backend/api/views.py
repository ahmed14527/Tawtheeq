import logging

from django.db import connection, transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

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
from .permissions import (
    IsAdminOrNurse,
    IsApprovedNurse,
    IsClinicalStaffOrParentReadOnly,
)
from .serializers import (
    BabyFacePhotoSerializer,
    BabyFootPrintSerializer,
    BabyRetinaPrintSerializer,
    BabySerializer,
    BottleQRCodeSerializer,
    EBMBottleSerializer,
    EBMUseSerializer,
    EBMUseStatsSerializer,
    MilkVerificationSerializer,
    MotherIDSerializer,
    MotherInfoSerializer,
)
from .services import generate_bottle_qr_image

logger = logging.getLogger('api')


def _is_parent(user) -> bool:
    return bool(user and user.is_authenticated and user.role == CustomUser.Role.PARENT and not user.is_superuser)


class HealthCheckView(APIView):
    """Lightweight liveness probe (exempt from auth and throttling)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    def get(self, request):
        return Response({'status': 'ok', 'service': 'tawtheeq-api'}, status=status.HTTP_200_OK)


class ReadinessCheckView(APIView):
    """Readiness probe verifying active database connectivity."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
                cursor.fetchone()
            return Response(
                {'status': 'ready', 'database': 'connected'},
                status=status.HTTP_200_OK,
            )
        except Exception:
            logger.exception('Readiness probe failed database check')
            return Response(
                {'status': 'unavailable', 'database': 'disconnected'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )


class BabyViewSet(viewsets.ModelViewSet):
    queryset = Baby.objects.select_related('parent').all()
    serializer_class = BabySerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['gender', 'parent']
    search_fields = ['id', 'mrn', 'name_en', 'name_ar', 'visit_number', 'birth_certificate_id']
    ordering_fields = ['id', 'name_en', 'mrn', 'date_of_birth', 'birth_weight', 'created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(parent=self.request.user)
        return qs


class BabyFacePhotoViewSet(viewsets.ModelViewSet):
    queryset = BabyFacePhoto.objects.select_related('baby').all()
    serializer_class = BabyFacePhotoSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['baby']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs


class BabyFootPrintViewSet(viewsets.ModelViewSet):
    queryset = BabyFootPrint.objects.select_related('baby').all()
    serializer_class = BabyFootPrintSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['baby']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs


class BabyRetinaPrintViewSet(viewsets.ModelViewSet):
    queryset = BabyRetinaPrint.objects.select_related('baby').all()
    serializer_class = BabyRetinaPrintSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['baby']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs


class MotherInfoViewSet(viewsets.ModelViewSet):
    queryset = MotherInfo.objects.select_related('baby').all()
    serializer_class = MotherInfoSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter]
    filterset_fields = ['baby', 'delivery_type']
    search_fields = ['name_en', 'name_ar', 'mother_mrn', 'baby__mrn']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs


class MotherIDViewSet(viewsets.ModelViewSet):
    queryset = MotherID.objects.select_related('baby').all()
    serializer_class = MotherIDSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['baby']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs


class BottleQRCodeViewSet(viewsets.ModelViewSet):
    queryset = BottleQRCode.objects.select_related('baby').all()
    serializer_class = BottleQRCodeSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter]
    filterset_fields = ['baby', 'bottle_number']
    search_fields = ['unique_number', 'baby__mrn', 'baby__name_en']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs


class EBMBottleViewSet(viewsets.ModelViewSet):
    queryset = EBMBottle.objects.select_related('baby').all()
    serializer_class = EBMBottleSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['baby', 'status', 'variable_volume']
    search_fields = ['unique_number', 'bottle_number', 'baby__mrn', 'baby__name_en', 'baby__name_ar']
    ordering_fields = ['id', 'date_expressed', 'date_delivered', 'volume_ml', 'bottle_number', 'created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs

    @action(
        detail=True,
        methods=['post'],
        url_path='reprint-qr',
        permission_classes=[IsAuthenticated, IsAdminOrNurse],
    )
    def reprint_qr(self, request, pk=None):
        """Generate or regenerate a bottle QR code image and clear pending reprint flags."""
        bottle = self.get_object()
        qr_obj, _ = BottleQRCode.objects.get_or_create(
            unique_number=bottle.unique_number,
            defaults={
                'baby': bottle.baby,
                'bottle_number': bottle.bottle_number,
            },
        )
        qr_file = generate_bottle_qr_image(
            unique_number=bottle.unique_number,
            baby_mrn=bottle.baby.mrn,
            bottle_number=bottle.bottle_number,
        )
        qr_obj.qr_code_image.save(qr_file.name, qr_file, save=True)

        # Clear reprint_required on pending verifications for this bottle
        MilkVerification.objects.filter(
            bottle=bottle,
            status=MilkVerification.VerificationStatus.PENDING,
            reprint_required=True,
        ).update(reprint_required=False)

        serializer = BottleQRCodeSerializer(qr_obj, context={'request': request})
        return Response(
            {
                'message': 'Bottle QR code generated and ready for printing.',
                'qr_code': serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class EBMUseViewSet(viewsets.ModelViewSet):
    queryset = EBMUse.objects.select_related('ebm_bottle', 'ebm_bottle__baby', 'recorded_by').all()
    serializer_class = EBMUseSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['ebm_bottle', 'ebm_bottle__baby']
    search_fields = ['id', 'ebm_bottle__unique_number', 'ebm_bottle__baby__mrn', 'ebm_bottle__baby__name_en']
    ordering_fields = ['id', 'used_at', 'volume_used_ml', 'discarded_volume_ml']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(ebm_bottle__baby__parent=self.request.user)
        return qs

    @transaction.atomic
    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)


class MilkVerificationViewSet(viewsets.ReadOnlyModelViewSet):
    """Audit and live queue view for all MilkVerification records."""

    queryset = MilkVerification.objects.select_related(
        'baby', 'bottle', 'nurse_one', 'nurse_two'
    ).all()
    serializer_class = MilkVerificationSerializer
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['status', 'verified', 'baby', 'bottle', 'reprint_required']
    search_fields = ['baby__mrn', 'baby__name_en', 'baby__name_ar', 'bottle__unique_number']
    ordering_fields = ['id', 'timestamp', 'verified_at', 'status']

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_parent(self.request.user):
            return qs.filter(baby__parent=self.request.user)
        return qs


class BabyEBMUseStatsAPIView(APIView):
    permission_classes = [IsAuthenticated, IsClinicalStaffOrParentReadOnly]

    def get(self, request, baby_id, *args, **kwargs):
        baby_qs = Baby.objects.all()
        if _is_parent(request.user):
            baby_qs = baby_qs.filter(parent=request.user)
        baby = get_object_or_404(baby_qs, id=baby_id)

        bottles = EBMBottle.objects.filter(baby=baby)
        uses = EBMUse.objects.filter(ebm_bottle__in=bottles)

        aggregates = uses.aggregate(
            total_volume_used=Sum('volume_used_ml'),
            total_discarded_volume=Sum('discarded_volume_ml'),
        )
        stats = {
            'total_used_bottles': uses.count(),
            'total_volume_used': round(aggregates['total_volume_used'] or 0.0, 2),
            'total_milk_discards': uses.filter(discarded_volume_ml__gt=0).count(),
            'total_discarded_volume': round(aggregates['total_discarded_volume'] or 0.0, 2),
            'total_variable_ebm_bottles': bottles.filter(variable_volume=True).count(),
            'total_bottles': bottles.count(),
            'available_bottles': bottles.filter(
                status__in=[EBMBottle.BottleStatus.STORED, EBMBottle.BottleStatus.IN_USE]
            ).count(),
        }
        serializer = EBMUseStatsSerializer(stats)
        return Response(serializer.data)


class DashboardSummaryView(APIView):
    """Role-scoped clinical summary metrics for the NICU dashboard."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if _is_parent(user):
            babies = Baby.objects.filter(parent=user)
            bottles = EBMBottle.objects.filter(baby__in=babies)
            uses = EBMUse.objects.filter(ebm_bottle__in=bottles)
            verifications = MilkVerification.objects.select_related(
                'baby', 'bottle', 'nurse_one', 'nurse_two'
            ).filter(baby__in=babies)
        else:
            babies = Baby.objects.all()
            bottles = EBMBottle.objects.all()
            uses = EBMUse.objects.all()
            verifications = MilkVerification.objects.select_related(
                'baby', 'bottle', 'nurse_one', 'nurse_two'
            ).all()

        use_aggs = uses.aggregate(
            used_ml=Sum('volume_used_ml'),
            discarded_ml=Sum('discarded_volume_ml'),
        )
        pending_nurses = 0
        if user.role == CustomUser.Role.ADMIN or user.is_superuser:
            pending_nurses = CustomUser.objects.filter(
                role=CustomUser.Role.NURSE,
                is_email_approved=False,
            ).count()

        recent_verifications = MilkVerificationSerializer(
            verifications[:8],
            many=True,
            context={'request': request},
        ).data

        return Response(
            {
                'babies_count': babies.count(),
                'bottles_total': bottles.count(),
                'bottles_stored': bottles.filter(status=EBMBottle.BottleStatus.STORED).count(),
                'verifications_pending': verifications.filter(
                    status=MilkVerification.VerificationStatus.PENDING
                ).count(),
                'verifications_verified': verifications.filter(
                    status=MilkVerification.VerificationStatus.VERIFIED
                ).count(),
                'verifications_failed': verifications.filter(
                    status=MilkVerification.VerificationStatus.FAILED
                ).count(),
                'total_volume_used_ml': round(use_aggs['used_ml'] or 0.0, 2),
                'total_discarded_ml': round(use_aggs['discarded_ml'] or 0.0, 2),
                'pending_nurse_approvals': pending_nurses,
                'recent_verifications': recent_verifications,
            }
        )


def _get_latest_pending_verification(baby, verification_id=None, bottle=None):
    qs = MilkVerification.objects.filter(
        baby=baby,
        status=MilkVerification.VerificationStatus.PENDING,
    )
    if verification_id:
        return qs.filter(id=verification_id).first()
    if bottle:
        return qs.filter(bottle=bottle).order_by('-timestamp', '-id').first()
    return qs.order_by('-timestamp', '-id').first()


# ==============================================================================
# Two-Nurse Milk Verification Protocol Views
# ==============================================================================


class StartMilkVerificationView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedNurse]

    @transaction.atomic
    def post(self, request):
        baby_id = request.data.get('baby_id')
        bottle_id = request.data.get('bottle_id')
        qr_unique_number = (request.data.get('qr_unique_number') or '').strip()
        notes = (request.data.get('notes') or '').strip()

        if not baby_id:
            return Response({'detail': 'baby_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        baby = get_object_or_404(Baby, id=baby_id)

        if bottle_id:
            bottle = get_object_or_404(EBMBottle, id=bottle_id)
        elif qr_unique_number:
            bottle = get_object_or_404(EBMBottle, unique_number=qr_unique_number)
        else:
            return Response(
                {'detail': 'Provide either bottle_id or qr_unique_number.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        bottle_matches_baby = bottle.baby_id == baby.id
        if not bottle_matches_baby:
            mismatch_note = (
                f'WARNING: Bottle {bottle.unique_number} is registered to '
                f'{bottle.baby.name_en} ({bottle.baby.mrn}), not {baby.name_en} ({baby.mrn}).'
            )
            notes = f'{mismatch_note} {notes}'.strip()

        verification = MilkVerification.objects.create(
            baby=baby,
            bottle=bottle,
            nurse_one=request.user,
            notes=notes,
        )

        logger.info(
            'Verification #%s started by nurse=%s for baby=%s bottle=%s match=%s',
            verification.id,
            request.user.username,
            baby.mrn,
            bottle.unique_number,
            bottle_matches_baby,
        )

        serializer = MilkVerificationSerializer(verification, context={'request': request})
        message = (
            'Step 1 complete. Awaiting Nurse 2 verification.'
            if bottle_matches_baby
            else 'Bottle MRN mismatch detected. Verify with Mother ID before proceeding or abort.'
        )
        return Response(
            {
                'message': message,
                'verification_id': verification.id,
                'bottle_matches_baby': bottle_matches_baby,
                'verification': serializer.data,
            },
            status=status.HTTP_201_CREATED,
        )


def _parse_bool(value) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        return value.strip().lower() in ('1', 'true', 'yes', 'on')
    return False


class VerifyWithMotherIDView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedNurse]

    @transaction.atomic
    def post(self, request):
        bottle_id = request.data.get('bottle_id')
        baby_id = request.data.get('baby_id')
        verification_id = request.data.get('verification_id')
        match_with_mother = _parse_bool(request.data.get('match_with_mother'))

        if verification_id:
            verification = get_object_or_404(MilkVerification, id=verification_id)
        else:
            bottle = get_object_or_404(EBMBottle, id=bottle_id)
            baby = get_object_or_404(Baby, id=baby_id)
            verification = MilkVerification.objects.filter(bottle=bottle, baby=baby).order_by('-id').first()
            if not verification:
                return Response(
                    {'message': 'No previous verification found.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if match_with_mother:
            verification.match_with_mother = True
            verification.verify_mother_id_or_fingerprint = True
            verification.status = MilkVerification.VerificationStatus.PENDING
            verification.reprint_required = True
            verification.failure_reason = ''
            verification.save()
            return Response(
                {
                    'message': 'Matched with mother. Please reprint bottle QR and retry verification.',
                    'reprint_required': True,
                    'verification': MilkVerificationSerializer(
                        verification, context={'request': request}
                    ).data,
                },
                status=status.HTTP_200_OK,
            )

        verification.match_with_mother = False
        verification.verified = False
        verification.reprint_required = False
        verification.status = MilkVerification.VerificationStatus.FAILED
        verification.failure_reason = 'This milk does not belong to this baby. Do not give the milk.'
        verification.save()

        logger.warning(
            'SAFETY STOP: MilkVerification #%s FAILED mother ID match (baby=%s bottle=%s nurse=%s)',
            verification.id,
            verification.baby.mrn,
            verification.bottle.unique_number,
            request.user.username,
        )
        return Response(
            {
                'message': 'This milk does not belong to this baby. Do not give the milk.',
                'reprint_required': False,
                'verification': MilkVerificationSerializer(
                    verification, context={'request': request}
                ).data,
            },
            status=status.HTTP_403_FORBIDDEN,
        )


class NurseTwoVerifyView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedNurse]

    @transaction.atomic
    def post(self, request, verification_id):
        verification = get_object_or_404(
            MilkVerification.objects.select_for_update(of=('self',)).select_related(
                'baby', 'bottle', 'nurse_one'
            ),
            id=verification_id,
        )

        if verification.nurse_two_id:
            return Response(
                {'message': 'Verification already completed by second nurse.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if verification.status != MilkVerification.VerificationStatus.PENDING:
            return Response(
                {'message': 'This verification is not in pending state.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if verification.nurse_one_id == request.user.id:
            return Response(
                {
                    'message': (
                        'Dual-nurse safety rule violation: Nurse 2 must be a different '
                        'approved nurse than Nurse 1.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if verification.bottle.baby_id != verification.baby_id:
            return Response(
                {
                    'message': (
                        'Safety block: This bottle does not belong to the selected baby '
                        'and cannot be verified for feeding.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if verification.reprint_required:
            return Response(
                {
                    'message': (
                        'Bottle QR label must be reprinted before Nurse 2 can complete verification.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        verification.nurse_two = request.user
        verification.verified = True
        verification.status = MilkVerification.VerificationStatus.VERIFIED
        verification.verified_at = timezone.now()
        verification.save()

        logger.info(
            'MilkVerification #%s VERIFIED by nurse_two=%s (nurse_one=%s, baby=%s, bottle=%s)',
            verification.id,
            request.user.username,
            verification.nurse_one.username if verification.nurse_one else None,
            verification.baby.mrn,
            verification.bottle.unique_number,
        )

        return Response(
            {
                'message': 'Milk verified successfully. It is safe to feed the baby.',
                'verified': True,
                'verification': MilkVerificationSerializer(
                    verification, context={'request': request}
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class VerifyFootprintWithQRCodeView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedNurse]

    def post(self, request):
        baby_id = request.data.get('baby_id')
        qr_unique_number = request.data.get('qr_unique_number')
        verification_id = request.data.get('verification_id')

        baby = get_object_or_404(Baby, id=baby_id)
        footprint = BabyFootPrint.objects.filter(baby=baby).last()
        bottle = EBMBottle.objects.filter(unique_number=qr_unique_number, baby=baby).last()

        if footprint and bottle:
            verification = _get_latest_pending_verification(baby, verification_id, bottle)
            if verification:
                verification.verify_footprint_with_qr = True
                verification.save(update_fields=['verify_footprint_with_qr'])
            return Response(
                {
                    'message': 'Baby footprint and QR code match found.',
                    'matched': True,
                    'verification_id': verification.id if verification else None,
                }
            )
        return Response(
            {'message': 'Footprint or QR code does not match.', 'matched': False},
            status=status.HTTP_400_BAD_REQUEST,
        )


class VerifyFaceWithQRCodeView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedNurse]

    def post(self, request):
        baby_id = request.data.get('baby_id')
        qr_unique_number = request.data.get('qr_unique_number')
        verification_id = request.data.get('verification_id')

        baby = get_object_or_404(Baby, id=baby_id)
        face_photo = BabyFacePhoto.objects.filter(baby=baby).last()
        bottle = EBMBottle.objects.filter(unique_number=qr_unique_number, baby=baby).last()

        if face_photo and bottle:
            verification = _get_latest_pending_verification(baby, verification_id, bottle)
            if verification:
                verification.verify_face_with_qr = True
                verification.save(update_fields=['verify_face_with_qr'])
            return Response(
                {
                    'message': 'Baby face photo and QR code match found.',
                    'matched': True,
                    'verification_id': verification.id if verification else None,
                }
            )
        return Response(
            {'message': 'Face photo or QR code does not match.', 'matched': False},
            status=status.HTTP_400_BAD_REQUEST,
        )


class VerifyRetinaWithQRCodeView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedNurse]

    def post(self, request):
        baby_id = request.data.get('baby_id')
        qr_unique_number = request.data.get('qr_unique_number')
        verification_id = request.data.get('verification_id')

        baby = get_object_or_404(Baby, id=baby_id)
        retina_print = BabyRetinaPrint.objects.filter(baby=baby).last()
        bottle = EBMBottle.objects.filter(unique_number=qr_unique_number, baby=baby).last()

        if retina_print and bottle:
            verification = _get_latest_pending_verification(baby, verification_id, bottle)
            if verification:
                verification.verify_retina_with_qr = True
                verification.save(update_fields=['verify_retina_with_qr'])
            return Response(
                {
                    'message': 'Baby retina print and QR code match found.',
                    'matched': True,
                    'verification_id': verification.id if verification else None,
                }
            )
        return Response(
            {'message': 'Retina print or QR code does not match.', 'matched': False},
            status=status.HTTP_400_BAD_REQUEST,
        )


class VerifyMotherFingerprintOrIDView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedNurse]

    def post(self, request):
        baby_id = request.data.get('baby_id')
        mother_id_provided = _parse_bool(request.data.get('mother_id_provided', False))
        mother_fingerprint_provided = _parse_bool(request.data.get('mother_fingerprint_provided', False))
        verification_id = request.data.get('verification_id')

        baby = get_object_or_404(Baby, id=baby_id)
        mother_id = MotherID.objects.filter(baby=baby).last()

        if mother_id_provided or mother_fingerprint_provided:
            if mother_id:
                verification = _get_latest_pending_verification(baby, verification_id)
                if verification:
                    verification.verify_mother_id_or_fingerprint = True
                    verification.save(update_fields=['verify_mother_id_or_fingerprint'])
                return Response(
                    {
                        'message': 'Mother identity or fingerprint verified.',
                        'matched': True,
                        'verification_id': verification.id if verification else None,
                    }
                )
            return Response(
                {'message': 'No mother ID found for verification.', 'matched': False},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            {'message': 'No verification data provided.', 'matched': False},
            status=status.HTTP_400_BAD_REQUEST,
        )
