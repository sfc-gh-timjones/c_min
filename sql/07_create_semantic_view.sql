-- 07: SEMANTIC VIEW + VERIFIED QUERIES (semantic names = physical column names, VQR-safe)
USE ROLE ACCOUNTADMIN; USE WAREHOUSE MIN_WH; USE SCHEMA CUSTOMER_DEMOS.MIN;

CREATE OR REPLACE SEMANTIC VIEW CUSTOMER_DEMOS.MIN.MIN_SEMANTIC_VIEW
  TABLES (
    perf AS CUSTOMER_DEMOS.MIN.FACT_CAMPAIGN_PERFORMANCE PRIMARY KEY (PERFORMANCE_ID)
      COMMENT = 'Daily campaign performance by channel: impressions, clicks, spend, leads, conversions, revenue',
    clients AS CUSTOMER_DEMOS.MIN.DIM_CLIENT PRIMARY KEY (CLIENT_ID)
      COMMENT = 'Agency clients with industry, tier, region and contract value',
    campaigns AS CUSTOMER_DEMOS.MIN.DIM_CAMPAIGN PRIMARY KEY (CAMPAIGN_ID)
      COMMENT = 'Campaigns with service line, objective, status, dates and budget',
    channels AS CUSTOMER_DEMOS.MIN.DIM_CHANNEL PRIMARY KEY (CHANNEL_ID)
      COMMENT = 'Marketing channels (paid, owned, earned)',
    dates AS CUSTOMER_DEMOS.MIN.DIM_DATE PRIMARY KEY (DATE_ID)
      COMMENT = 'Calendar dimension',
    team AS CUSTOMER_DEMOS.MIN.DIM_TEAM_MEMBER PRIMARY KEY (TEAM_MEMBER_ID)
      COMMENT = 'Agency team members who lead the campaigns'
  )
  RELATIONSHIPS (
    perf_to_clients   AS perf (CLIENT_ID) REFERENCES clients,
    perf_to_campaigns AS perf (CAMPAIGN_ID) REFERENCES campaigns,
    perf_to_channels  AS perf (CHANNEL_ID) REFERENCES channels,
    perf_to_dates     AS perf (DATE_ID) REFERENCES dates,
    perf_to_team      AS perf (TEAM_MEMBER_ID) REFERENCES team
  )
  FACTS (
    perf.IMPRESSIONS AS IMPRESSIONS,
    perf.CLICKS AS CLICKS,
    perf.SPEND AS SPEND COMMENT = 'Media spend in USD',
    perf.LEADS AS LEADS,
    perf.CONVERSIONS AS CONVERSIONS,
    perf.REVENUE AS REVENUE COMMENT = 'Client revenue attributed to the campaign in USD',
    perf.VIDEO_VIEWS AS VIDEO_VIEWS,
    clients.ANNUAL_CONTRACT_VALUE AS ANNUAL_CONTRACT_VALUE,
    campaigns.BUDGET AS BUDGET
  )
  DIMENSIONS (
    perf.DATE_ID AS DATE_ID COMMENT = 'Foreign key to DIM_DATE',
    perf.CLIENT_ID AS CLIENT_ID COMMENT = 'Foreign key to DIM_CLIENT',
    perf.CAMPAIGN_ID AS CAMPAIGN_ID COMMENT = 'Foreign key to DIM_CAMPAIGN',
    perf.CHANNEL_ID AS CHANNEL_ID COMMENT = 'Foreign key to DIM_CHANNEL',
    perf.TEAM_MEMBER_ID AS TEAM_MEMBER_ID COMMENT = 'Foreign key to DIM_TEAM_MEMBER',
    clients.strategic_clients LABELS = (FILTER) AS clients.TIER = 'Strategic'
      COMMENT = 'Named filter: Strategic tier clients only',
    campaigns.active_campaigns LABELS = (FILTER) AS campaigns.STATUS = 'Active'
      COMMENT = 'Named filter: campaigns that are currently active',
    clients.CLIENT_NAME AS CLIENT_NAME,
    clients.INDUSTRY AS INDUSTRY,
    clients.TIER AS TIER COMMENT = 'Strategic | Growth | Core',
    clients.REGION AS REGION,
    clients.CLIENT_SINCE AS CLIENT_SINCE,
    campaigns.CAMPAIGN_NAME AS CAMPAIGN_NAME,
    campaigns.SERVICE_LINE AS SERVICE_LINE COMMENT = 'Agency service line delivering the campaign',
    campaigns.OBJECTIVE AS OBJECTIVE COMMENT = 'Awareness | Lead Generation | Conversion | Retention',
    campaigns.STATUS AS STATUS COMMENT = 'Active | Completed',
    campaigns.START_DATE AS START_DATE,
    campaigns.END_DATE AS END_DATE,
    channels.CHANNEL_NAME AS CHANNEL_NAME,
    channels.CHANNEL_GROUP AS CHANNEL_GROUP COMMENT = 'Paid Media | Owned Media | Earned Media',
    dates.CALENDAR_DATE AS CALENDAR_DATE,
    dates.YEAR AS YEAR,
    dates.QUARTER AS QUARTER,
    dates.MONTH_NAME AS MONTH_NAME,
    dates.MONTH_START AS MONTH_START,
    team.FULL_NAME AS FULL_NAME COMMENT = 'Campaign lead name',
    team.ROLE AS ROLE,
    team.DEPARTMENT AS DEPARTMENT,
    team.OFFICE AS OFFICE
  )
  METRICS (
    perf.total_spend AS SUM(perf.SPEND),
    perf.total_revenue AS SUM(perf.REVENUE),
    perf.total_impressions AS SUM(perf.IMPRESSIONS),
    perf.total_clicks AS SUM(perf.CLICKS),
    perf.total_leads AS SUM(perf.LEADS),
    perf.total_conversions AS SUM(perf.CONVERSIONS),
    perf.roas AS SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) COMMENT = 'Return on ad spend = revenue / spend',
    perf.cpa AS SUM(perf.SPEND) / NULLIF(SUM(perf.CONVERSIONS), 0) COMMENT = 'Cost per acquisition = spend / conversions',
    perf.cost_per_lead AS SUM(perf.SPEND) / NULLIF(SUM(perf.LEADS), 0),
    perf.ctr AS SUM(perf.CLICKS) / NULLIF(SUM(perf.IMPRESSIONS), 0) COMMENT = 'Click-through rate',
    perf.conversion_rate AS SUM(perf.CONVERSIONS) / NULLIF(SUM(perf.CLICKS), 0)
  )
  AI_SQL_GENERATION 'Synthetic demo data for a digital marketing agency. Money is USD. ROAS = revenue / spend; CPA = spend / conversions; CTR = clicks / impressions. Always compute ratios from summed numerators and denominators, never average row-level ratios. Data covers roughly the last 24 months through today. Client names are synthetic; use ILIKE for partial client names. Use CHANNEL_GROUP for paid/owned/earned rollups and SERVICE_LINE for agency service lines.'
  AI_QUESTION_CATEGORIZATION 'Questions about KPI definitions, attribution rules, reporting cadence, onboarding, SLAs, approvals and brand governance are answered from documents, not this semantic view.'
  AI_VERIFIED_QUERIES (
    roas_by_channel AS (
      QUESTION 'What is our ROAS and CPA by channel?'
      SQL 'SELECT channels.CHANNEL_NAME, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS, SUM(perf.SPEND) / NULLIF(SUM(perf.CONVERSIONS), 0) AS CPA FROM perf JOIN channels ON perf.CHANNEL_ID = channels.CHANNEL_ID GROUP BY channels.CHANNEL_NAME ORDER BY ROAS DESC'
      ONBOARDING_QUESTION TRUE
    ),
    top_clients_by_revenue AS (
      QUESTION 'Who are our top 10 clients by revenue generated?'
      SQL 'SELECT clients.CLIENT_NAME, clients.INDUSTRY, clients.TIER, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS FROM perf JOIN clients ON perf.CLIENT_ID = clients.CLIENT_ID GROUP BY clients.CLIENT_NAME, clients.INDUSTRY, clients.TIER ORDER BY TOTAL_REVENUE DESC LIMIT 10'
      ONBOARDING_QUESTION TRUE
    ),
    monthly_spend_revenue AS (
      QUESTION 'How have spend and revenue trended by month over the last 12 months?'
      SQL 'SELECT dates.MONTH_START, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS FROM perf JOIN dates ON perf.DATE_ID = dates.DATE_ID WHERE dates.MONTH_START >= DATEADD(''month'', -12, DATE_TRUNC(''month'', CURRENT_DATE())) GROUP BY dates.MONTH_START ORDER BY dates.MONTH_START'
      ONBOARDING_QUESTION TRUE
    ),
    performance_by_industry AS (
      QUESTION 'Which client industries deliver the best ROAS?'
      SQL 'SELECT clients.INDUSTRY, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS, SUM(perf.SPEND) / NULLIF(SUM(perf.CONVERSIONS), 0) AS CPA FROM perf JOIN clients ON perf.CLIENT_ID = clients.CLIENT_ID GROUP BY clients.INDUSTRY ORDER BY ROAS DESC'
    ),
    performance_by_service_line AS (
      QUESTION 'How does each agency service line perform on spend, revenue and ROAS?'
      SQL 'SELECT campaigns.SERVICE_LINE, COUNT(DISTINCT campaigns.CAMPAIGN_ID) AS CAMPAIGNS, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS FROM perf JOIN campaigns ON perf.CAMPAIGN_ID = campaigns.CAMPAIGN_ID GROUP BY campaigns.SERVICE_LINE ORDER BY TOTAL_REVENUE DESC'
    ),
    paid_owned_earned AS (
      QUESTION 'Compare paid, owned and earned media performance.'
      SQL 'SELECT channels.CHANNEL_GROUP, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS, SUM(perf.CLICKS) / NULLIF(SUM(perf.IMPRESSIONS), 0) AS CTR FROM perf JOIN channels ON perf.CHANNEL_ID = channels.CHANNEL_ID GROUP BY channels.CHANNEL_GROUP ORDER BY ROAS DESC'
    ),
    low_roas_active_campaigns AS (
      QUESTION 'Which active campaigns have a ROAS below 2?'
      SQL 'SELECT campaigns.CAMPAIGN_NAME, clients.CLIENT_NAME, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS FROM perf JOIN campaigns ON perf.CAMPAIGN_ID = campaigns.CAMPAIGN_ID JOIN clients ON perf.CLIENT_ID = clients.CLIENT_ID WHERE campaigns.STATUS = ''Active'' GROUP BY campaigns.CAMPAIGN_NAME, clients.CLIENT_NAME HAVING SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) < 2 ORDER BY TOTAL_SPEND DESC LIMIT 25'
    ),
    team_lead_performance AS (
      QUESTION 'Which campaign leads manage the highest revenue?'
      SQL 'SELECT team.FULL_NAME, team.ROLE, team.OFFICE, COUNT(DISTINCT perf.CAMPAIGN_ID) AS CAMPAIGNS, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS FROM perf JOIN team ON perf.TEAM_MEMBER_ID = team.TEAM_MEMBER_ID GROUP BY team.FULL_NAME, team.ROLE, team.OFFICE ORDER BY TOTAL_REVENUE DESC LIMIT 10'
    ),
    quarterly_by_tier AS (
      QUESTION 'Show quarterly revenue by client tier.'
      SQL 'SELECT dates.YEAR, dates.QUARTER, clients.TIER, SUM(perf.REVENUE) AS TOTAL_REVENUE, SUM(perf.SPEND) AS TOTAL_SPEND FROM perf JOIN dates ON perf.DATE_ID = dates.DATE_ID JOIN clients ON perf.CLIENT_ID = clients.CLIENT_ID GROUP BY dates.YEAR, dates.QUARTER, clients.TIER ORDER BY dates.YEAR, dates.QUARTER, clients.TIER'
    ),
    objective_performance AS (
      QUESTION 'How do campaigns perform by objective?'
      SQL 'SELECT campaigns.OBJECTIVE, COUNT(DISTINCT campaigns.CAMPAIGN_ID) AS CAMPAIGNS, SUM(perf.SPEND) AS TOTAL_SPEND, SUM(perf.LEADS) AS TOTAL_LEADS, SUM(perf.CONVERSIONS) AS TOTAL_CONVERSIONS, SUM(perf.REVENUE) / NULLIF(SUM(perf.SPEND), 0) AS ROAS FROM perf JOIN campaigns ON perf.CAMPAIGN_ID = campaigns.CAMPAIGN_ID GROUP BY campaigns.OBJECTIVE ORDER BY TOTAL_SPEND DESC'
    )
  );
