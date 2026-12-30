from rest_framework.pagination import CursorPagination


class NotePagination(CursorPagination):
    page_size = 50
    page_size_query_param = "limit"
    max_page_size = 100
    ordering = "-pk"
