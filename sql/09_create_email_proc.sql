-- =============================================================================
-- 08: EMAIL TOOL (notification integration + MIN_SEND_EMAIL procedure)
-- MIN PI Intelligence Demo
--
-- Fixes vs. the earlier demo pattern:
--   * session.call() with bound arguments instead of an interpolated SQL string
--     (no quote-escaping bugs with apostrophes / HTML, no injection surface)
--   * validates inputs and checks the boolean returned by SYSTEM$SEND_EMAIL
--   * returns "accepted for delivery" (Snowflake queues the email; inbox
--     delivery is asynchronous) and surfaces real errors to the agent
--   * ALLOWED_RECIPIENTS restricts sends to verified demo recipients
-- Recipients must be verified Snowflake users' email addresses in this account.
-- =============================================================================
USE ROLE ACCOUNTADMIN;
USE WAREHOUSE MIN_WH;
USE SCHEMA CUSTOMER_DEMOS.MIN;

CREATE NOTIFICATION INTEGRATION IF NOT EXISTS MIN_EMAIL_INTEGRATION
  TYPE = EMAIL
  ENABLED = TRUE
  ALLOWED_RECIPIENTS = ('t.jones@snowflake.com')
  COMMENT = 'MIN demo agent email (restricted to verified demo recipients)';

CREATE OR REPLACE PROCEDURE CUSTOMER_DEMOS.MIN.MIN_SEND_EMAIL(
    TO_EMAIL  VARCHAR,
    SUBJECT   VARCHAR,
    BODY_HTML VARCHAR
)
RETURNS VARCHAR
LANGUAGE PYTHON
RUNTIME_VERSION = '3.11'
PACKAGES = ('snowflake-snowpark-python')
HANDLER = 'send_email'
COMMENT = 'Agent tool: send an HTML email to a verified recipient'
AS
$$
import re

EMAIL_RE = re.compile(r"^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$")


def send_email(session, to_email, subject, body_html):
    to_email = (to_email or "").strip()
    subject = (subject or "").strip()
    body_html = body_html or ""
    if not EMAIL_RE.match(to_email):
        return "ERROR: TO_EMAIL must be a single valid email address."
    if not subject:
        return "ERROR: SUBJECT is required."
    if not body_html.strip():
        return "ERROR: BODY_HTML is required."
    if len(body_html) > 60000:
        return "ERROR: BODY_HTML is too long (limit 60,000 characters); summarize the content."
    if "<html" not in body_html.lower():
        body_html = ("<html><body style=\"font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1f2933\">"
                     + body_html + "<p style=\"color:#7b8794;font-size:11px\">Sent by the MIN Assistant "
                     "(synthetic demo data).</p></body></html>")
    try:
        ok = session.call("SYSTEM$SEND_EMAIL", "MIN_EMAIL_INTEGRATION", to_email, subject[:250], body_html, "text/html")
    except Exception as exc:  # e.g. recipient not verified / not in ALLOWED_RECIPIENTS
        return "ERROR: email was not sent: " + str(exc)[:400]
    if ok is True or str(ok).upper() == "TRUE":
        return f"Email accepted for delivery to {to_email} with subject '{subject[:250]}'."
    return f"ERROR: SYSTEM$SEND_EMAIL returned {ok!r}; email was not sent."
$$;
