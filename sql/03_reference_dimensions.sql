-- 03: reference dimensions (DIM_DATE, DIM_CHANNEL)
USE ROLE ACCOUNTADMIN; USE WAREHOUSE MIN_WH; USE SCHEMA CUSTOMER_DEMOS.MIN;

INSERT INTO DIM_DATE
SELECT TO_NUMBER(TO_CHAR(d,'YYYYMMDD')), d, YEAR(d), 'Q'||QUARTER(d), MONTH(d), MONTHNAME(d),
       DATE_TRUNC('month',d), DATE_TRUNC('week',d), DAYNAME(d), DAYOFWEEKISO(d) >= 6
FROM (SELECT DATEADD('day', SEQ4(), DATEADD('day', -760, CURRENT_DATE())) AS d FROM TABLE(GENERATOR(ROWCOUNT => 761)));

INSERT INTO DIM_CHANNEL VALUES
 (1,'Paid Search','Paid Media',28.00,0.0450,0.0104,270.00),
 (2,'Paid Social','Paid Media',11.00,0.0120,0.0167,176.00),
 (3,'Programmatic Display','Paid Media',4.50,0.0030,0.0214,84.00),
 (4,'Connected TV','Paid Media',24.00,0.0040,0.0333,180.00),
 (5,'Retargeting','Paid Media',9.00,0.0090,0.0250,240.00),
 (6,'Native Ads','Paid Media',6.50,0.0060,0.0167,117.00),
 (7,'YouTube Video','Paid Media',9.50,0.0080,0.0158,120.00),
 (8,'SEO / Organic Search','Owned Media',3.00,0.0320,0.0027,280.00),
 (9,'Email Marketing','Owned Media',2.00,0.0250,0.0032,225.00),
 (10,'Content Marketing','Owned Media',5.00,0.0150,0.0074,180.00),
 (11,'Webinars & Events','Owned Media',14.00,0.0400,0.0023,750.00),
 (12,'Influencer','Earned Media',16.00,0.0140,0.0134,204.00),
 (13,'Affiliate','Earned Media',7.00,0.0110,0.0127,190.00),
 (14,'Podcast Sponsorship','Earned Media',18.00,0.0040,0.0300,225.00),
 (15,'Public Relations','Earned Media',8.00,0.0050,0.0133,240.00);
