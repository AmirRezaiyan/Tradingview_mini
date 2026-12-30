from django.contrib import admin
from django.urls import path, include
from market.health import health_live, health_ready

urlpatterns = [
    path("api/health/live/", health_live, name="health-live"),
    path("api/health/ready/", health_ready, name="health-ready"),
    path("admin/", admin.site.urls),
    path("api/market/", include("market.urls")),
    path("api/notes/", include("notes.urls")),
]
