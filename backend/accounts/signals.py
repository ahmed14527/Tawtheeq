from django.contrib.auth.signals import user_logged_in
from django.dispatch import receiver

from .models import LoginHistory


@receiver(user_logged_in)
def log_user_login(sender, request, user, **kwargs):
    if not request:
        return
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    ip = forwarded.split(',')[0].strip() if forwarded else request.META.get('REMOTE_ADDR', '127.0.0.1')
    user_agent = (request.META.get('HTTP_USER_AGENT', '') or '')[:500]
    LoginHistory.objects.create(user=user, ip_address=ip, user_agent=user_agent)
