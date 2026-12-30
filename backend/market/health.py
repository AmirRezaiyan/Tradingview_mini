import logging
import uuid

from django.core.cache import cache
from django.db import connection
from django.http import JsonResponse
from django.views.decorators.http import require_GET


logger = logging.getLogger(__name__)


@require_GET
def health_live(request):
    """Report that the Django process can accept HTTP requests."""
    return JsonResponse({"status": "ok"})


def _check_database():
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        return cursor.fetchone() == (1,)


def _check_cache():
    key = f"health-check:{uuid.uuid4().hex}"
    value = uuid.uuid4().hex
    try:
        if not cache.add(key, value, timeout=5):
            return False
        return cache.get(key) == value
    finally:
        cache.delete(key)


@require_GET
def health_ready(request):
    """Check the application's required synchronous dependencies."""
    checks = {}

    for name, check in (
        ("database", _check_database),
        ("cache", _check_cache),
    ):
        try:
            checks[name] = "ok" if check() else "error"
        except Exception as error:
            logger.warning(
                "Readiness check failed for %s (%s).",
                name,
                type(error).__name__,
            )
            checks[name] = "error"

    ready = all(result == "ok" for result in checks.values())
    return JsonResponse(
        {
            "status": "ok" if ready else "error",
            "checks": checks,
        },
        status=200 if ready else 503,
    )
