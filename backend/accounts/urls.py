from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AllUserProfilesView,
    ApproveRejectNurseEmailView,
    CustomTokenObtainPairView,
    LoginHistoryListView,
    LogoutView,
    RegisterView,
    ThrottledTokenRefreshView,
    UserProfileDetailView,
    UserProfileView,
    UserViewSet,
)

router = DefaultRouter()
router.register('users', UserViewSet, basename='user')

urlpatterns = [
    path('', include(router.urls)),
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', CustomTokenObtainPairView.as_view(), name='login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('token/refresh/', ThrottledTokenRefreshView.as_view(), name='token_refresh'),
    path('login-history/', LoginHistoryListView.as_view(), name='login-history'),
    path('profile/', UserProfileView.as_view(), name='user-profile'),
    path('me/', UserProfileView.as_view(), name='current-user'),
    path('profiles/', AllUserProfilesView.as_view(), name='all-user-profiles'),
    path('profiles/<int:id>/', UserProfileDetailView.as_view(), name='user-profile-detail'),
    path(
        'approve-reject-nurse-email/<int:nurse_id>/',
        ApproveRejectNurseEmailView.as_view(),
        name='approve_reject_nurse_email',
    ),
]
