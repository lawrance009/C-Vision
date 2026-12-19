"""
Google sign-in verification.

The browser gets an OAuth access token from Google and sends it to us. We never trust
it as-is: we ask Google's tokeninfo endpoint about it and check that it was issued to
*our* client ID (otherwise a token from any other app could be replayed here), that it
hasn't expired, and that the email is verified. Then we fetch the profile name.
"""

import json
import os
import urllib.error
import urllib.parse
import urllib.request

TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"
USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
TIMEOUT_SECONDS = 8


class GoogleAuthError(Exception):
    """The token is invalid, for the wrong app, or Google couldn't be reached."""


def google_client_id() -> str:
    return os.getenv("GOOGLE_CLIENT_ID", "").strip()


def _get_json(url: str, headers: dict | None = None) -> dict:
    req = urllib.request.Request(url, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise GoogleAuthError("Google rejected the sign-in token.") from e
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
        raise GoogleAuthError("Couldn't reach Google to verify the sign-in.") from e


def verify_google_access_token(access_token: str) -> dict:
    """Return {"google_id", "email", "full_name"} for a valid token, or raise GoogleAuthError."""
    client_id = google_client_id()
    if not client_id:
        raise GoogleAuthError("Google sign-in isn't configured on this server.")
    if not access_token or len(access_token) > 4096:
        raise GoogleAuthError("Missing or malformed sign-in token.")

    info = _get_json(f"{TOKENINFO_URL}?{urllib.parse.urlencode({'access_token': access_token})}")

    # The token must have been issued to our app.
    if info.get("aud") != client_id and info.get("azp") != client_id:
        raise GoogleAuthError("This sign-in token was issued for a different app.")
    try:
        if int(info.get("expires_in", "0")) <= 0:
            raise GoogleAuthError("The sign-in token has expired. Try again.")
    except ValueError as e:
        raise GoogleAuthError("Malformed sign-in token.") from e
    if str(info.get("email_verified", "")).lower() != "true" or not info.get("email"):
        raise GoogleAuthError("Your Google account's email isn't verified.")
    if not info.get("sub"):
        raise GoogleAuthError("Malformed sign-in token.")

    profile = _get_json(USERINFO_URL, {"Authorization": f"Bearer {access_token}"})
    if profile.get("sub") != info["sub"]:
        raise GoogleAuthError("Sign-in token and profile don't match.")

    email = info["email"].strip().lower()
    return {
        "google_id": info["sub"],
        "email": email,
        "full_name": (profile.get("name") or email.split("@")[0]).strip()[:100],
    }
