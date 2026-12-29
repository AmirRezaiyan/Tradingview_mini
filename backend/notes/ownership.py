import hashlib
import hmac
import re


NOTE_OWNER_TOKEN_HEADER = "X-Note-Owner-Token"
_NOTE_OWNER_TOKEN_PATTERN = re.compile(r"^[0-9a-f]{64}$")


def get_note_owner_token_hash(request):
    """Return a digest for a valid anonymous owner token, or None."""
    if request is None:
        return None

    token = request.headers.get(NOTE_OWNER_TOKEN_HEADER, "")
    if not isinstance(token, str):
        return None

    token = token.strip().lower()
    if not _NOTE_OWNER_TOKEN_PATTERN.fullmatch(token):
        return None

    return hashlib.sha256(token.encode("ascii")).hexdigest()


def note_is_owned_by_request(note, request):
    token_hash = get_note_owner_token_hash(request)
    stored_hash = note.owner_token_hash
    return bool(
        token_hash
        and stored_hash
        and hmac.compare_digest(token_hash, stored_hash)
    )
