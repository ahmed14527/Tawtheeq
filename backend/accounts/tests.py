from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import CustomUser, LoginHistory


@override_settings(
    REST_FRAMEWORK={
        'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.IsAuthenticated'],
        'DEFAULT_AUTHENTICATION_CLASSES': (
            'rest_framework_simplejwt.authentication.JWTAuthentication',
            'rest_framework.authentication.SessionAuthentication',
        ),
        'DEFAULT_THROTTLE_CLASSES': [],
    }
)
class AccountsAuthAndRBACTests(APITestCase):
    def setUp(self):
        self.admin = CustomUser.objects.create_user(
            username='admin1',
            email='admin1@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.ADMIN,
            is_email_approved=True,
        )
        self.nurse = CustomUser.objects.create_user(
            username='nurse1',
            email='nurse1@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.NURSE,
            is_email_approved=False,
        )
        self.parent = CustomUser.objects.create_user(
            username='parent1',
            email='parent1@test.local',
            password='StrongPassword!123',
            role=CustomUser.Role.PARENT,
            is_email_approved=True,
        )

    def test_public_registration_allows_nurse_and_parent_but_blocks_admin(self):
        # Attempting to self-register as Admin must fail
        res_admin = self.client.post(
            '/api/v1/register/',
            {
                'username': 'hacker_admin',
                'email': 'hacker@test.local',
                'password': 'StrongPassword!123',
                'password2': 'StrongPassword!123',
                'role': 'Admin',
            },
        )
        self.assertEqual(res_admin.status_code, status.HTTP_400_BAD_REQUEST)

        # Registering as Nurse succeeds with is_email_approved=False
        res_nurse = self.client.post(
            '/api/v1/register/',
            {
                'username': 'new_nurse',
                'email': 'new_nurse@test.local',
                'password': 'StrongPassword!123',
                'password2': 'StrongPassword!123',
                'first_name': 'Amina',
                'last_name': 'Ali',
                'role': 'Nurse',
            },
        )
        self.assertEqual(res_nurse.status_code, status.HTTP_201_CREATED)
        created_nurse = CustomUser.objects.get(username='new_nurse')
        self.assertFalse(created_nurse.is_email_approved)

    def test_jwt_login_records_login_history_and_returns_user_payload(self):
        res = self.client.post(
            '/api/v1/login/',
            {'username': 'nurse1', 'password': 'StrongPassword!123'},
            HTTP_USER_AGENT='TawtheeqTestBrowser/1.0',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)
        self.assertEqual(res.data['user']['role'], 'Nurse')
        self.assertFalse(res.data['user']['is_email_approved'])
        self.assertEqual(LoginHistory.objects.filter(user=self.nurse).count(), 1)

        # Authenticated user can read own login history
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        history_res = self.client.get('/api/v1/login-history/')
        self.assertEqual(history_res.status_code, status.HTTP_200_OK)
        rows = history_res.data['results'] if isinstance(history_res.data, dict) else history_res.data
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['user_agent'], 'TawtheeqTestBrowser/1.0')

    def test_profile_update_prevents_role_escalation(self):
        self.client.force_authenticate(user=self.parent)
        res = self.client.patch(
            '/api/v1/profile/',
            {'first_name': 'UpdatedParent', 'role': 'Admin', 'is_email_approved': True},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.parent.refresh_from_db()
        self.assertEqual(self.parent.first_name, 'UpdatedParent')
        self.assertEqual(self.parent.role, CustomUser.Role.PARENT)

    def test_admin_can_approve_and_reject_nurse_while_non_admin_forbidden(self):
        # Parent cannot approve nurses
        self.client.force_authenticate(user=self.parent)
        res_forbidden = self.client.post(
            f'/api/v1/approve-reject-nurse-email/{self.nurse.id}/',
            {'action': 'approve'},
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Admin approves nurse
        self.client.force_authenticate(user=self.admin)
        res_approve = self.client.post(
            f'/api/v1/approve-reject-nurse-email/{self.nurse.id}/',
            {'action': 'approve'},
        )
        self.assertEqual(res_approve.status_code, status.HTTP_200_OK)
        self.nurse.refresh_from_db()
        self.assertTrue(self.nurse.is_email_approved)

        # Admin rejects nurse
        res_reject = self.client.post(
            f'/api/v1/approve-reject-nurse-email/{self.nurse.id}/',
            {'action': 'reject'},
        )
        self.assertEqual(res_reject.status_code, status.HTTP_200_OK)
        self.nurse.refresh_from_db()
        self.assertFalse(self.nurse.is_email_approved)

    def test_users_viewset_is_admin_only(self):
        self.client.force_authenticate(user=self.nurse)
        self.assertEqual(self.client.get('/api/v1/users/').status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        res = self.client.get('/api/v1/users/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_user_profile_detail_allows_admin_and_nurse_but_blocks_parent(self):
        self.client.force_authenticate(user=self.parent)
        self.assertEqual(
            self.client.get(f'/api/v1/profiles/{self.nurse.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.nurse)
        self.assertEqual(
            self.client.get(f'/api/v1/profiles/{self.nurse.id}/').status_code,
            status.HTTP_200_OK,
        )

        self.client.force_authenticate(user=self.admin)
        self.assertEqual(
            self.client.get(f'/api/v1/profiles/{self.nurse.id}/').status_code,
            status.HTTP_200_OK,
        )
