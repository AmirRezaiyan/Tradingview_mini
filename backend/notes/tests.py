from django.test import TestCase
from rest_framework.test import APIClient

from .models import Note


OWNER_A = "a" * 64
OWNER_B = "b" * 64


class SharedNotesAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def create_note(self, owner_token=OWNER_A, content="Support near 60k"):
        return self.client.post(
            "/api/notes/",
            {"symbol": "BTCUSDT", "content": content},
            format="json",
            HTTP_X_NOTE_OWNER_TOKEN=owner_token,
        )

    def test_anonymous_demo_notes_crud_remains_available_to_owner(self):
        created = self.create_note()
        note_id = created.data["id"]
        listed = self.client.get(
            "/api/notes/",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )
        updated = self.client.patch(
            f"/api/notes/{note_id}/",
            {"content": "Updated shared note"},
            format="json",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )
        deleted = self.client.delete(
            f"/api/notes/{note_id}/",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )

        self.assertEqual(created.status_code, 201)
        self.assertTrue(created.data["is_owner"])
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.data), 1)
        self.assertTrue(listed.data[0]["is_owner"])
        self.assertEqual(updated.status_code, 200)
        self.assertTrue(updated.data["is_owner"])
        self.assertEqual(deleted.status_code, 204)
        self.assertFalse(Note.objects.filter(pk=note_id).exists())

    def test_only_the_note_owner_can_retrieve_update_or_delete_a_note(self):
        created = self.create_note()
        note_id = created.data["id"]

        other_owner_list = self.client.get(
            "/api/notes/?symbol=BTCUSDT",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_B,
        )
        other_owner_detail = self.client.get(
            f"/api/notes/{note_id}/",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_B,
        )
        other_owner_update = self.client.patch(
            f"/api/notes/{note_id}/",
            {"content": "Attempted takeover"},
            format="json",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_B,
        )
        other_owner_delete = self.client.delete(
            f"/api/notes/{note_id}/",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_B,
        )

        self.assertEqual(other_owner_list.status_code, 200)
        self.assertEqual(len(other_owner_list.data), 1)
        self.assertFalse(other_owner_list.data[0]["is_owner"])
        self.assertEqual(other_owner_detail.status_code, 404)
        self.assertEqual(other_owner_update.status_code, 404)
        self.assertEqual(other_owner_delete.status_code, 404)
        self.assertEqual(Note.objects.get(pk=note_id).content, "Support near 60k")

        owner_delete = self.client.delete(
            f"/api/notes/{note_id}/",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )
        self.assertEqual(owner_delete.status_code, 204)

    def test_note_creation_requires_a_valid_owner_token(self):
        missing = self.client.post(
            "/api/notes/",
            {"symbol": "BTCUSDT", "content": "No owner"},
            format="json",
        )
        malformed = self.client.post(
            "/api/notes/",
            {"symbol": "BTCUSDT", "content": "Malformed owner"},
            format="json",
            HTTP_X_NOTE_OWNER_TOKEN="not-a-valid-token",
        )

        self.assertEqual(missing.status_code, 400)
        self.assertIn("owner_token", missing.data)
        self.assertEqual(malformed.status_code, 400)
        self.assertEqual(Note.objects.count(), 0)

    def test_legacy_notes_remain_visible_but_cannot_be_claimed_by_a_new_owner(self):
        legacy = Note.objects.create(symbol="BTCUSDT", content="Created before ownership was added.")

        listed = self.client.get(
            "/api/notes/",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )
        deletion = self.client.delete(
            f"/api/notes/{legacy.pk}/",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )

        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.data), 1)
        self.assertFalse(listed.data[0]["is_owner"])
        self.assertEqual(deletion.status_code, 404)
        self.assertTrue(Note.objects.filter(pk=legacy.pk).exists())

    def test_symbol_filter_and_content_validation(self):
        Note.objects.create(symbol="BTCUSDT", content="One")
        Note.objects.create(symbol="EUR/USD", content="Two")

        filtered = self.client.get("/api/notes/?symbol=btcUSDT")
        blank = self.client.post(
            "/api/notes/",
            {"symbol": "BTCUSDT", "content": "   "},
            format="json",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )
        too_long = self.client.post(
            "/api/notes/",
            {"symbol": "BTCUSDT", "content": "x" * 5001},
            format="json",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )

        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(len(filtered.data), 1)
        self.assertEqual(filtered.data[0]["symbol"], "BTCUSDT")
        self.assertFalse(filtered.data[0]["is_owner"])
        self.assertEqual(blank.status_code, 400)
        self.assertEqual(too_long.status_code, 400)

    def test_empty_symbol_filter_is_a_successful_array(self):
        response = self.client.get(
            "/api/notes/?symbol=BTCUSDT",
            HTTP_X_NOTE_OWNER_TOKEN=OWNER_A,
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])
