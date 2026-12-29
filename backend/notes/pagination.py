from rest_framework.pagination import LimitOffsetPagination


class NotePagination(LimitOffsetPagination):
    default_limit = 50
    max_limit = 100
