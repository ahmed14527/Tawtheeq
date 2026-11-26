from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import CustomUser, LoginHistory


@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'role', 'is_email_approved', 'is_active', 'date_joined')
    list_filter = ('role', 'is_email_approved', 'is_active', 'is_staff')
    search_fields = ('username', 'email', 'first_name', 'last_name', 'phone')
    fieldsets = UserAdmin.fieldsets + (
        ('Tawtheeq Profile', {'fields': ('role', 'phone', 'address', 'picture', 'is_email_approved')}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('Tawtheeq Profile', {'fields': ('email', 'role', 'phone', 'address', 'is_email_approved')}),
    )


@admin.register(LoginHistory)
class LoginHistoryAdmin(admin.ModelAdmin):
    list_display = ('user', 'ip_address', 'login_time')
    list_filter = ('login_time',)
    search_fields = ('user__username', 'ip_address', 'user_agent')
    readonly_fields = ('user', 'ip_address', 'user_agent', 'login_time')
