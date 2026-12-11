# MIN Marketing Intelligence: Snowflake AI Demo (synthetic)

A Snowflake demo for a digital marketing and brand agency (prefix **MIN**). It has three parts:

1. **AI Functions notebook** (`notebook/min_ai_functions_demo.ipynb`): `AI_COMPLETE`, `AI_CLASSIFY`, `AI_EXTRACT`, `AI_SENTIMENT`, `AI_FILTER`, `AI_AGG`, `AI_SUMMARIZE_AGG`, `AI_TRANSLATE`, `AI_REDACT`, `AI_SIMILARITY`, `AI_PARSE_DOCUMENT` on synthetic agency data.
2. **Cortex Agent** (`MIN_AGENT`, "MIN Assistant") on a gold-layer star schema, two Cortex Search services over PDFs, charts and an email tool. Visible in Snowflake Intelligence.
3. **React app** (`react-app/`) with three dashboards and an agent chat panel on the right, running on Snowpark Container Services.

> All data, people, clients and documents are synthetic. Everything lives in `CUSTOMER_DEMOS.MIN` and runs on the **X-Small** warehouse `MIN_WH` (30 second auto-suspend). The app uses the smallest compute pool family (`CPU_X64_XS`).

## Quick Start

### Step 1: Create a Git API Integration and connect your Workspace

1. In Snowsight go to **Projects > Workspaces** and open a blank SQL file. Run as `ACCOUNTADMIN`:

```sql
USE ROLE ACCOUNTADMIN;
CREATE API INTEGRATION IF NOT EXISTS GIT_HUB_INTEGRATION
  API_PROVIDER = git_https_api
  API_ALLOWED_PREFIXES = ('https://github.com/')
  ENABLED = TRUE;
```

2. In the left file pane click the dropdown next to the workspace name and choose **From Git repository**.
3. Repository URL `https://github.com/sfc-gh-timjones/c_min`, API integration `GIT_HUB_INTEGRATION`, **Public repository**, then **Create**. (If the integration is not listed, log out and back in.)

### Step 2: Deploy the demo environment

| Script | What it does |
|---|---|
| `sql/TEARDOWN_AND_REBUILD.sql` | **Run this.** Tears down existing objects and runs scripts 01 to 10 from the Git repo, including copying the PDFs from the repo into the stage. |

### Step 3: Access the agent

Open **Snowflake Intelligence** in Snowsight and select **MIN Assistant**.

## Project Structure

| Order | Script | Description |
|---|---|---|
| 1 | `sql/01_database_and_schema.sql` | Database, schema, `MIN_WH` (XSMALL, 30s auto-suspend), cross-region Cortex |
| 2 | `sql/02_create_tables.sql` | Star schema: 1 fact + 5 dimensions |
| 3 | `sql/03_reference_dimensions.sql` | `DIM_DATE`, `DIM_CHANNEL` |
| 4 | `sql/04_generate_people_and_clients_faker.sql` | Faker/numpy proc for `DIM_TEAM_MEMBER`, `DIM_CLIENT` (runs before facts so FKs resolve) |
| 5 | `sql/05_generate_campaigns_and_facts.sql` | `DIM_CAMPAIGN` and 1.5M-row `FACT_CAMPAIGN_PERFORMANCE` |
| 6 | `sql/06_create_views.sql` | `VW_MONTHLY_PERFORMANCE`, `VW_CLIENT_360`, `VW_CAMPAIGN_SUMMARY` (used by the app) |
| 7 | `sql/07_create_semantic_view.sql` | `MIN_SEMANTIC_VIEW` with 10 verified queries |
| 8 | `sql/08_create_cortex_search.sql` | Stage, `AI_PARSE_DOCUMENT`, chunking, 2 Cortex Search services |
| 9 | `sql/09_create_email_proc.sql` | `MIN_EMAIL_INTEGRATION` + `MIN_SEND_EMAIL` procedure |
| 10 | `sql/10_create_agent.sql` | `MIN_AGENT`, registered in Snowflake Intelligence |
| 11 | `sql/11_deploy_spcs.sql` | Image repository, `MIN_DEMO_POOL` (CPU_X64_XS), `MIN_APP_SERVICE` |
| | `sql/99_teardown.sql` | Standalone cleanup |

## Data Sources (Simulated)

Gold-layer, consumption-ready data (no ingestion or transformation is demonstrated).

| Source domain | Key tables |
|---|---|
| Ad platforms and analytics (performance) | `FACT_CAMPAIGN_PERFORMANCE` |
| Agency CRM (clients) | `DIM_CLIENT` |
| Project management (campaigns) | `DIM_CAMPAIGN` |
| Media planning (channels) | `DIM_CHANNEL` |
| HR (team) | `DIM_TEAM_MEMBER` |
| Calendar | `DIM_DATE` |

## Agent Tools

| Tool | Type | Purpose |
|---|---|---|
| `CampaignAnalytics` | Cortex Analyst (semantic view) | Spend, revenue, ROAS, CPA, leads by client, campaign, channel, service line, team |
| `MeasurementPlaybookSearch` | Cortex Search | KPI definitions, channel ROAS/CPA targets and floors, attribution, pacing, escalation |
| `BrandGovernanceSearch` | Cortex Search | Onboarding, tier SLAs, brand safety, approvals, privacy |
| `data_to_chart` | Chart | Visualize analyst results |
| `code_execution` | Python sandbox (preview) | Statistics and modeling on Analyst results: forecasts, t-tests, correlation |
| `SendEmail` | Procedure | Sends an HTML email to a verified recipient (`t.jones@snowflake.com`) when the user asks |

## Architecture

```
 Gold star schema (CUSTOMER_DEMOS.MIN)          PDFs (pdfs/)
   FACT_CAMPAIGN_PERFORMANCE + 5 dims            2 documents
            |                                         |
   VW_* views     MIN_SEMANTIC_VIEW        AI_PARSE_DOCUMENT -> chunks
      |                 |                             |
      |           Cortex Analyst         MIN_MEASUREMENT_SEARCH / MIN_GOVERNANCE_SEARCH
      |                 \                            /
      |                  +------ MIN_AGENT ---------+---- MIN_SEND_EMAIL
      |                         |
 React app on SPCS <------------+  (chat panel uses the Agents threads API)
 (MIN_APP_SERVICE, CPU_X64_XS)        Snowflake Intelligence (CoWork UI)
```

## Demo Questions

> **VQR** = Verified Query Representation, a pre-validated SQL query baked into the semantic view. These are the most reliable questions to use in a live demo; the agent answers them via the exact verified SQL rather than generating new SQL on the fly.

### Channel performance
- **VQR:** What is our ROAS and CPA by channel?
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE, CONVERSIONS) + `DIM_CHANNEL` (CHANNEL_NAME)*
- **VQR:** Compare paid, owned and earned media performance.
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE, CLICKS, IMPRESSIONS) + `DIM_CHANNEL` (CHANNEL_GROUP)*
- Which channels are below their ROAS floor per the measurement playbook?
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE) + `DIM_CHANNEL` (CHANNEL_NAME)*
  - *`min_campaign_measurement_kpi_playbook.pdf`, Section 3 Channel benchmarks and targets*

### Clients and campaigns
- **VQR:** Who are our top 10 clients by revenue generated?
  - *`FACT_CAMPAIGN_PERFORMANCE` (REVENUE, SPEND) + `DIM_CLIENT` (CLIENT_NAME, INDUSTRY, TIER)*
- **VQR:** Which active campaigns have a ROAS below 2?
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE) + `DIM_CAMPAIGN` (CAMPAIGN_NAME, STATUS) + `DIM_CLIENT` (CLIENT_NAME)*
- **VQR:** Which client industries deliver the best ROAS?
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE, CONVERSIONS) + `DIM_CLIENT` (INDUSTRY)*
- **VQR:** How do campaigns perform by objective?
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, LEADS, CONVERSIONS) + `DIM_CAMPAIGN` (OBJECTIVE)*

### Trends, service lines and team
- **VQR:** How have spend and revenue trended by month over the last 12 months?
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE) + `DIM_DATE` (MONTH_START)*
- **VQR:** Show quarterly revenue by client tier.
  - *`FACT_CAMPAIGN_PERFORMANCE` (REVENUE, SPEND) + `DIM_DATE` (YEAR, QUARTER) + `DIM_CLIENT` (TIER)*
- **VQR:** How does each agency service line perform on spend, revenue and ROAS?
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE) + `DIM_CAMPAIGN` (SERVICE_LINE)*
- **VQR:** Which campaign leads manage the highest revenue?
  - *`FACT_CAMPAIGN_PERFORMANCE` (REVENUE, SPEND) + `DIM_TEAM_MEMBER` (FULL_NAME, ROLE, OFFICE)*

### Documents (Cortex Search)
- What attribution model do we use and what is the lookback window?
  - *`min_campaign_measurement_kpi_playbook.pdf`, Section 4 Attribution rules*
- What should we do if a campaign is under-pacing for three days?
  - *`min_campaign_measurement_kpi_playbook.pdf`, Section 6 Budget pacing*
- What are our SLAs for a Strategic tier client and how long does onboarding take?
  - *`min_client_onboarding_brand_governance.pdf`, Sections 2 and 3*
- What is required before a regulated healthcare creative can go live?
  - *`min_client_onboarding_brand_governance.pdf`, Section 4.3 Regulated claims and Section 5*

### Advanced analytics (code execution)
- Fit a trend line to monthly revenue and forecast the next 3 months.
  - *`FACT_CAMPAIGN_PERFORMANCE` (REVENUE) + `DIM_DATE` (MONTH_START), then Python sandbox*
- Is the difference in daily ROAS between Paid Search and Paid Social statistically significant? Run a t-test.
  - *`FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE) + `DIM_CHANNEL` (CHANNEL_NAME) + `DIM_DATE`, then Python sandbox*
- Is there a correlation between client contract value and ROAS? Give me the correlation coefficient.
  - *`DIM_CLIENT` (ANNUAL_CONTRACT_VALUE) + `FACT_CAMPAIGN_PERFORMANCE` (SPEND, REVENUE), then Python sandbox*

### Named filters
- What is the ROAS by channel for our strategic clients? (uses the `strategic_clients` filter)
- Which active campaigns have the lowest ROAS? (uses the `active_campaigns` filter)

### Email
- Email me a summary of our top 5 clients by revenue and how each channel is performing.

## Data Model

```mermaid
erDiagram
    DIM_CLIENT ||--o{ FACT_CAMPAIGN_PERFORMANCE : CLIENT_ID
    DIM_CAMPAIGN ||--o{ FACT_CAMPAIGN_PERFORMANCE : CAMPAIGN_ID
    DIM_CHANNEL ||--o{ FACT_CAMPAIGN_PERFORMANCE : CHANNEL_ID
    DIM_DATE ||--o{ FACT_CAMPAIGN_PERFORMANCE : DATE_ID
    DIM_TEAM_MEMBER ||--o{ FACT_CAMPAIGN_PERFORMANCE : TEAM_MEMBER_ID
    DIM_CLIENT ||--o{ DIM_CAMPAIGN : CLIENT_ID
    DIM_TEAM_MEMBER ||--o{ DIM_CLIENT : ACCOUNT_LEAD_ID
    FACT_CAMPAIGN_PERFORMANCE {
        number PERFORMANCE_ID PK
        number DATE_ID FK
        number CLIENT_ID FK
        number CAMPAIGN_ID FK
        number CHANNEL_ID FK
        number TEAM_MEMBER_ID FK
        number IMPRESSIONS
        number CLICKS
        number SPEND
        number LEADS
        number CONVERSIONS
        number REVENUE
        number VIDEO_VIEWS
    }
    DIM_CLIENT { number CLIENT_ID PK
        string CLIENT_NAME
        string INDUSTRY
        string TIER }
    DIM_CAMPAIGN { number CAMPAIGN_ID PK
        string CAMPAIGN_NAME
        string SERVICE_LINE
        string OBJECTIVE }
    DIM_CHANNEL { number CHANNEL_ID PK
        string CHANNEL_NAME
        string CHANNEL_GROUP }
    DIM_DATE { number DATE_ID PK
        date CALENDAR_DATE }
    DIM_TEAM_MEMBER { number TEAM_MEMBER_ID PK
        string FULL_NAME
        string ROLE }
```

| Table | Source system | Rows |
|---|---|---|
| `FACT_CAMPAIGN_PERFORMANCE` | Ad platforms and analytics | 1,500,000 |
| `DIM_CAMPAIGN` | Project management | 900 |
| `DIM_CLIENT` | Agency CRM | 150 |
| `DIM_TEAM_MEMBER` | HR | 120 |
| `DIM_CHANNEL` | Media planning | 15 |
| `DIM_DATE` | Calendar | 761 |

See `docs/erd.html` for the visual schema diagram.

## AI Functions notebook

`notebook/min_ai_functions_demo.ipynb` creates its own small synthetic tables (`NB_*`) and then runs one section per AI function. It uses `MIN_WH`. Regenerate with `python3 notebook/build_notebook.py`.

## React app

```
cd react-app
docker build --platform linux/amd64 -t <registry>/customer_demos/min/min_images/min-dashboard:v1 .
docker push <registry>/customer_demos/min/min_images/min-dashboard:v1
```

Then run `sql/11_deploy_spcs.sql` and `SHOW ENDPOINTS IN SERVICE CUSTOMER_DEMOS.MIN.MIN_APP_SERVICE;`.
Pause when finished: `ALTER SERVICE CUSTOMER_DEMOS.MIN.MIN_APP_SERVICE SUSPEND; ALTER COMPUTE POOL MIN_DEMO_POOL SUSPEND;`
