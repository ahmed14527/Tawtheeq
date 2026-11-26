import io
import shutil
import tempfile
from datetime import date, timedelta

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import CustomUser
from api.models import (
    Baby,
    BabyFacePhoto,
    BabyFootPrint,
    BabyRetinaPrint,
    BottleQRCode,
    EBMBottle,
    EBMUse,
    MilkVerification,
    MotherID,
)

TEST_MEDIA_ROOT = tempfile.mkdtemp(prefix='tawtheeq_test_media_')


def _create_test_png(name: str = 'sample.png') -> SimpleUploadedFile:
    buf = io.BytesIO()
    Image.new('RGB', (40, 40), color=(15, 118, 110)).save(buf, format='PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


@override_settings(
    MEDIA_ROOT=TEST_MEDIA_ROOT,
    REST_FRAMEWORK={
        'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.IsAuthenticated'],
        'DEFAULT_AUTHENTICATION_CLASSES': (
            'rest_framework_simplejwt.authentication.JWTAuthentication',
            'rest_framework.authentication.SessionAuthentication',
        ),
        'DEFAULT_THROTTLE_CLASSES': [],
    },
)
class ClinicalWorkflowAndVerificationTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEST_MEDIA_ROOT, ignore_errors=True)

    def setUp(self):
        self.admin = CustomUser.objects.create_user(
            username='admin_clin',
            email='admin_clin@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.ADMIN,
            is_email_approved=True,
        )
        self.nurse_one = CustomUser.objects.create_user(
            username='nurse_one',
            email='nurse_one@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.NURSE,
            is_email_approved=True,
        )
        self.nurse_two = CustomUser.objects.create_user(
            username='nurse_two',
            email='nurse_two@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.NURSE,
            is_email_approved=True,
        )
        self.nurse_unapproved = CustomUser.objects.create_user(
            username='nurse_pending',
            email='nurse_pending@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.NURSE,
            is_email_approved=False,
        )
        self.parent_one = CustomUser.objects.create_user(
            username='parent_one',
            email='parent_one@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.PARENT,
            is_email_approved=True,
        )
        self.parent_two = CustomUser.objects.create_user(
            username='parent_two',
            email='parent_two@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.PARENT,
            is_email_approved=True,
        )

        today = date.today()
        self.baby_one = Baby.objects.create(
            name_en='Adam Tariq',
            name_ar='آدم طارق',
            mrn='MRN-TEST-001',
            visit_number='V-1001',
            passport_or_id='ID-1001',
            birth_certificate_id='BC-1001',
            date_of_birth=today - timedelta(days=10),
            current_date=today,
            days_of_life=10,
            gestational_age_at_birth=32,
            corrected_gestational_age=33,
            gender='male',
            birth_weight=1600.0,
            parent=self.parent_one,
        )
        self.baby_two = Baby.objects.create(
            name_en='Lina Sami',
            name_ar='لينا سامي',
            mrn='MRN-TEST-002',
            visit_number='V-1002',
            passport_or_id='ID-1002',
            birth_certificate_id='BC-1002',
            date_of_birth=today - timedelta(days=6),
            current_date=today,
            days_of_life=6,
            gestational_age_at_birth=34,
            corrected_gestational_age=35,
            gender='female',
            birth_weight=1950.0,
            parent=self.parent_two,
        )

        self.bottle_one = EBMBottle.objects.create(
            baby=self.baby_one,
            order=1,
            date_expressed=today - timedelta(days=1),
            date_delivered=today,
            bottle_number=1,
            unique_number='UID-BABY1-001',
            volume_ml=50.0,
            variable_volume=True,
        )
        self.bottle_two = EBMBottle.objects.create(
            baby=self.baby_two,
            order=1,
            date_expressed=today - timedelta(days=1),
            date_delivered=today,
            bottle_number=1,
            unique_number='UID-BABY2-001',
            volume_ml=40.0,
            variable_volume=False,
        )

    def test_health_and_readiness_endpoints_are_public(self):
        self.assertEqual(self.client.get('/health/').status_code, status.HTTP_200_OK)
        ready = self.client.get('/ready/')
        self.assertEqual(ready.status_code, status.HTTP_200_OK)
        self.assertEqual(ready.data['database'], 'connected')

    def test_unauthenticated_access_to_clinical_endpoints_is_blocked(self):
        self.assertEqual(self.client.get('/api/v1/babies/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(
            self.client.post('/api/v1/start-verification/', {'baby_id': self.baby_one.id}).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_parent_data_isolation_and_read_only_enforcement(self):
        self.client.force_authenticate(user=self.parent_one)
        res_list = self.client.get('/api/v1/babies/')
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        rows = res_list.data['results'] if isinstance(res_list.data, dict) else res_list.data
        ids = [b['id'] for b in rows]
        self.assertEqual(ids, [self.baby_one.id])

        # Cannot view another parent's baby
        self.assertEqual(
            self.client.get(f'/api/v1/babies/{self.baby_two.id}/').status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Cannot create or delete clinical records
        res_post = self.client.post('/api/v1/babies/', {'name_en': 'Illegal'})
        self.assertEqual(res_post.status_code, status.HTTP_403_FORBIDDEN)

    def test_biometric_uploads_and_auto_qr_generation_work_without_baby_name_crash(self):
        self.client.force_authenticate(user=self.nurse_one)

        res_face = self.client.post(
            '/api/v1/baby-face-photos/',
            {'baby': self.baby_one.id, 'photo': _create_test_png('face.png')},
            format='multipart',
        )
        self.assertEqual(res_face.status_code, status.HTTP_201_CREATED)

        res_foot = self.client.post(
            '/api/v1/baby-foot-prints/',
            {'baby': self.baby_one.id, 'image': _create_test_png('foot.png')},
            format='multipart',
        )
        self.assertEqual(res_foot.status_code, status.HTTP_201_CREATED)

        res_retina = self.client.post(
            '/api/v1/baby-retina-prints/',
            {'baby': self.baby_one.id, 'image': _create_test_png('retina.png')},
            format='multipart',
        )
        self.assertEqual(res_retina.status_code, status.HTTP_201_CREATED)

        res_mid = self.client.post(
            '/api/v1/mother-id/',
            {'baby': self.baby_one.id, 'id_image': _create_test_png('mother_id.png')},
            format='multipart',
        )
        self.assertEqual(res_mid.status_code, status.HTTP_201_CREATED)

        # Creating a bottle auto-generates a real QR code PNG
        res_bottle = self.client.post(
            '/api/v1/ebm-bottles/',
            {
                'baby': self.baby_one.id,
                'order': 2,
                'date_expressed': str(date.today()),
                'date_delivered': str(date.today()),
                'bottle_number': 2,
                'unique_number': 'UID-AUTO-QR-999',
                'volume_ml': 35.0,
                'variable_volume': False,
            },
        )
        self.assertEqual(res_bottle.status_code, status.HTTP_201_CREATED)
        self.assertTrue(BottleQRCode.objects.filter(unique_number='UID-AUTO-QR-999').exists())
        self.assertIsNotNone(res_bottle.data['qr_code_url'])

    def test_ebm_use_validation_discard_calculation_and_baby_stats(self):
        self.client.force_authenticate(user=self.nurse_one)

        # Over-usage exceeds bottle volume -> 400
        res_invalid = self.client.post(
            '/api/v1/ebm-uses/',
            {'ebm_bottle': self.bottle_one.id, 'volume_used_ml': 75.0},
        )
        self.assertEqual(res_invalid.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid partial usage computes discarded volume and updates bottle status
        res_valid = self.client.post(
            '/api/v1/ebm-uses/',
            {'ebm_bottle': self.bottle_one.id, 'volume_used_ml': 35.0},
        )
        self.assertEqual(res_valid.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_valid.data['discarded_volume_ml'], 15.0)

        self.bottle_one.refresh_from_db()
        self.assertEqual(self.bottle_one.status, EBMBottle.BottleStatus.DISCARDED)

        # Stats endpoint works without FieldError on variable_volume
        res_stats = self.client.get(f'/api/v1/babies/{self.baby_one.id}/ebm-use-stats/')
        self.assertEqual(res_stats.status_code, status.HTTP_200_OK)
        self.assertEqual(res_stats.data['total_used_bottles'], 1)
        self.assertEqual(res_stats.data['total_volume_used'], 35.0)
        self.assertEqual(res_stats.data['total_milk_discards'], 1)
        self.assertEqual(res_stats.data['total_discarded_volume'], 15.0)
        self.assertEqual(res_stats.data['total_variable_ebm_bottles'], 1)

    def test_full_two_nurse_verification_safety_rules(self):
        # Enroll biometrics for baby_one
        BabyFacePhoto.objects.create(baby=self.baby_one, photo=_create_test_png('f.png'))
        BabyFootPrint.objects.create(baby=self.baby_one, image=_create_test_png('fp.png'))
        BabyRetinaPrint.objects.create(baby=self.baby_one, image=_create_test_png('r.png'))
        MotherID.objects.create(baby=self.baby_one, id_image=_create_test_png('mid.png'))

        # Unapproved nurse cannot initiate verification
        self.client.force_authenticate(user=self.nurse_unapproved)
        res_unapproved = self.client.post(
            '/api/v1/start-verification/',
            {'baby_id': self.baby_one.id, 'bottle_id': self.bottle_one.id},
        )
        self.assertEqual(res_unapproved.status_code, status.HTTP_403_FORBIDDEN)

        # Approved Nurse 1 initiates verification
        self.client.force_authenticate(user=self.nurse_one)
        res_start = self.client.post(
            '/api/v1/start-verification/',
            {'baby_id': self.baby_one.id, 'bottle_id': self.bottle_one.id},
        )
        self.assertEqual(res_start.status_code, status.HTTP_201_CREATED)
        verification_id = res_start.data['verification_id']
        self.assertTrue(res_start.data['bottle_matches_baby'])

        # Biometric checks persist flags onto MilkVerification
        self.assertEqual(
            self.client.post(
                '/api/v1/verify-face-qr/',
                {
                    'baby_id': self.baby_one.id,
                    'qr_unique_number': self.bottle_one.unique_number,
                    'verification_id': verification_id,
                },
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.post(
                '/api/v1/verify-footprint-qr/',
                {
                    'baby_id': self.baby_one.id,
                    'qr_unique_number': self.bottle_one.unique_number,
                    'verification_id': verification_id,
                },
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.post(
                '/api/v1/verify-mother-id-fingerprint/',
                {
                    'baby_id': self.baby_one.id,
                    'mother_id_provided': True,
                    'verification_id': verification_id,
                },
            ).status_code,
            status.HTTP_200_OK,
        )

        # Same nurse (Nurse 1) CANNOT counter-sign as Nurse 2
        res_same_nurse = self.client.post(f'/api/v1/nurse-two-verify/{verification_id}/')
        self.assertEqual(res_same_nurse.status_code, status.HTTP_400_BAD_REQUEST)

        # Second approved nurse (Nurse 2) completes verification
        self.client.force_authenticate(user=self.nurse_two)
        res_done = self.client.post(f'/api/v1/nurse-two-verify/{verification_id}/')
        self.assertEqual(res_done.status_code, status.HTTP_200_OK)
        self.assertTrue(res_done.data['verified'])

        verification = MilkVerification.objects.get(id=verification_id)
        self.assertEqual(verification.status, MilkVerification.VerificationStatus.VERIFIED)
        self.assertTrue(verification.verify_face_with_qr)
        self.assertTrue(verification.verify_footprint_with_qr)
        self.assertTrue(verification.verify_mother_id_or_fingerprint)
        self.assertEqual(verification.nurse_one, self.nurse_one)
        self.assertEqual(verification.nurse_two, self.nurse_two)

    def test_wrong_baby_bottle_mismatch_and_mother_id_escalation(self):
        self.client.force_authenticate(user=self.nurse_one)
        res_start = self.client.post(
            '/api/v1/start-verification/',
            {'baby_id': self.baby_one.id, 'bottle_id': self.bottle_two.id},
        )
        self.assertEqual(res_start.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res_start.data['bottle_matches_baby'])
        ver_id = res_start.data['verification_id']

        # Nurse 2 is blocked from verifying a bottle that belongs to another baby
        self.client.force_authenticate(user=self.nurse_two)
        res_blocked = self.client.post(f'/api/v1/nurse-two-verify/{ver_id}/')
        self.assertEqual(res_blocked.status_code, status.HTTP_400_BAD_REQUEST)

        # Mother ID does NOT match -> Safety Stop (403, status='failed')
        self.client.force_authenticate(user=self.nurse_one)
        res_fail = self.client.post(
            '/api/v1/verify-with-mother-id/',
            {
                'baby_id': self.baby_one.id,
                'bottle_id': self.bottle_two.id,
                'match_with_mother': False,
            },
        )
        self.assertEqual(res_fail.status_code, status.HTTP_403_FORBIDDEN)
        verification = MilkVerification.objects.get(id=ver_id)
        self.assertEqual(verification.status, MilkVerification.VerificationStatus.FAILED)

    def test_mother_id_match_requires_qr_reprint_before_nurse_two_verify(self):
        self.client.force_authenticate(user=self.nurse_one)
        ver_id = self.client.post(
            '/api/v1/start-verification/',
            {'baby_id': self.baby_one.id, 'bottle_id': self.bottle_one.id},
        ).data['verification_id']

        res_reprint = self.client.post(
            '/api/v1/verify-with-mother-id/',
            {
                'baby_id': self.baby_one.id,
                'bottle_id': self.bottle_one.id,
                'match_with_mother': True,
            },
        )
        self.assertEqual(res_reprint.status_code, status.HTTP_200_OK)
        self.assertTrue(res_reprint.data['reprint_required'])

        # Nurse 2 blocked until bottle QR is reprinted
        self.client.force_authenticate(user=self.nurse_two)
        self.assertEqual(
            self.client.post(f'/api/v1/nurse-two-verify/{ver_id}/').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Reprint QR clears the reprint_required flag
        res_qr = self.client.post(f'/api/v1/ebm-bottles/{self.bottle_one.id}/reprint-qr/')
        self.assertEqual(res_qr.status_code, status.HTTP_200_OK)

        # Now Nurse 2 can finalize verification
        res_ok = self.client.post(f'/api/v1/nurse-two-verify/{ver_id}/')
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(res_ok.data['verified'])
