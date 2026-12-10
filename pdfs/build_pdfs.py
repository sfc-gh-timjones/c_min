"""Builds the two synthetic MIN demo PDFs.
Run:  uv run --with reportlab python min_si/pdfs/build_pdfs.py
All policies, figures and names are fictional demonstration content.
"""
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

OUT = Path(__file__).resolve().parent
NAVY = colors.HexColor("#1B2A41")
ACCENT = colors.HexColor("#E4572E")
LIGHT = colors.HexColor("#F3F4F6")
GREY = colors.HexColor("#5B6770")
BANNER = "SYNTHETIC DEMONSTRATION MATERIAL - NOT A REAL AGENCY POLICY"

ss = getSampleStyleSheet()
TITLE = ParagraphStyle("t", parent=ss["Title"], textColor=NAVY, fontSize=22, leading=27, spaceAfter=6)
SUB = ParagraphStyle("s", parent=ss["Normal"], textColor=ACCENT, fontSize=12.5, leading=16, spaceAfter=14)
H1 = ParagraphStyle("h1", parent=ss["Heading1"], textColor=NAVY, fontSize=15, leading=19, spaceBefore=14, spaceAfter=6)
H2 = ParagraphStyle("h2", parent=ss["Heading2"], textColor=ACCENT, fontSize=12, leading=15, spaceBefore=10, spaceAfter=4)
BODY = ParagraphStyle("b", parent=ss["BodyText"], fontSize=10, leading=14, spaceAfter=6)
BUL = ParagraphStyle("bul", parent=BODY, leftIndent=14, bulletIndent=4)
CELL = ParagraphStyle("c", parent=BODY, fontSize=8.8, leading=11.5, spaceAfter=0)
CELLB = ParagraphStyle("cb", parent=CELL, fontName="Helvetica-Bold", textColor=colors.white)
NOTE = ParagraphStyle("n", parent=BODY, backColor=LIGHT, borderColor=ACCENT, borderWidth=0.6, borderPadding=7,
                      spaceBefore=6, spaceAfter=10)


def p(t, s=BODY):
    return Paragraph(t, s)


def bullets(items):
    return [Paragraph(i, BUL, bulletText="\u2022") for i in items]


def table(rows, widths):
    data = [[Paragraph(c, CELLB) for c in rows[0]]] + [[Paragraph(str(c), CELL) for c in r] for r in rows[1:]]
    t = Table(data, colWidths=[w * inch for w in widths], repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY), ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#C9CED6")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4)]))
    return t


def build(name, doc_title, doc_id, story):
    def footer(c, d):
        c.saveState(); c.setFont("Helvetica", 8); c.setFillColor(GREY)
        c.drawString(0.75 * inch, 0.5 * inch, f"{doc_title} ({doc_id})  |  {BANNER}")
        c.drawRightString(LETTER[0] - 0.75 * inch, 0.5 * inch, f"Page {d.page}"); c.restoreState()
    SimpleDocTemplate(str(OUT / name), pagesize=LETTER, leftMargin=0.75 * inch, rightMargin=0.75 * inch,
                      topMargin=0.75 * inch, bottomMargin=0.85 * inch, title=doc_title).build(
        story, onFirstPage=footer, onLaterPages=footer)


# ---------------------------------------------------------------- DOC 1
s1 = [
    p("Campaign Measurement &amp; KPI Playbook", TITLE),
    p("Document MIN-MKT-021 &middot; Version 4.2 &middot; Effective January 1, 2026", SUB),
    p(BANNER, NOTE),
    p("1. Purpose and scope", H1),
    p("This playbook defines how the agency measures, benchmarks and reports campaign performance for every client. "
      "It applies to paid, owned and earned media. It standardizes metric definitions so that ROAS, CPA and CTR mean "
      "the same thing in every client report, dashboard and executive review."),
    p("2. Metric definitions", H1),
    table([["Metric", "Definition", "Notes"],
           ["Spend", "Media cost invoiced for the reporting period in USD", "Excludes agency fees and production"],
           ["Revenue", "Client revenue attributed to the campaign under the approved attribution model", "See section 4"],
           ["ROAS", "Revenue divided by Spend", "Always computed from summed numerator and denominator, never an average of daily ratios"],
           ["CPA", "Spend divided by Conversions", "Conversion events are defined per client in the measurement plan"],
           ["Cost per lead (CPL)", "Spend divided by Leads", "Leads are form fills or qualified demo requests"],
           ["CTR", "Clicks divided by Impressions", "Display and video views are excluded from clicks"],
           ["Conversion rate", "Conversions divided by Clicks", "Measured on the landing experience"]],
          [1.4, 3.1, 2.5]),
    p("3. Channel benchmarks and targets", H1),
    p("Targets are set by channel and reviewed each quarter. A campaign is considered <b>on target</b> when its blended "
      "ROAS is at or above the channel target and <b>at risk</b> when ROAS falls below the floor. Any campaign below "
      "the floor for two consecutive weeks triggers an optimization review."),
    table([["Channel", "Target ROAS", "ROAS floor", "Target CPA"],
           ["Paid Search", "4.5x", "3.0x", "$60"],
           ["Paid Social", "3.2x", "2.0x", "$55"],
           ["Retargeting", "6.0x", "4.0x", "$40"],
           ["Programmatic Display", "1.2x", "0.8x", "$75"],
           ["Connected TV", "1.0x", "0.7x", "$180"],
           ["YouTube Video", "1.6x", "1.0x", "$75"],
           ["Native Ads", "1.8x", "1.2x", "$65"],
           ["SEO / Organic Search", "8.0x", "5.0x", "$35"],
           ["Email Marketing", "9.0x", "6.0x", "$25"],
           ["Content Marketing", "4.0x", "2.5x", "$45"],
           ["Webinars &amp; Events", "5.0x", "3.0x", "$150"],
           ["Influencer", "2.4x", "1.5x", "$85"],
           ["Affiliate", "3.8x", "2.5x", "$50"],
           ["Podcast Sponsorship", "1.5x", "1.0x", "$150"],
           ["Public Relations", "2.0x", "1.2x", "$120"]],
          [2.4, 1.5, 1.5, 1.6]),
    p("Brand-awareness campaigns (objective: Awareness) are evaluated on reach, impressions and video views rather than "
      "ROAS. For these campaigns a blended ROAS below 1.0x is acceptable if reach goals are met.", NOTE),
    PageBreak(),
    p("4. Attribution rules", H1),
    p("The agency uses a <b>position-based (40/20/40)</b> model by default: 40 percent of credit to the first touch, "
      "40 percent to the last touch and 20 percent split across middle touches. Clients with fewer than 500 monthly "
      "conversions use <b>last non-direct click</b> because the volume is too low for multi-touch to be stable."),
    *bullets([
        "Lookback window: 30 days for click-through, 1 day for view-through.",
        "View-through conversions are reported separately and never included in ROAS or CPA.",
        "Email and SEO conversions use a 7-day lookback to avoid over-crediting brand traffic.",
        "Any change to the attribution model requires written client approval and a restatement of the prior 90 days.",
    ]),
    p("5. Reporting cadence", H1),
    table([["Report", "Audience", "Cadence", "Due"],
           ["Daily pacing alert", "Campaign lead", "Daily", "9:00 AM local time"],
           ["Weekly performance snapshot", "Account manager and client marketing lead", "Weekly", "Tuesday 12:00 PM"],
           ["Monthly business review", "Client executive sponsor", "Monthly", "Fifth business day"],
           ["Quarterly strategy review", "Client leadership and agency account director", "Quarterly", "Within 15 days of quarter end"]],
          [2.1, 2.4, 1.1, 1.4]),
    p("6. Budget pacing", H1),
    p("Pacing is spend to date divided by the expected spend to date on a straight-line plan. Healthy pacing is between "
      "90 and 110 percent. Under-pacing below 85 percent for three consecutive days requires a root-cause note in the "
      "weekly snapshot. Over-pacing above 115 percent requires the campaign lead to pause or reduce bids the same day "
      "and notify the account manager."),
    p("Budget reallocation between channels within a campaign may be made by the campaign lead up to 15 percent of the "
      "campaign budget. Moves above 15 percent require account director approval; moves above 30 percent require "
      "written client approval."),
    PageBreak(),
    p("7. Optimization and escalation", H1),
    p("7.1 Optimization triggers", H2),
    *bullets([
        "ROAS below the channel floor for two consecutive weeks: run a creative, audience and bid review within 5 business days.",
        "CPA more than 25 percent above target for 14 days: reduce spend on the lowest-performing ad groups by 20 percent while tests run.",
        "CTR declining more than 20 percent week over week: refresh creative.",
    ]),
    p("7.2 Escalation path", H2),
    table([["Condition", "Escalate to", "Within"],
           ["Campaign ROAS below floor for 4 weeks", "Account Director", "2 business days"],
           ["Client-wide ROAS below 2.0x for a month", "VP of Client Services", "3 business days"],
           ["Tracking outage affecting more than 24 hours of data", "Analytics Lead and Account Manager", "Same day"],
           ["Spend anomaly above 25 percent of daily budget", "Campaign Lead and Finance", "Same day"]],
          [3.2, 2.3, 1.5]),
    p("8. Client tiers and measurement depth", H1),
    table([["Tier", "Annual contract value", "Measurement package"],
           ["Strategic", "$900,000 and above", "Custom dashboard, incrementality testing each quarter, weekly executive notes"],
           ["Growth", "$350,000 to $899,999", "Standard dashboard, one incrementality test per year, monthly business review"],
           ["Core", "Below $350,000", "Standard dashboard and monthly summary report"]],
          [1.2, 2.0, 3.8]),
    p("9. Worked example", H1),
    p("A Growth-tier healthcare client spends $48,000 on Paid Search in a month and generates $196,800 in attributed "
      "revenue and 800 conversions. ROAS is 196,800 / 48,000 = 4.1x, which is below the 4.5x target but above the 3.0x "
      "floor, so the campaign is <b>on watch</b>. CPA is 48,000 / 800 = $60, equal to target. The campaign lead should "
      "review search term and landing page performance at the next weekly snapshot."),
]
build("min_campaign_measurement_kpi_playbook.pdf", "Campaign Measurement & KPI Playbook", "MIN-MKT-021", s1)

# ---------------------------------------------------------------- DOC 2
s2 = [
    p("Client Onboarding &amp; Brand Governance Guide", TITLE),
    p("Document MIN-OPS-014 &middot; Version 3.1 &middot; Effective January 1, 2026", SUB),
    p(BANNER, NOTE),
    p("1. Purpose", H1),
    p("This guide describes how the agency onboards new clients, assigns teams, governs brand assets and approves "
      "creative. It sets service-level agreements (SLAs) by client tier so that every account receives a predictable "
      "level of service."),
    p("2. Onboarding timeline", H1),
    table([["Phase", "Activities", "Owner", "Target duration"],
           ["1. Kickoff", "Contract review, stakeholder map, goals and KPI alignment", "Account Director", "Days 1-5"],
           ["2. Access and tracking", "Ad account access, analytics and tag audit, CRM and consent setup", "Marketing Technologist", "Days 3-12"],
           ["3. Strategy", "Audience research, channel plan, measurement plan sign-off", "Brand Strategist", "Days 5-18"],
           ["4. Creative and build", "Messaging, creative concepts, landing experience builds", "Creative Director", "Days 10-30"],
           ["5. Launch", "QA, pre-launch checklist, go-live approval", "Campaign Lead", "Days 25-35"],
           ["6. Optimization", "First 30-day performance review and tuning", "Paid Media Manager", "Days 35-65"]],
          [1.3, 3.0, 1.5, 1.2]),
    p("A new client is considered fully onboarded when ad accounts, tracking and the signed measurement plan are in "
      "place and the first campaign has launched. The goal is to reach this state within 35 days.", NOTE),
    p("3. Service-level agreements by tier", H1),
    table([["Service", "Strategic", "Growth", "Core"],
           ["First response to client request", "2 business hours", "4 business hours", "1 business day"],
           ["Campaign change turnaround", "Same day", "1 business day", "2 business days"],
           ["Creative first-round turnaround", "3 business days", "5 business days", "7 business days"],
           ["Dedicated account lead", "Account Director plus Account Manager", "Account Manager", "Shared Account Manager"],
           ["Strategy cadence", "Weekly", "Biweekly", "Monthly"],
           ["Executive business review", "Quarterly, on site", "Quarterly, virtual", "Twice a year"]],
          [2.4, 1.7, 1.5, 1.4]),
    PageBreak(),
    p("4. Brand governance", H1),
    p("4.1 Brand asset management", H2),
    *bullets([
        "Each client has a single approved brand kit (logos, color, typography, tone of voice) stored in the shared asset library.",
        "Only assets marked <b>Approved</b> may be used in live campaigns. Draft and expired assets are blocked from ad platform upload.",
        "Logos and photography licenses are reviewed every 12 months; expiring licenses trigger a notice 60 days before the end date.",
    ]),
    p("4.2 Brand safety", H2),
    p("Paid placements must exclude content categories on the client's block list. Standard exclusions include adult "
      "content, hate speech, graphic violence and illegal activity. Regulated industries (Healthcare &amp; Life "
      "Sciences, Financial Services) add category-specific exclusions and require pre-approved claims language."),
    p("4.3 Regulated claims", H2),
    p("Healthcare and financial claims must be traceable to an approved source document held by the client's legal or "
      "compliance team. Creative containing a performance or efficacy claim cannot go live without a compliance "
      "approval record attached to the creative ticket."),
    p("5. Creative approval workflow", H1),
    table([["Step", "Reviewer", "Standard time"],
           ["1. Internal creative review", "Creative Director", "1 business day"],
           ["2. Strategy and brand review", "Brand Strategist", "1 business day"],
           ["3. Compliance review (regulated clients)", "Client compliance contact", "Up to 3 business days"],
           ["4. Client final approval", "Client marketing lead", "Up to 2 business days"],
           ["5. Trafficking and QA", "Paid Media Manager", "1 business day"]],
          [3.0, 2.4, 1.6]),
    p("Urgent requests may skip step 2 with Account Director approval. Skipping compliance review for a regulated "
      "client is never permitted.", NOTE),
    PageBreak(),
    p("6. Data privacy and consent", H1),
    *bullets([
        "Client customer data is shared only through approved, access-controlled platforms. Spreadsheets of personal data must not be emailed.",
        "Consent signals are honored on every site and in every audience upload; opted-out records are suppressed before activation.",
        "Personal data is retained only for the life of the engagement plus 90 days, then deleted.",
        "A suspected data incident must be reported to the Security Lead within 1 hour.",
    ]),
    p("7. Offboarding", H1),
    p("When an engagement ends the agency transfers ad account ownership, analytics access and creative source files "
      "within 15 business days, revokes all staff access within 2 business days, and delivers a final performance "
      "report within 30 days."),
    p("8. Roles", H1),
    table([["Role", "Responsibilities"],
           ["Account Director", "Owns the client relationship, strategy and commercial outcomes; approves large budget moves"],
           ["Account Manager", "Day-to-day contact, reporting cadence, SLA tracking"],
           ["Campaign Lead", "Owns campaign execution, pacing and optimization"],
           ["Marketing Technologist", "Tracking, tagging, CRM and platform integrations"],
           ["Creative Director", "Creative quality and brand consistency"],
           ["Data Analyst", "Measurement plan, dashboards and incrementality studies"]],
          [2.0, 5.0]),
]
build("min_client_onboarding_brand_governance.pdf", "Client Onboarding & Brand Governance Guide", "MIN-OPS-014", s2)
print("built")
