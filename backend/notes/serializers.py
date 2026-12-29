from rest_framework import serializers

from .models import Note
from .ownership import note_is_owned_by_request


class NoteSerializer(serializers.ModelSerializer):
    symbol = serializers.CharField(max_length=64, trim_whitespace=True)
    content = serializers.CharField(max_length=5000, trim_whitespace=True)
    is_owner = serializers.SerializerMethodField()

    class Meta:
        model = Note
        fields = ["id", "symbol", "content", "created_at", "is_owner"]
        read_only_fields = ["id", "created_at", "is_owner"]

    def get_is_owner(self, obj):
        return note_is_owned_by_request(obj, self.context.get("request"))
