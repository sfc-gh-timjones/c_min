-- 04: Faker/numpy proc for DIM_TEAM_MEMBER (120) and DIM_CLIENT (150)
USE ROLE ACCOUNTADMIN; USE WAREHOUSE MIN_WH; USE SCHEMA CUSTOMER_DEMOS.MIN;

CREATE OR REPLACE PROCEDURE MIN_LOAD_PEOPLE_CLIENTS()
RETURNS VARCHAR
LANGUAGE PYTHON
RUNTIME_VERSION = '3.11'
PACKAGES = ('snowflake-snowpark-python', 'faker', 'numpy', 'pandas')
HANDLER = 'run'
AS
$$
import numpy as np, pandas as pd
from datetime import date, timedelta
from faker import Faker

def run(session):
    fake = Faker('en_US'); Faker.seed(42); rng = np.random.default_rng(42)
    today = date.today()

    roles = [('Account Director','Client Services'),('Account Manager','Client Services'),
             ('Paid Media Manager','Performance Marketing'),('SEO Strategist','Performance Marketing'),
             ('Content Strategist','Content & Creative'),('Creative Director','Content & Creative'),
             ('UX Designer','Experience Design'),('Front-End Developer','Technology'),
             ('Marketing Technologist','Technology'),('Data Analyst','Analytics & Insights'),
             ('Brand Strategist','Strategy'),('Project Manager','Operations')]
    role_w = np.array([6,12,14,8,10,6,9,10,8,9,5,13], dtype=float); role_w /= role_w.sum()
    offices = ['Los Angeles','New York','Austin','Chicago','Remote']
    office_w = [0.35,0.2,0.15,0.1,0.2]
    rows = []
    for i in range(1, 121):
        r = roles[rng.choice(len(roles), p=role_w)]
        name = fake.name()
        email = name.lower().replace(' ','.').replace("'",'') + str(i) + '@example-agency.com'
        hire = today - timedelta(days=int(rng.exponential(900)) + 30)
        rows.append((i, name, email, r[0], r[1], str(rng.choice(offices, p=office_w)), hire))
    team = pd.DataFrame(rows, columns=['TEAM_MEMBER_ID','FULL_NAME','EMAIL','ROLE','DEPARTMENT','OFFICE','HIRE_DATE'])
    session.write_pandas(team, 'DIM_TEAM_MEMBER', overwrite=False, auto_create_table=False)

    leads = [i for i in range(1, 121) if rows[i-1][3] in ('Account Director','Account Manager')]
    industries = ['Healthcare & Life Sciences','B2B Technology','Higher Education','Financial Services',
                  'Consumer Goods','Nonprofit','Travel & Hospitality','Manufacturing','Energy & Utilities','Real Estate']
    ind_w = np.array([16,18,10,10,12,8,8,7,6,5], dtype=float); ind_w /= ind_w.sum()
    regions = ['West','Southwest','Midwest','Northeast','Southeast']
    crow = []
    for i in range(1, 151):
        roll = rng.uniform(0, 100)
        tier, acv = (('Strategic', rng.uniform(900000, 3500000)) if roll < 12 else
                     ('Growth', rng.uniform(350000, 900000)) if roll < 45 else
                     ('Core', rng.uniform(90000, 350000)))
        since = today - timedelta(days=int(rng.exponential(700)) + 60)
        crow.append((i, fake.company().replace(',', '') + ' ' + str(i), str(rng.choice(industries, p=ind_w)),
                     tier, str(rng.choice(regions)), round(float(acv), 2), since, int(rng.choice(leads))))
    cl = pd.DataFrame(crow, columns=['CLIENT_ID','CLIENT_NAME','INDUSTRY','TIER','REGION',
                                     'ANNUAL_CONTRACT_VALUE','CLIENT_SINCE','ACCOUNT_LEAD_ID'])
    session.write_pandas(cl, 'DIM_CLIENT', overwrite=False, auto_create_table=False)
    return 'Loaded 120 team members and 150 clients'
$$;

CALL MIN_LOAD_PEOPLE_CLIENTS();
DROP PROCEDURE MIN_LOAD_PEOPLE_CLIENTS();
