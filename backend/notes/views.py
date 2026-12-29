from rest_framework import serializers, viewsets
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle
from .pagination import NotePagination

from .models import Note
from .ownership import get_note_owner_token_hash
from .serializers import NoteSerializer


class NoteViewSet(viewsets.ModelViewSet):
    queryset = Note.objects.all()
    serializer_class = NoteSerializer
    throttle_scope = "notes"
    throttle_classes = [AnonRateThrottle, ScopedRateThrottle]
    pagination_class = NotePagination

    def get_queryset(self):
        queryset = super().get_queryset()
        symbol = self.request.query_params.get("symbol", "").strip()
        if symbol:
            queryset = queryset.filter(symbol__iexact=symbol)

        if self.action in {"retrieve", "update", "partial_update", "destroy"}:
            owner_token_hash = get_note_owner_token_hash(self.request)
            if owner_token_hash is None:
                return queryset.none()
            return queryset.filter(owner_token_hash=owner_token_hash)

        return queryset

    def perform_create(self, serializer):
        owner_token_hash = get_note_owner_token_hash(self.request)
        if owner_token_hash is None:
            raise serializers.ValidationError({
                "owner_token": "A valid browser note-owner token is required."
            })
        serializer.save(owner_token_hash=owner_token_hash)
