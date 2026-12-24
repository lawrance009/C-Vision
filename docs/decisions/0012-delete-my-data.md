# 0012: Delete my data, and how long we keep things

- **Status:** Accepted
- **Date:** 2026-12-24

## Context
A CV is personal data. People must be able to see what we keep and remove all of it, by themselves.

## Decision
- **Only the extracted text of an uploaded CV is stored**, never the file.
- **Data is kept until its owner deletes it.** Sign-in codes last 5 minutes and rate-limit counters a day at most.
- **Deletion is immediate and complete** (`services/account.py`), not a "deactivated" flag. The person types DELETE to confirm.
- **The account itself goes last.** If the database fails halfway, the person can still sign in and try again.
- **An AI check that finishes after a deletion is thrown away**, so it can't bring data back.

## Consequences
- Nobody can undo a deletion, us included.
- A new collection holding personal data must be added to `USER_COLLECTIONS`. A test reads the code and fails if one is missing.
- The privacy page describes what the code does, so they change together.
- Not done: removing accounts nobody has used for a long time. It would need a warning email first.
