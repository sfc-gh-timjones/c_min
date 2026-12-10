-- 05: DIM_CAMPAIGN (900) + FACT_CAMPAIGN_PERFORMANCE (~1.5M daily rows)
USE ROLE ACCOUNTADMIN; USE WAREHOUSE MIN_WH; USE SCHEMA CUSTOMER_DEMOS.MIN;

INSERT INTO DIM_CAMPAIGN
WITH g AS (
  SELECT SEQ4()+1 AS id,
         UNIFORM(1,150,RANDOM()) AS client_id,
         UNIFORM(1,100,RANDOM()) AS sl_roll,
         UNIFORM(1,100,RANDOM()) AS obj_roll,
         UNIFORM(20,650,RANDOM()) AS days_ago,
         UNIFORM(30,200,RANDOM()) AS dur,
         UNIFORM(1,100,RANDOM()) AS bud_roll,
         UNIFORM(1,120,RANDOM()) AS tm
  FROM TABLE(GENERATOR(ROWCOUNT => 900)))
SELECT g.id,
  (CASE WHEN g.obj_roll<=30 THEN 'Awareness' WHEN g.obj_roll<=65 THEN 'Lead Gen' WHEN g.obj_roll<=88 THEN 'Conversion' ELSE 'Retention' END)
    || ' - ' || c.INDUSTRY || ' ' || (CASE WHEN g.sl_roll<=30 THEN 'Performance Sprint' WHEN g.sl_roll<=50 THEN 'Brand Launch'
        WHEN g.sl_roll<=65 THEN 'Content Engine' WHEN g.sl_roll<=78 THEN 'Site Relaunch' WHEN g.sl_roll<=90 THEN 'Lifecycle Program' ELSE 'Analytics Rollout' END)
    || ' #' || g.id,
  g.client_id,
  CASE WHEN g.sl_roll<=30 THEN 'Performance Marketing' WHEN g.sl_roll<=50 THEN 'Brand Strategy' WHEN g.sl_roll<=65 THEN 'Content & SEO'
       WHEN g.sl_roll<=78 THEN 'Web Experience' WHEN g.sl_roll<=90 THEN 'Lifecycle & CRM' ELSE 'Analytics & Insights' END,
  CASE WHEN g.obj_roll<=30 THEN 'Awareness' WHEN g.obj_roll<=65 THEN 'Lead Generation' WHEN g.obj_roll<=88 THEN 'Conversion' ELSE 'Retention' END,
  CASE WHEN DATEADD('day', g.dur-g.days_ago, CURRENT_DATE()) < CURRENT_DATE() THEN 'Completed' ELSE 'Active' END,
  DATEADD('day', -g.days_ago, CURRENT_DATE()),
  DATEADD('day', g.dur-g.days_ago, CURRENT_DATE()),
  ROUND(CASE c.TIER WHEN 'Strategic' THEN UNIFORM(250000,900000,RANDOM()) WHEN 'Growth' THEN UNIFORM(90000,300000,RANDOM())
         ELSE UNIFORM(25000,100000,RANDOM()) END, 0),
  CASE WHEN g.tm <= 120 THEN g.tm END
FROM g JOIN DIM_CLIENT c ON c.CLIENT_ID = g.client_id;

-- Facts: one row per campaign x channel x day. Campaign days are expanded, then channels sampled
-- so metrics correlate with channel benchmarks and client tier.
INSERT INTO FACT_CAMPAIGN_PERFORMANCE
  (DATE_ID, CLIENT_ID, CAMPAIGN_ID, CHANNEL_ID, TEAM_MEMBER_ID, IMPRESSIONS, CLICKS, SPEND, LEADS, CONVERSIONS, REVENUE, VIDEO_VIEWS)
WITH base AS (
  SELECT UNIFORM(1,900,RANDOM()) AS campaign_id,
         UNIFORM(0,1000,RANDOM())/1000.0 AS day_pos,
         UNIFORM(1,100,RANDOM()) AS ch_roll,
         UNIFORM(60,160,RANDOM())/100.0 AS spend_noise,
         UNIFORM(70,130,RANDOM())/100.0 AS n1, UNIFORM(70,130,RANDOM())/100.0 AS n2,
         UNIFORM(70,130,RANDOM())/100.0 AS n3
  FROM TABLE(GENERATOR(ROWCOUNT => 1500000))),
j AS (
  SELECT b.*, c.CLIENT_ID, c.TEAM_MEMBER_ID, c.OBJECTIVE, cl.TIER,
         LEAST(DATEADD('day', FLOOR(b.day_pos * (DATEDIFF('day', c.START_DATE, c.END_DATE))), c.START_DATE), CURRENT_DATE()) AS d,
         -- channel mix skewed toward paid search/social/email/SEO
         CASE WHEN ch_roll<=18 THEN 1 WHEN ch_roll<=34 THEN 2 WHEN ch_roll<=40 THEN 3 WHEN ch_roll<=44 THEN 4
              WHEN ch_roll<=50 THEN 5 WHEN ch_roll<=54 THEN 6 WHEN ch_roll<=59 THEN 7 WHEN ch_roll<=72 THEN 8
              WHEN ch_roll<=82 THEN 9 WHEN ch_roll<=88 THEN 10 WHEN ch_roll<=91 THEN 11 WHEN ch_roll<=94 THEN 12
              WHEN ch_roll<=97 THEN 13 WHEN ch_roll<=99 THEN 14 ELSE 15 END AS channel_id
  FROM base b JOIN DIM_CAMPAIGN c ON c.CAMPAIGN_ID = b.campaign_id JOIN DIM_CLIENT cl ON cl.CLIENT_ID = c.CLIENT_ID),
m AS (
  SELECT j.*, (0.3 + POWER(MOD(ABS(HASH(j.campaign_id)),150)/100.0, 1.25)) AS mult, ch.BASE_CPM, ch.BASE_CTR, ch.BASE_CVR, ch.REVENUE_PER_CONVERSION,
         ROUND((CASE j.TIER WHEN 'Strategic' THEN 150 WHEN 'Growth' THEN 60 ELSE 25 END) * j.spend_noise
               * (CASE WHEN j.OBJECTIVE='Awareness' THEN 1.3 ELSE 1.0 END), 2) AS spend
  FROM j JOIN DIM_CHANNEL ch ON ch.CHANNEL_ID = j.channel_id)
SELECT TO_NUMBER(TO_CHAR(d,'YYYYMMDD')), CLIENT_ID, campaign_id, channel_id, TEAM_MEMBER_ID,
       ROUND(spend / NULLIF(BASE_CPM,0) * 1000 * n1) AS impressions,
       ROUND(spend / BASE_CPM * 1000 * n1 * BASE_CTR * n2) AS clicks,
       spend,
       ROUND(spend / BASE_CPM * 1000 * n1 * BASE_CTR * n2 * BASE_CVR * n3 * mult * 1.6) AS leads,
       ROUND(spend / BASE_CPM * 1000 * n1 * BASE_CTR * n2 * BASE_CVR * n3 * mult) AS conversions,
       ROUND(spend / BASE_CPM * 1000 * n1 * BASE_CTR * n2 * BASE_CVR * n3 * mult * REVENUE_PER_CONVERSION * (CASE TIER WHEN 'Strategic' THEN 1.25 WHEN 'Growth' THEN 1.0 ELSE 0.85 END), 2) AS revenue,
       CASE WHEN channel_id IN (4,7) THEN ROUND(spend / BASE_CPM * 1000 * n1 * 0.35) ELSE 0 END AS video_views
FROM m;
