"""URL configuration for MENAHProjects (Tawtheeq)."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from api.views import HealthCheckView, ReadinessCheckView

urlpatterns = [
    path('admin/', admin.site.urls),
    # Operational health & readiness probes
    path('health/', HealthCheckView.as_view(), name='health'),
    path('ready/', ReadinessCheckView.as_view(), name='ready'),
    path('api/health/', HealthCheckView.as_view(), name='api-health'),
    path('api/ready/', ReadinessCheckView.as_view(), name='api-ready'),
    # OpenAPI schema & Swagger UI
    path('api/schema/', SpectacularAPIView.as_view(), name='api-schema'),
    path(
        'api/docs/',
        SpectacularSwaggerView.as_view(url_name='api-schema'),
        name='api-docs',
    ),
    # Versioned API namespace (primary frontend integration path)
    path('api/v1/', include(('accounts.urls', 'accounts'), namespace='v1-accounts')),
    path('api/v1/', include(('api.urls', 'api'), namespace='v1-api')),
    # Legacy root routes preserved for backward compatibility
    path('', include('accounts.urls')),
    path('', include('api.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
else:
    # Serve persistent media uploads safely when running behind Nginx/Gunicorn
    urlpatterns += [
        re_path(
            r'^media/(?P<path>.*)$',
            serve,
            {'document_root': settings.MEDIA_ROOT},
        ),
    ]
