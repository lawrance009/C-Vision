# 0005: Google sign-in with server-side token verification

- **Status:** Accepted (needs a Google client ID to switch on)
- **Date:** 2026-12-19
- **Sprint:** 1

## Context
Users should be able to sign up and log in with Google. The button must use Google's official logo and branding.

## Options
1. **Google's rendered button + ID token.** Google draws the button. It's the simplest to verify, but it can't match our layout or theme.
2. **Our own button with the official "G" + the OAuth token flow.** The browser gets an access token, and the **backend asks Google** (`tokeninfo`) whether it's valid.
3. **Full server-side OAuth redirect flow.** The most robust, but it needs session cookies and a callback route.

## Decision
**Option 2**, with strict checks on the server (`app/services/google_auth.py`):
- The token's audience must be **our** client ID. This stops a token issued to another app from being replayed here.
- The token isn't expired, and the email is verified.
- The profile `sub` matches the token `sub`.
- No new Python packages: it uses the standard library HTTP client.

The client ID is set **once**, in the backend `.env` (`GOOGLE_CLIENT_ID`). The frontend fetches it from `GET /api/auth/providers`, so there's a single source of truth.

## Account linking
If a verified Google email matches an existing password account, the accounts are linked. Accounts created with Google have no password. Trying to log in to one with a password returns a clear message.

## Revisit when
We add more providers (GitHub, LinkedIn). Then option 3 with a shared OAuth library becomes worth its weight.
