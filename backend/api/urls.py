from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BabyEBMUseStatsAPIView,
    BabyFacePhotoViewSet,
    BabyFootPrintViewSet,
    BabyRetinaPrintViewSet,
    BabyViewSet,
    BottleQRCodeViewSet,
    DashboardSummaryView,
    EBMBottleViewSet,
    EBMUseViewSet,
    MilkVerificationViewSet,
    MotherIDViewSet,
    MotherInfoViewSet,
    NurseTwoVerifyView,
    StartMilkVerificationView,
    VerifyFaceWithQRCodeView,
    VerifyFootprintWithQRCodeView,
    VerifyMotherFingerprintOrIDView,
    VerifyRetinaWithQRCodeView,
    VerifyWithMotherIDView,
)

router = DefaultRouter()
router.register(r'babies', BabyViewSet, basename='baby')
router.register(r'baby-face-photos', BabyFacePhotoViewSet, basename='baby-face-photo')
router.register(r'baby-foot-prints', BabyFootPrintViewSet, basename='baby-foot-print')
router.register(r'baby-retina-prints', BabyRetinaPrintViewSet, basename='baby-retina-print')
router.register(r'mother-info', MotherInfoViewSet, basename='mother-info')
router.register(r'mother-id', MotherIDViewSet, basename='mother-id')
router.register(r'bottle-qr-codes', BottleQRCodeViewSet, basename='bottle-qr-code')
router.register(r'ebm-bottles', EBMBottleViewSet, basename='ebm-bottle')
router.register(r'ebm-uses', EBMUseViewSet, basename='ebm-use')
router.register(r'milk-verifications', MilkVerificationViewSet, basename='milk-verification')

urlpatterns = [
    path('', include(router.urls)),
    path('dashboard/summary/', DashboardSummaryView.as_view(), name='dashboard-summary'),
    path(
        'babies/<int:baby_id>/ebm-use-stats/',
        BabyEBMUseStatsAPIView.as_view(),
        name='baby-ebm-use-stats',
    ),
    path('start-verification/', StartMilkVerificationView.as_view(), name='start_milk_verification'),
    path('verify-with-mother-id/', VerifyWithMotherIDView.as_view(), name='verify_with_mother_id'),
    path(
        'nurse-two-verify/<int:verification_id>/',
        NurseTwoVerifyView.as_view(),
        name='nurse_two_verify',
    ),
    path('verify-footprint-qr/', VerifyFootprintWithQRCodeView.as_view(), name='verify_footprint_qr'),
    path('verify-face-qr/', VerifyFaceWithQRCodeView.as_view(), name='verify_face_qr'),
    path('verify-retina-qr/', VerifyRetinaWithQRCodeView.as_view(), name='verify_retina_qr'),
    path(
        'verify-mother-id-fingerprint/',
        VerifyMotherFingerprintOrIDView.as_view(),
        name='verify_mother_id_fingerprint',
    ),
]
