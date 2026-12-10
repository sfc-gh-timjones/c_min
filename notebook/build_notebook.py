"""Generates min_notebook/min_ai_functions_demo.ipynb  (run: python3 min_notebook/build_notebook.py)"""
import json
from pathlib import Path

cells = []


def md(t):
    cells.append({"cell_type": "markdown", "metadata": {}, "source": t.strip("\n").splitlines(True)})


def code(t):
    cells.append({"cell_type": "code", "execution_count": None, "metadata": {}, "outputs": [],
                  "source": t.strip("\n").splitlines(True)})


md("""
# Snowflake AI Functions for a Marketing Agency
Run SQL-native AI on agency data: briefs, client feedback, inbound requests, call transcripts and PDFs.
No models to host, no pipelines to build. Every AI function is just SQL and runs next to your data.

| Section | Function | Agency use case |
|---|---|---|
| 1 | `AI_COMPLETE` | Draft ad copy from a campaign brief (structured JSON output) |
| 2 | `AI_CLASSIFY` | Route inbound requests to the right service line |
| 3 | `AI_EXTRACT` | Pull budget, deadline and goals out of free-text emails and PDFs |
| 4 | `AI_SENTIMENT` | Overall and aspect-level sentiment on client feedback |
| 5 | `AI_FILTER` | Semantic WHERE clause on unstructured text |
| 6 | `AI_AGG` / `AI_SUMMARIZE_AGG` | Summarize themes across many rows, per client |
| 7 | `AI_TRANSLATE` | Localize ad copy |
| 8 | `AI_REDACT` | Strip PII from call transcripts |
| 9 | `AI_EMBED` / `AI_SIMILARITY` | Semantic search over past campaigns |
| 10 | `AI_PARSE_DOCUMENT` | Turn a PDF into searchable text, then ask questions |
| 11 | All together | One query that triages an entire inbox |

All data in this notebook is synthetic.
""")

code("""
# Setup: works inside Snowflake Notebooks / Workspaces, or locally with a Snowflake connection
import os
import pandas as pd
pd.set_option("display.max_colwidth", 400)
pd.set_option("display.width", 200)
try:
    from snowflake.snowpark.context import get_active_session
    session = get_active_session()
except Exception:
    from snowflake.snowpark import Session
    session = Session.builder.config("connection_name", os.getenv("SNOWFLAKE_DEFAULT_CONNECTION_NAME", "default")).create()

session.sql("USE ROLE ACCOUNTADMIN").collect()
session.sql("USE WAREHOUSE MIN_WH").collect()      # X-SMALL, 30 second auto-suspend
session.sql("USE SCHEMA CUSTOMER_DEMOS.MIN").collect()

def run(sql):
    \"\"\"Run SQL and return a pandas DataFrame.\"\"\"
    return session.sql(sql).to_pandas()

print(session.sql("SELECT CURRENT_WAREHOUSE(), CURRENT_SCHEMA()").collect())
""")

md("""
## 0. Synthetic agency data
Four small tables: client feedback, inbound requests (emails), campaign briefs and call transcripts.
""")

code("""
feedback = [
 (1,"Strategic Client A","Paid Search","The paid search team found wasted spend we did not know about. ROAS is up 30 percent. Fantastic work, but weekly reports always arrive late."),
 (2,"Strategic Client A","Creative","Love the new brand campaign concepts. The creative director really listens, and turnaround was faster than our last agency."),
 (3,"Strategic Client A","Reporting","Dashboards are confusing. We cannot tell which channel drove last quarter's leads and nobody could explain the attribution model to us."),
 (4,"Growth Client B","SEO","Organic traffic is flat after six months. We were promised a 40 percent lift. I am frustrated and considering other options."),
 (5,"Growth Client B","Web","The site relaunch was on time and under budget. Page speed doubled and the form conversion rate went from 2 to 4 percent."),
 (6,"Growth Client B","Account Management","Our account manager is responsive but changes every few months. We keep re-explaining our business."),
 (7,"Core Client C","Email","Email program is performing well, open rates are above industry. Happy overall."),
 (8,"Core Client C","Paid Social","Paid social spend was up 20 percent over budget in October without any heads up. That is unacceptable."),
 (9,"Core Client C","Reporting","Monthly report was clear and actionable. The recommendations section is the best part."),
 (10,"Strategic Client D","Analytics","The new analytics rollout fixed our tracking gaps. Finally trust the numbers."),
 (11,"Strategic Client D","Creative","Creative revisions took three rounds and a month. The brand guidelines were not followed in the first two drafts."),
 (12,"Strategic Client D","Paid Media","CTV test was a waste of money in my opinion. No measurable lift. We expected more guidance up front."),
 (13,"Growth Client E","Content","Blog content is solid and our leads from the content hub doubled. Writers understand our industry."),
 (14,"Growth Client E","Onboarding","Onboarding was slow. It took two months before our first campaign launched and we lacked access to ad accounts."),
 (15,"Growth Client E","Strategy","Strategy workshop was excellent. The team challenged our assumptions and gave us a clear roadmap."),
 (16,"Core Client F","Paid Search","Cost per lead keeps climbing. Nobody has explained why and the agency just says it's the market."),
 (17,"Core Client F","Support","Support team replies within an hour every time. Great service."),
 (18,"Spanish Client G","Creative","El equipo creativo entendio nuestra marca desde el primer dia. Muy contentos con la nueva campana."),
 (19,"French Client H","Reporting","Les rapports sont toujours en retard et les chiffres ne correspondent pas a notre CRM. Tres decevant."),
 (20,"Strategic Client A","Contact","Please call me back at 415-555-0172 or email maria.santos@clienta-example.com about the budget increase for Q1."),
]
inbound = [
 (1,"jordan@brightpath-example.com","Rebuild our site and add paid search","Hi, we are a regional healthcare network. Our site is 7 years old and hard to update. We have about $250,000 to rebuild it and want to be live by March 15, 2027. We also want to start paid search for our new cardiology clinic. Can you send a proposal?"),
 (2,"priya@northstar-example.com","Need help with our brand","We are launching a new B2B software product in Q3. We need a naming exercise, positioning and brand identity. Budget is flexible but we think about $120K. Please call Priya."),
 (3,"ops@riverbend-example.com","SEO is not working","Our organic traffic dropped 35 percent after our last agency migrated the site. We need an SEO audit and recovery plan urgently. We can spend up to $8K per month."),
 (4,"cmo@cascade-example.com","Marketing automation implementation","We just bought HubSpot and need help setting up lead scoring, email nurture and CRM integration. Timeline is 90 days. Budget approved at $75,000."),
 (5,"events@summit-example.com","Social campaign for conference","Our annual conference is in June. Need a paid social and influencer campaign to drive 2,000 registrations. Budget $60,000 for media. Need creative within three weeks."),
 (6,"dana@oakridge-example.com","Dashboard for exec team","We have data in Salesforce, Google Ads and Meta and no single view. Looking for an analytics partner to build executive dashboards. Open to a retainer."),
 (7,"finance@lumen-example.com","Question about invoice","Can you resend invoice 4471 for March? We cannot find it in our AP system. Thanks."),
 (8,"talent@harbor-example.com","Agency partnership opportunity","We are a video production studio and would love to explore a referral partnership with your agency."),
]
briefs = [
 (1,"Healthcare & Life Sciences","Launch a new telehealth service for rural patients. Audience: adults 45-65 with limited specialist access. Tone: reassuring, plain language. Goal: 5,000 appointment requests in 90 days."),
 (2,"B2B Technology","Announce an AI-powered security analytics product to CISOs at mid-size enterprises. Tone: credible, technical but not jargon heavy. Goal: 400 qualified demo requests."),
 (3,"Higher Education","Drive applications for a new online MBA program for working professionals. Tone: ambitious, supportive. Goal: 1,200 completed applications."),
 (4,"Nonprofit","Year-end giving campaign for a clean water charity. Tone: hopeful, urgent. Goal: raise $2M and acquire 8,000 monthly donors."),
 (5,"Consumer Goods","Spring launch of a plant-based protein snack line. Audience: fitness-minded millennials. Tone: playful. Goal: 30 percent trial rate through retail promotions."),
 (6,"Travel & Hospitality","Promote off-season stays at a coastal resort. Audience: couples and remote workers. Tone: relaxed, aspirational. Goal: 25 percent occupancy lift in January through March."),
]
transcripts = [
 (1,"Strategic Client A","Account manager: Thanks for joining, Maria. Maria Santos: Sure. Please send the Q4 report to maria.santos@clienta-example.com. My direct line is 415-555-0172. Account manager: Will do. Your corporate card ending 4111 1111 1111 1111 is on file for the media spend. Maria Santos: Correct. Also my colleague Tom Reed at tom.reed@clienta-example.com should be added."),
 (2,"Growth Client B","Campaign lead: This is Alex calling about the SEO audit. Client: Hi Alex, it is Robert Chen. My mobile is 312-555-0199 and home address is 18 Maple Street, Chicago, IL 60614. Please send the contract to robert.chen@clientb-example.com. SSN is not needed, right? Campaign lead: Correct, that is not needed."),
]

session.create_dataframe(feedback, schema=["FEEDBACK_ID","CLIENT_NAME","TOPIC","FEEDBACK_TEXT"]).write.save_as_table("NB_CLIENT_FEEDBACK", mode="overwrite")
session.create_dataframe(inbound, schema=["REQUEST_ID","FROM_EMAIL","SUBJECT","BODY"]).write.save_as_table("NB_INBOUND_REQUESTS", mode="overwrite")
session.create_dataframe(briefs, schema=["BRIEF_ID","INDUSTRY","BRIEF_TEXT"]).write.save_as_table("NB_CAMPAIGN_BRIEFS", mode="overwrite")
session.create_dataframe(transcripts, schema=["CALL_ID","CLIENT_NAME","TRANSCRIPT"]).write.save_as_table("NB_CALL_TRANSCRIPTS", mode="overwrite")
run("SELECT 'NB_CLIENT_FEEDBACK' t, COUNT(*) n FROM NB_CLIENT_FEEDBACK UNION ALL SELECT 'NB_INBOUND_REQUESTS', COUNT(*) FROM NB_INBOUND_REQUESTS UNION ALL SELECT 'NB_CAMPAIGN_BRIEFS', COUNT(*) FROM NB_CAMPAIGN_BRIEFS UNION ALL SELECT 'NB_CALL_TRANSCRIPTS', COUNT(*) FROM NB_CALL_TRANSCRIPTS")
""")

md("""
## 1. AI_COMPLETE: draft ad copy from a brief
One SQL statement turns every campaign brief into three headline variants as **structured JSON** using a response schema, so downstream tools can consume it directly.
""")
code("""
run(\"\"\"
SELECT BRIEF_ID, INDUSTRY,
       AI_COMPLETE(
         'claude-sonnet-4-6',
         'You are a senior copywriter at a digital agency. From this brief, write 3 ad headline variants (max 40 chars) and one primary text (max 125 chars). Brief: ' || BRIEF_TEXT,
         OBJECT_CONSTRUCT('temperature', 0.7, 'max_tokens', 400),
         OBJECT_CONSTRUCT(
           'type','json',
           'schema', OBJECT_CONSTRUCT('type','object','properties', OBJECT_CONSTRUCT(
               'headlines', OBJECT_CONSTRUCT('type','array','items', OBJECT_CONSTRUCT('type','string')),
               'primary_text', OBJECT_CONSTRUCT('type','string')),
             'required', ARRAY_CONSTRUCT('headlines','primary_text'))
         )
       ) AS AD_COPY
FROM NB_CAMPAIGN_BRIEFS
WHERE BRIEF_ID <= 3
\"\"\")
""")

md("""
## 2. AI_CLASSIFY: route inbound requests
Single-label routing into agency service lines, plus a multi-label example (one email can need several services).
""")
code("""
run(\"\"\"
SELECT REQUEST_ID, SUBJECT,
       AI_CLASSIFY(BODY, ['Web Experience','Performance Marketing','Content & SEO','Brand Strategy','Lifecycle & CRM','Analytics & Insights','Billing / Admin','Partnership'],
                   {'task_description':'Route an inbound email to the agency service line that should respond'}):labels[0]::STRING AS PRIMARY_ROUTE,
       AI_CLASSIFY(BODY, ['Web Experience','Performance Marketing','Content & SEO','Brand Strategy','Lifecycle & CRM','Analytics & Insights'],
                   {'output_mode':'multi'}):labels AS ALL_SERVICES_NEEDED
FROM NB_INBOUND_REQUESTS
\"\"\")
""")

md("""
## 3. AI_EXTRACT: turn emails into structured data
Pull the budget, deadline, company type and the ask out of free text. Ready for your CRM.
""")
code("""
run(\"\"\"
SELECT REQUEST_ID, SUBJECT,
       AI_EXTRACT(BODY, {
         'budget': 'What budget amount is mentioned? Include the period if monthly.',
         'deadline': 'What deadline or timeline is mentioned?',
         'industry': 'What industry is the sender in?',
         'primary_ask': 'In under 10 words, what is the main thing they want?'
       }):response AS EXTRACTED
FROM NB_INBOUND_REQUESTS
WHERE REQUEST_ID <= 6
\"\"\")
""")

md("### 3b. AI_EXTRACT straight from a PDF in a stage\nNo OCR or parsing step. Point at the file.")
code("""
run(\"\"\"
SELECT AI_EXTRACT(
         file => TO_FILE('@CUSTOMER_DEMOS.MIN.MIN_DOCS_STAGE', 'min_campaign_measurement_kpi_playbook.pdf'),
         responseFormat => {
           'document_id': 'What is the document ID?',
           'version': 'What is the version number?',
           'paid_search_target_roas': 'What is the target ROAS for Paid Search?',
           'attribution_model': 'What is the default attribution model?'
         }):response AS EXTRACTED
\"\"\")
""")

md("""
## 4. AI_SENTIMENT: overall and by aspect
Score each piece of feedback, and ask for sentiment on the specific aspects you care about. Includes Spanish and French rows, no translation step needed.
""")
code("""
run(\"\"\"
SELECT FEEDBACK_ID, CLIENT_NAME, TOPIC, LEFT(FEEDBACK_TEXT, 90) AS SNIPPET,
       AI_SENTIMENT(FEEDBACK_TEXT):categories[0]:sentiment::STRING AS OVERALL_SENTIMENT
FROM NB_CLIENT_FEEDBACK
ORDER BY FEEDBACK_ID
\"\"\")
""")
code("""
run(\"\"\"
SELECT FEEDBACK_ID, LEFT(FEEDBACK_TEXT, 100) AS SNIPPET,
       AI_SENTIMENT(FEEDBACK_TEXT, ['Results','Reporting','Creative','Communication','Value for money']):categories AS ASPECTS
FROM NB_CLIENT_FEEDBACK
WHERE FEEDBACK_ID IN (1, 3, 11)
\"\"\")
""")

md("""
## 5. AI_FILTER: a semantic WHERE clause
Find rows by meaning, not keywords. Notice rows that never say the word "late" or "report".
""")
code("""
run(\"\"\"
SELECT FEEDBACK_ID, CLIENT_NAME, FEEDBACK_TEXT
FROM NB_CLIENT_FEEDBACK
WHERE AI_FILTER(PROMPT('Does this client feedback complain about reporting, measurement or data trust? Feedback: {0}', FEEDBACK_TEXT))
\"\"\")
""")
code("""
run(\"\"\"
SELECT FEEDBACK_ID, CLIENT_NAME, FEEDBACK_TEXT
FROM NB_CLIENT_FEEDBACK
WHERE AI_FILTER(PROMPT('Is this client at risk of leaving the agency? Feedback: {0}', FEEDBACK_TEXT))
\"\"\")
""")

md("""
## 6. AI_AGG and AI_SUMMARIZE_AGG: insights across rows
Aggregate functions that read *many rows of text* in one call with no context-window gymnastics.
""")
code("""
run(\"\"\"
SELECT AI_SUMMARIZE_AGG(FEEDBACK_TEXT) AS SUMMARY_ACROSS_ALL_CLIENT_FEEDBACK
FROM NB_CLIENT_FEEDBACK
\"\"\")
""")
code("""
run(\"\"\"
SELECT AI_AGG(FEEDBACK_TEXT, 'List the top 3 recurring complaints with a count of how many clients mention each. Return a short bulleted list.') AS TOP_COMPLAINTS,
       AI_AGG(FEEDBACK_TEXT, 'List the top 3 things clients praise. Return a short bulleted list.') AS TOP_PRAISE
FROM NB_CLIENT_FEEDBACK
\"\"\")
""")
code("""
run(\"\"\"
SELECT CLIENT_NAME, COUNT(*) AS COMMENTS,
       AI_AGG(FEEDBACK_TEXT, 'In one sentence, what is this client\\\\'s biggest issue and what is going well?') AS CLIENT_TAKEAWAY
FROM NB_CLIENT_FEEDBACK
GROUP BY CLIENT_NAME
HAVING COUNT(*) > 1
\"\"\")
""")

md("## 7. AI_TRANSLATE: localize copy\nTranslate generated copy into several languages in one query.")
code("""
run(\"\"\"
SELECT l.LANG, AI_TRANSLATE('Your next customer is searching right now. Be the first result they see.', 'en', l.CODE) AS LOCALIZED
FROM (SELECT * FROM VALUES ('Spanish','es'),('French','fr'),('German','de'),('Japanese','ja'),('Portuguese','pt')) l(LANG, CODE)
\"\"\")
""")
code("""
# Auto-detect the source language of the non-English client feedback and translate it to English
run(\"\"\"
SELECT FEEDBACK_ID, FEEDBACK_TEXT, AI_TRANSLATE(FEEDBACK_TEXT, '', 'en') AS ENGLISH
FROM NB_CLIENT_FEEDBACK WHERE FEEDBACK_ID IN (18, 19)
\"\"\")
""")

md("""
## 8. AI_REDACT: remove PII before it goes anywhere
Names, emails, phone numbers, addresses and card numbers are detected and replaced.
""")
code("""
run(\"\"\"
SELECT CALL_ID, CLIENT_NAME, TRANSCRIPT AS ORIGINAL, AI_REDACT(TRANSCRIPT) AS REDACTED
FROM NB_CALL_TRANSCRIPTS
\"\"\")
""")

md("""
## 9. AI_EMBED and AI_SIMILARITY: semantic search over past campaigns
Embed the briefs once, then rank them against a natural-language idea with no keyword overlap required.
""")
code("""
run(\"\"\"
SELECT BRIEF_ID, INDUSTRY, LEFT(BRIEF_TEXT, 110) AS BRIEF,
       AI_SIMILARITY(BRIEF_TEXT, 'We need to drive sign-ups for a seasonal promotion with a tight lead-gen goal') AS SIMILARITY
FROM NB_CAMPAIGN_BRIEFS
ORDER BY SIMILARITY DESC
\"\"\")
""")
code("""
# Find which inbound request is closest to a new opportunity description
run(\"\"\"
SELECT REQUEST_ID, SUBJECT, AI_SIMILARITY(BODY, 'Hospital system wants a new patient-facing website and local search ads') AS SIMILARITY
FROM NB_INBOUND_REQUESTS ORDER BY SIMILARITY DESC LIMIT 3
\"\"\")
""")

md("""
## 10. AI_PARSE_DOCUMENT: PDF to text, then ask questions
Parse the agency's measurement playbook (from the stage) and chat with it using AI_COMPLETE. This is the same pattern the Cortex Search service in the agent demo uses.
""")
code("""
run(\"\"\"
SELECT LEFT(AI_PARSE_DOCUMENT(TO_FILE('@CUSTOMER_DEMOS.MIN.MIN_DOCS_STAGE','min_campaign_measurement_kpi_playbook.pdf'), {'mode':'LAYOUT'}):content::STRING, 1500) AS PARSED_MARKDOWN
\"\"\")
""")
code("""
run(\"\"\"
WITH doc AS (
  SELECT AI_PARSE_DOCUMENT(TO_FILE('@CUSTOMER_DEMOS.MIN.MIN_DOCS_STAGE','min_campaign_measurement_kpi_playbook.pdf'), {'mode':'LAYOUT'}):content::STRING AS TXT)
SELECT AI_COMPLETE('claude-sonnet-4-6',
  'Using only this playbook, answer: What should the campaign lead do if CTR drops 25 percent week over week, and who gets escalated to if a campaign is below ROAS floor for 4 weeks? Playbook: ' || TXT) AS ANSWER
FROM doc
\"\"\")
""")

md("""
## 11. Everything in one query: triage the inbox
Classify, extract, score urgency and draft a first reply for every inbound email, in a single SELECT.
""")
code("""
run(\"\"\"
SELECT REQUEST_ID, SUBJECT,
       AI_CLASSIFY(BODY, ['Web Experience','Performance Marketing','Content & SEO','Brand Strategy','Lifecycle & CRM','Analytics & Insights','Billing / Admin','Partnership']):labels[0]::STRING AS ROUTE_TO,
       AI_EXTRACT(BODY, {'budget':'Budget mentioned, if any','deadline':'Deadline mentioned, if any'}):response AS DETAILS,
       AI_FILTER(PROMPT('Does this email express urgency or a time-sensitive problem? Email: {0}', BODY)) AS IS_URGENT,
       AI_COMPLETE('claude-sonnet-4-6', 'Write a warm, professional 2-sentence first reply from an agency account director to this email, asking one clarifying question. Email: ' || BODY) AS DRAFT_REPLY
FROM NB_INBOUND_REQUESTS
\"\"\")
""")

md("""
## Cleanup (optional)
""")
code("""
# for t in ["NB_CLIENT_FEEDBACK","NB_INBOUND_REQUESTS","NB_CAMPAIGN_BRIEFS","NB_CALL_TRANSCRIPTS"]:
#     session.sql(f"DROP TABLE IF EXISTS {t}").collect()
""")

nb = {"cells": cells, "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
                                   "language_info": {"name": "python"}}, "nbformat": 4, "nbformat_minor": 5}
out = Path(__file__).resolve().parent / "min_ai_functions_demo.ipynb"
out.write_text(json.dumps(nb, indent=1))
print("wrote", out, len(cells), "cells")
