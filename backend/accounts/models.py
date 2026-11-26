from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = 'Admin', 'Admin'
        NURSE = 'Nurse', 'Nurse'
        PARENT = 'Parent', 'Parent'

    role = models.CharField(max_length=10, choices=Role.choices, default=Role.PARENT)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(unique=True)
    picture = models.ImageField(upload_to='profile_pictures/', blank=True, null=True)
    address = models.TextField(blank=True)
    is_email_approved = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        if self.is_superuser and not self.role:
            self.role = self.Role.ADMIN
        if self.is_superuser:
            self.is_email_approved = True
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.username} ({self.role})'


class LoginHistory(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='login_histories',
    )
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()
    login_time = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-login_time']
        indexes = [
            models.Index(fields=['user', '-login_time']),
        ]
        verbose_name_plural = 'Login histories'

    def __str__(self):
        return f'{self.user.username} - {self.login_time}'
