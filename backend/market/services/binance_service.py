# market/services/binance_service.py
from datetime import datetime, timezone

from django.conf import settings

from .candles import normalize_candles
from .http import ProviderError, get_json
from .cache import cached_market_call


def _map_klines_to_candles(klines, limit):
    if not isinstance(klines, list):
        raise ProviderError("invalid_provider_response", status_code=502)

    rows = []
    for item in klines:
        if not isinstance(item, (list, tuple)) or len(item) < 6:
            raise ProviderError("invalid_provider_data", status_code=502)
        rows.append({
            "time": item[0],
            "open": item[1],
            "high": item[2],
            "low": item[3],
            "close": item[4],
            "volume": item[5],
        })
    return normalize_candles(rows, limit)


def get_crypto_candles(symbol, interval, limit=200):
    url = f"{settings.BINANCE_BASE.rstrip('/')}/api/v3/klines"
    params = {"symbol": symbol.upper(), "interval": interval, "limit": limit}
    data = get_json(url, params=params)
    candles = _map_klines_to_candles(data, limit)
    return {"symbol": symbol.upper(), "interval": interval, "candles": candles}


def get_latest_price(symbol):
    url = f"{settings.BINANCE_BASE.rstrip('/')}/api/v3/ticker/price"
    data = get_json(url, params={"symbol": symbol.upper()})
    if not isinstance(data, dict):
        raise ProviderError("invalid_provider_response", status_code=502)
    try:
        price = float(data["price"])
        if price <= 0 or price == float("inf") or price != price:
            raise ValueError
    except (KeyError, TypeError, ValueError, OverflowError):
        raise ProviderError("invalid_provider_data", status_code=502) from None
    return {
        "symbol": data.get("symbol", symbol.upper()),
        "price": price,
        "timestamp": None,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }


def get_crypto_symbols(query, limit=30):
    """Search active Binance spot symbols using a cached exchange-info snapshot."""
    normalized_query = str(query).strip().upper()
    if not normalized_query:
        return []

    def load_symbols():
        payload = get_json(
            f"{settings.BINANCE_BASE.rstrip('/')}/api/v3/exchangeInfo",
            params={
                "permissions": "SPOT",
                "symbolStatus": "TRADING",
                "showPermissionSets": "false",
            },
        )
        symbols = payload.get("symbols") if isinstance(payload, dict) else None
        if not isinstance(symbols, list):
            raise ProviderError("invalid_provider_response", status_code=502)
        results = []
        for item in symbols:
            if not isinstance(item, dict):
                continue
            symbol, base_asset, quote_asset = item.get("symbol"), item.get("baseAsset"), item.get("quoteAsset")
            if (
                item.get("status") != "TRADING"
                or item.get("isSpotTradingAllowed") is False
                or not all(isinstance(value, str) for value in (symbol, base_asset, quote_asset))
            ):
                continue
            results.append({
                "symbol": symbol.upper(),
                "name": f"{base_asset.upper()} / {quote_asset.upper()}",
                "base_asset": base_asset.upper(),
                "quote_asset": quote_asset.upper(),
                "exchange": "Binance",
            })
        return results

    symbols = cached_market_call("market:symbols:crypto:binance-spot", 3600, load_symbols)
    matches = [
        item for item in symbols
        if normalized_query in item["symbol"]
        or normalized_query in item["base_asset"]
        or normalized_query in item["quote_asset"]
    ]
    matches.sort(key=lambda item: (
        item["symbol"] != normalized_query,
        not item["symbol"].startswith(normalized_query),
        not item["base_asset"].startswith(normalized_query),
        item["symbol"],
    ))
    return matches[:max(1, min(int(limit), 50))]
