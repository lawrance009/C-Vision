# 0007: Passwordless sign-in with one-time email codes

- **Status:** Accepted
- **Date:** 2026-12-20
- **Sprint:** between 4 and 5 (pulled forward from Sprint 6 security work)

## Context
Passwords are the weakest part of most sign-in systems: people reuse them, we have to hash and store them, and we'd need a "forgot password" flow anyway, which is really an email-a-code flow. CVision holds personal data (CVs), so we want strong sign-in without that burden.

## Options
1. **Keep passwords.** Familiar, but we keep the storage risk and still need reset emails.
2. **Magic link** (click a link in the email). Smooth on one device, but breaks when you request on a laptop and open the mail on your phone. Email scanners also "click" links and can burn them.
3. **One-time code** (type 6 digits from the email). Works across devices, can't be pre-clicked by scanners, and phones can autofill it.

## Decision
**Option 3.** Google sign-in stays alongside it. Password sign-up and login are removed.

### The rules
| Rule | Value | Why |
|---|---|---|
| Code | 6 digits from `secrets` | `random` is predictable; `secrets` is cryptographic |
| Lifetime | 5 minutes | Long enough to switch to the inbox, short enough to limit a leaked code |
| Wrong tries | 3, then the code is dead | 2 misses allowed; the 3rd sends you back to request a new code |
| Live codes per email | 1 | Asking again replaces the old code |
| Resend cooldown | 60 seconds | Stops button-mashing and inbox spam |
| Use | Once | Deleted the moment it's accepted |
| Storage | HMAC-SHA256(SECRET_KEY, email:code) | A plain hash of a 6-digit code is cracked instantly (only 1,000,000 options). The HMAC also needs the server key |

**Brute-force math:** a guess has a 1 in 1,000,000 chance. 3 guesses per code and at most 5 codes per email per hour gives 15 guesses an hour, about 1 in 67,000 per hour against one account. A per-IP limit on guesses also caps attacks spread across many accounts.

### Rate limiting: three layers
| Limit | Value | Stops |
|---|---|---|
| Code requests per IP | 10 / 10 min | One machine email-bombing many inboxes (and running up our email bill) |
| Code requests per email | 5 / hour | Many machines spamming one inbox |
| Code checks per IP | 30 / 10 min | One machine guessing across many accounts |
| Google sign-ins per IP | 30 / 10 min | Token-replay floods |

Responses are **429 Too Many Requests** with a `Retry-After` header and a plain message.

**Implementation:** a fixed-window counter in MongoDB (`rate_limits` collection, one atomic `$inc` with upsert per hit, TTL cleanup). A shared store, not a Python dict, so the limits hold across several workers and servers. Trade-off: a fixed window allows a burst at the window edge. The per-code attempt limit, not this layer, is the wall against guessing.

### Other choices
- **No account enumeration.** `request-code` answers the same way whether an email has an account or not. An unknown email on the login page gets an email saying there's no account (no code is made). The email is sent in a background task so response time doesn't leak it either.
- **Race-proof.** Counting a miss and using a code are single atomic MongoDB operations with the limits in the filter. Parallel guesses can't sneak past the 3-try limit, and a code can't be used twice.
- **Constant-time compare** (`hmac.compare_digest`) so timing doesn't hint at how close a guess was.
- **Clear next steps in errors:** `400 wrong_code` (stay, N tries left), `410 expired / too_many_attempts` (go back and get a new code), `429` (wait).
- **Development mode:** with no SMTP settings, emails print to the backend console. With `APP_ENV=production`, missing SMTP settings are an error.

## Consequences
- Email delivery becomes critical: if mail is down, nobody can sign in with email. Use a real transactional provider (Resend, Postmark, SES) in production, not a personal Gmail.
- Existing password accounts keep working: they sign in with a code to the same email. Old password hashes stay in the database, unused, until we clean them up.
- Behind a proxy, the client IP must come from `X-Forwarded-For` set by our own proxy (Sprint 6), or every user shares one IP limit.

## Revisit when
- We add phone sign-in (SMS costs money per message, so limits get tighter).
- We see real abuse: add a CAPTCHA after repeated limit hits, or a sliding-window limiter in Redis.
- Global traffic floods (DDoS) are a job for the edge (Cloudflare or the host's proxy), not app code.
