/*******************************************************************************
  MIN ASSISTANT: One-Click Deployment (teardown + rebuild from GitHub)
  Runs 99_teardown, then scripts 01 -> 10. The SPCS app (script 11) is deployed
  separately because it needs a Docker image pushed to the image repository.
*******************************************************************************/
USE ROLE ACCOUNTADMIN;

CREATE API INTEGRATION IF NOT EXISTS GIT_HUB_INTEGRATION
  API_PROVIDER = git_https_api
  API_ALLOWED_PREFIXES = ('https://github.com/')
  ENABLED = TRUE;

CREATE WAREHOUSE IF NOT EXISTS MIN_WH WAREHOUSE_SIZE = 'XSMALL' AUTO_SUSPEND = 30 AUTO_RESUME = TRUE INITIALLY_SUSPENDED = TRUE;
USE WAREHOUSE MIN_WH;

CREATE DATABASE IF NOT EXISTS MIN_DEPLOY;
CREATE SCHEMA IF NOT EXISTS MIN_DEPLOY.GIT;
CREATE OR REPLACE GIT REPOSITORY MIN_DEPLOY.GIT.C_MIN_REPO
  API_INTEGRATION = GIT_HUB_INTEGRATION
  ORIGIN = 'https://github.com/sfc-gh-timjones/c_min';
ALTER GIT REPOSITORY MIN_DEPLOY.GIT.C_MIN_REPO FETCH;

EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/99_teardown.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/01_database_and_schema.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/02_create_tables.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/03_reference_dimensions.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/04_generate_people_and_clients_faker.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/05_generate_campaigns_and_facts.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/06_create_views.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/07_create_semantic_view.sql;

-- PDFs come straight from the Git repo (no manual PUT)
CREATE STAGE IF NOT EXISTS CUSTOMER_DEMOS.MIN.MIN_DOCS_STAGE DIRECTORY = (ENABLE = TRUE) ENCRYPTION = (TYPE = 'SNOWFLAKE_SSE');
COPY FILES INTO @CUSTOMER_DEMOS.MIN.MIN_DOCS_STAGE/ FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/pdfs/ PATTERN = '.*[.]pdf$';
ALTER STAGE CUSTOMER_DEMOS.MIN.MIN_DOCS_STAGE REFRESH;

EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/08_create_cortex_search.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/09_create_email_proc.sql;
EXECUTE IMMEDIATE FROM @MIN_DEPLOY.GIT.C_MIN_REPO/branches/main/sql/10_create_agent.sql;

DROP DATABASE IF EXISTS MIN_DEPLOY;
SELECT 'MIN demo deployed. Open Snowflake Intelligence -> MIN Assistant.' AS status;
