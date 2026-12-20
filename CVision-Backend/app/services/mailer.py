"""
Sending email.

With SMTP settings in .env, mail goes out through that server (Gmail with an app password,
Resend, Brevo, Postmark, SES: they all speak SMTP). Without them, the server is in
development mode and prints each email to its own console instead, so you can sign in
locally without any email account. In production (APP_ENV=production) missing SMTP
settings are an error, never a silent console print.
"""

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

log = logging.getLogger("cvision.mail")


def _settings():
    return {
        "host": os.getenv("SMTP_HOST", "").strip(),
        "port": int(os.getenv("SMTP_PORT", "587")),
        "user": os.getenv("SMTP_USER", "").strip(),
        "password": os.getenv("SMTP_PASSWORD", ""),
        "sender": os.getenv("MAIL_FROM", "").strip() or os.getenv("SMTP_USER", "").strip(),
    }


def is_production() -> bool:
    return os.getenv("APP_ENV", "development").lower() == "production"


def send_email(to: str, subject: str, text: str) -> None:
    s = _settings()
    if not s["host"]:
        if is_production():
            log.error("mail.not_configured")
            raise RuntimeError("SMTP is not configured")
        # Development outbox. Printed, not logged: the structured log never holds email addresses.
        print(f"\n===== DEV EMAIL (not sent) =====\nTo: {to}\nSubject: {subject}\n\n{text}\n================================\n", flush=True)
        log.info("mail.dev_outbox")
        return

    msg = EmailMessage()
    msg["From"] = s["sender"]
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text)

    try:
        with smtplib.SMTP(s["host"], s["port"], timeout=15) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            if s["user"]:
                smtp.login(s["user"], s["password"])
            smtp.send_message(msg)
        log.info("mail.sent")
    except (smtplib.SMTPException, OSError) as e:
        log.error("mail.failed", extra={"ctx": {"error": type(e).__name__}})
        raise
