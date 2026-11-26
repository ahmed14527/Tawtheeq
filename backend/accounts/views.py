import logging

from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, permissions, status, viewsets
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from api.permissions import IsAdminOrNurse, IsAdminUser
from .models import CustomUser, LoginHistory
from .serializers import (
    ApproveRejectNurseSerializer,
    CustomTokenObtainPairSerializer,
    LoginHistorySerializer,
    LogoutSerializer,
    RegisterSerializer,
    UserProfileSerializer,
    UserSerializer,
)

logger = logging.getLogger('accounts')


def get_client_ip(request) -> str:
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR') or '127.0.0.1'


class UserViewSet(viewsets.ModelViewSet):
    """Administrator user management endpoint (CRUD, filter by role/approval)."""

    queryset = CustomUser.objects.all().order_by('-date_joined', '-id')
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['role', 'is_email_approved', 'is_active']
    search_fields = ['username', 'first_name', 'last_name', 'email', 'phone']
    ordering_fields = ['id', 'username', 'date_joined', 'role', 'is_email_approved']


class RegisterView(generics.CreateAPIView):
    queryset = CustomUser.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    throttle_scope = 'auth'


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    throttle_scope = 'auth'

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except Exception:
            logger.warning(
                'Failed login attempt for username=%s from ip=%s',
                request.data.get('username', '<missing>'),
                get_client_ip(request),
            )
            raise

        user = serializer.user
        LoginHistory.objects.create(
            user=user,
            ip_address=get_client_ip(request),
            user_agent=(request.META.get('HTTP_USER_AGENT', '') or '')[:500],
        )
        logger.info('User logged in via JWT: username=%s role=%s', user.username, user.role)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class ThrottledTokenRefreshView(TokenRefreshView):
    throttle_scope = 'auth'


class LogoutView(APIView):
    """Blacklist the supplied JWT refresh token on logout."""

    permission_classes = [IsAuthenticated]
    serializer_class = LogoutSerializer

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        refresh_token = serializer.validated_data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                return Response(
                    {'detail': 'Invalid or already revoked refresh token.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


class LoginHistoryListView(generics.ListAPIView):
    serializer_class = LoginHistorySerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['user']
    ordering_fields = ['login_time']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return LoginHistory.objects.none()
        user = self.request.user
        if (user.role == CustomUser.Role.ADMIN or user.is_superuser) and (
            self.request.query_params.get('all') == 'true'
            or self.request.query_params.get('user')
        ):
            return LoginHistory.objects.select_related('user').all()
        return LoginHistory.objects.select_related('user').filter(user=user)


class UserProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class AllUserProfilesView(generics.ListAPIView):
    queryset = CustomUser.objects.all().order_by('-date_joined', '-id')
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['role', 'is_email_approved', 'is_active']
    search_fields = ['username', 'first_name', 'last_name', 'email']


class UserProfileDetailView(generics.RetrieveAPIView):
    queryset = CustomUser.objects.all()
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated, IsAdminOrNurse]
    lookup_field = 'id'


class ApproveRejectNurseEmailView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = ApproveRejectNurseSerializer

    def post(self, request, nurse_id):
        try:
            nurse = CustomUser.objects.get(id=nurse_id, role=CustomUser.Role.NURSE)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'Nurse not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ApproveRejectNurseSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {'detail': "Invalid action. Use 'approve' or 'reject'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        action = serializer.validated_data['action']
        nurse.is_email_approved = action == 'approve'
        nurse.save(update_fields=['is_email_approved'])

        logger.info(
            'Admin %s performed nurse approval action=%s for nurse=%s (id=%s)',
            request.user.username,
            action,
            nurse.username,
            nurse.id,
        )

        message = (
            'Email approved successfully.'
            if action == 'approve'
            else 'Email rejected successfully.'
        )
        return Response(
            {
                'detail': message,
                'nurse_id': nurse.id,
                'is_email_approved': nurse.is_email_approved,
            },
            status=status.HTTP_200_OK,
        )
