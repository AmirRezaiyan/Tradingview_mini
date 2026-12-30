import logging
import time
import uuid

from django.core.cache import cache

from .http import ProviderError


logger = logging.getLogger(__name__)
LOCK_TTL_SECONDS = 45
LOCK_WAIT_SECONDS = 15
LOCK_POLL_INTERVAL_SECONDS = 0.025
TRANSIENT_ERROR_CACHE_TTL = 5


def _read_cached_value(key):
    try:
        return cache.get(key)
    except Exception:
        logger.warning("Market-data cache read failed.")
        return None


def _return_cached_value(value):
    if isinstance(value, dict) and value.get("__provider_error__"):
        raise ProviderError(
            value["__provider_error__"],
            status_code=value.get("status_code"),
        )
    return value


def _load_and_cache(key, timeout, loader):
    try:
        value = loader()
    except ProviderError as error:
        if timeout > 0:
            cache_ttl = 30 if error.code == "unsupported_symbol_or_interval" else TRANSIENT_ERROR_CACHE_TTL
            try:
                cache.set(
                    key,
                    {"__provider_error__": error.code, "status_code": error.status_code},
                    timeout=min(timeout, cache_ttl),
                )
            except Exception:
                logger.warning("Market-data negative-cache write failed.")
        raise

    if timeout > 0:
        try:
            cache.set(key, value, timeout=timeout)
        except Exception:
            logger.warning("Market-data cache write failed.")
    return value


def cached_market_call(key, timeout, loader):
    cached = _read_cached_value(key)
    if cached is not None:
        return _return_cached_value(cached)

    # A zero cache TTL explicitly disables both result caching and request coalescing.
    if timeout <= 0:
        return loader()

    lock_key = f"market-call-lock:{key}"
    lock_token = uuid.uuid4().hex
    try:
        owns_lock = cache.add(lock_key, lock_token, timeout=LOCK_TTL_SECONDS)
    except Exception:
        logger.warning("Market-data request lock unavailable; querying provider directly.")
        return _load_and_cache(key, timeout, loader)

    if not owns_lock:
        deadline = time.monotonic() + LOCK_WAIT_SECONDS
        while time.monotonic() < deadline:
            time.sleep(LOCK_POLL_INTERVAL_SECONDS)
            cached = _read_cached_value(key)
            if cached is not None:
                return _return_cached_value(cached)

            try:
                owns_lock = cache.add(lock_key, lock_token, timeout=LOCK_TTL_SECONDS)
            except Exception:
                logger.warning("Market-data request lock read failed; querying provider directly.")
                return _load_and_cache(key, timeout, loader)

            if owns_lock:
                break

        if not owns_lock:
            raise ProviderError("provider_request_in_progress", status_code=503)

    try:
        # Recheck after acquiring the lock in case the previous owner populated the cache.
        cached = _read_cached_value(key)
        if cached is not None:
            return _return_cached_value(cached)
        return _load_and_cache(key, timeout, loader)
    finally:
        try:
            if cache.get(lock_key) == lock_token:
                cache.delete(lock_key)
        except Exception:
            logger.warning("Market-data request lock cleanup failed.")
