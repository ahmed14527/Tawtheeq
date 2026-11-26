"""Role-based access control permissions for Tawtheeq NICU platform."""

from rest_framework import permissions

from accounts.models import CustomUser


def _has_role(user, *roles: str) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser and CustomUser.Role.ADMIN in roles:
        return True
    return user.role in roles


class IsAdminUser(permissions.BasePermission):
    """Allows access only to authenticated Admin users."""

    message = 'Administrator privileges are required for this action.'

    def has_permission(self, request, view):
        return _has_role(request.user, CustomUser.Role.ADMIN)


class IsNurseUser(permissions.BasePermission):
    """Allows access only to authenticated Nurse users."""

    message = 'Nurse role is required for this action.'

    def has_permission(self, request, view):
        return _has_role(request.user, CustomUser.Role.NURSE)


class IsApprovedNurse(permissions.BasePermission):
    """Allows milk verification actions only to Admin-approved Nurses."""

    message = (
        'Your nurse account must be approved by an administrator before '
        'performing milk verification actions.'
    )

    def has_permission(self, request, view):
        if not _has_role(request.user, CustomUser.Role.NURSE):
            return False
        return bool(request.user.is_email_approved)


class IsParentUser(permissions.BasePermission):
    """Allows access only to authenticated Parent users."""

    message = 'Parent role is required for this action.'

    def has_permission(self, request, view):
        return _has_role(request.user, CustomUser.Role.PARENT)


class IsAdminOrNurse(permissions.BasePermission):
    """Allows access to authenticated Admin or Nurse clinical staff."""

    message = 'Clinical staff (Admin or Nurse) access is required.'

    def has_permission(self, request, view):
        return _has_role(request.user, CustomUser.Role.ADMIN, CustomUser.Role.NURSE)


class IsClinicalStaffOrParentReadOnly(permissions.BasePermission):
    """
    Allows full access to Admin and Nurse clinical staff, and safe read-only
    access to Parents (views must also scope querysets to the parent's linked babies).
    """

    message = 'Only clinical staff can modify clinical records.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if _has_role(request.user, CustomUser.Role.ADMIN, CustomUser.Role.NURSE):
            return True
        if _has_role(request.user, CustomUser.Role.PARENT):
            return request.method in permissions.SAFE_METHODS
        return False


class IsAdminOrOwner(permissions.BasePermission):
    """Object-level permission allowing Admins or the owning user."""

    def has_object_permission(self, request, view, obj):
        if _has_role(request.user, CustomUser.Role.ADMIN):
            return True
        owner = getattr(obj, 'user', obj)
        return owner == request.user


# Backward-compatible aliases for legacy imports
IsOwnerOrAdmin = IsAdminOrOwner
IsNurseCanVerify = IsApprovedNurse
IsAdminCanApproveUsers = IsAdminUser
IsAdminOrNurseCanView = IsAdminOrNurse


class IsAdminOrReadOnly(permissions.BasePermission):
    """Allow authenticated read-only access for non-admin users."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return _has_role(request.user, CustomUser.Role.ADMIN)
