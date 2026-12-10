-- 11: SPCS DEPLOYMENT (image repository, compute pool, service)
-- Build + push (from min_si/react-app):
--   docker login <registry_host> -u <user>   (or: snow spcs image-registry login)
--   docker build --platform linux/amd64 -t <repo_url>/min-dashboard:v1 .
--   docker push <repo_url>/min-dashboard:v1
-- The service authenticates with its SPCS session token. Queries run on MIN_WH (XSMALL, 30s auto-suspend).
USE ROLE ACCOUNTADMIN; USE WAREHOUSE MIN_WH; USE SCHEMA CUSTOMER_DEMOS.MIN;

CREATE IMAGE REPOSITORY IF NOT EXISTS CUSTOMER_DEMOS.MIN.MIN_IMAGES;

CREATE COMPUTE POOL IF NOT EXISTS MIN_DEMO_POOL
  MIN_NODES = 1 MAX_NODES = 1 INSTANCE_FAMILY = CPU_X64_XS
  AUTO_RESUME = TRUE AUTO_SUSPEND_SECS = 600
  COMMENT = 'MIN demo app pool (smallest instance family)';

-- Run after the image is pushed:
CREATE SERVICE IF NOT EXISTS CUSTOMER_DEMOS.MIN.MIN_APP_SERVICE
  IN COMPUTE POOL MIN_DEMO_POOL
  FROM SPECIFICATION $$
spec:
  containers:
    - name: min-dashboard
      image: /customer_demos/min/min_images/min-dashboard:v1
      env:
        SF_DATABASE: CUSTOMER_DEMOS
        SF_SCHEMA: MIN
        SF_WAREHOUSE: MIN_WH
        SF_AGENT: MIN_AGENT
      readinessProbe:
        port: 3000
        path: /api/health
      resources:
        requests: { cpu: 0.5, memory: 1Gi }
        limits: { cpu: 1, memory: 2Gi }
  endpoints:
    - name: app
      port: 3000
      public: true
$$
  MIN_INSTANCES = 1 MAX_INSTANCES = 1 QUERY_WAREHOUSE = MIN_WH;
-- SHOW ENDPOINTS IN SERVICE CUSTOMER_DEMOS.MIN.MIN_APP_SERVICE;
-- Cost control: ALTER SERVICE CUSTOMER_DEMOS.MIN.MIN_APP_SERVICE SUSPEND; ALTER COMPUTE POOL MIN_DEMO_POOL SUSPEND;
