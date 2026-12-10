import { NextRequest, NextResponse } from "next/server";
import { sfQuery } from "@/lib/snowflake";
import { Where } from "@/lib/filterSql";

// Client 360: ranked client list; with ?client=<name> also monthly trend and channel mix for that client
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const list = (k: string) => (sp.get(k) ? sp.get(k)!.split("|").filter(Boolean).slice(0, 100) : []);
    const w = new Where().in("INDUSTRY", list("industries")).in("TIER", list("tiers"));
    const clients = await sfQuery(
      `SELECT CLIENT_ID, CLIENT_NAME, INDUSTRY, TIER, REGION, CLIENT_SINCE, ACCOUNT_LEAD, ANNUAL_CONTRACT_VALUE, CAMPAIGNS, SPEND, REVENUE, ROAS,
              SPEND_L90, REVENUE_L90, SPEND_P90, REVENUE_P90, CONVERSIONS, LEADS
       FROM VW_CLIENT_360 ${w.sql()} ORDER BY REVENUE DESC NULLS LAST LIMIT 150`, w.binds);

    const client = sp.get("client");
    let trend: unknown[] = [], mix: unknown[] = [];
    if (client) {
      [trend, mix] = await Promise.all([
        sfQuery(`SELECT TO_CHAR(d.MONTH_START,'YYYY-MM') AS MONTH, SUM(f.SPEND) SPEND, SUM(f.REVENUE) REVENUE
                 FROM FACT_CAMPAIGN_PERFORMANCE f JOIN DIM_DATE d ON d.DATE_ID = f.DATE_ID JOIN DIM_CLIENT c ON c.CLIENT_ID = f.CLIENT_ID
                 WHERE c.CLIENT_NAME = ? GROUP BY 1 ORDER BY 1`, [client]),
        sfQuery(`SELECT ch.CHANNEL_NAME, SUM(f.SPEND) SPEND, SUM(f.REVENUE) REVENUE
                 FROM FACT_CAMPAIGN_PERFORMANCE f JOIN DIM_CHANNEL ch ON ch.CHANNEL_ID = f.CHANNEL_ID JOIN DIM_CLIENT c ON c.CLIENT_ID = f.CLIENT_ID
                 WHERE c.CLIENT_NAME = ? GROUP BY 1 ORDER BY SUM(f.SPEND) DESC`, [client]),
      ]);
    }
    return NextResponse.json({ clients, trend, mix });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
