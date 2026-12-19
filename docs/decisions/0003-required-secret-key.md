# 0003: Server refuses to start without a strong SECRET_KEY

- **Status:** Accepted
- **Date:** 2026-12-19
- **Sprint:** 0

## Context
Login tokens (JWTs) are signed with `SECRET_KEY`. The `.env` had none, so the code fell back to a hard-coded default that's visible in the source. Anyone who read the code could forge a token for any user.

## Options
1. Keep a default and print a warning. (People ignore warnings, and the hole stays open.)
2. **Fail fast:** refuse to start if the key is missing, shorter than 32 characters, or a known placeholder.

## Decision
**Fail fast** (`app/auth.py`).

## Why
A misconfigured server that doesn't start is safe and obvious. One that starts with a weak secret is dangerous and silent.

## Consequences
- Every environment (local, CI, production) must set `SECRET_KEY`. `.env.example` shows how to generate one.
- Rotating the key logs everyone out. That's acceptable, and it's also the response to a leaked key.
