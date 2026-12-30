from django.urls import path
from .views import MarketDataView, LatestPriceView, SymbolSearchView

urlpatterns = [
    path('<str:market_type>/symbols/', SymbolSearchView.as_view(), name='market-symbol-search'),
    path('<str:market_type>/', MarketDataView.as_view(), name='market-data'),
    path('<str:market_type>/latest_price/', LatestPriceView.as_view(), name='latest-price'),
]