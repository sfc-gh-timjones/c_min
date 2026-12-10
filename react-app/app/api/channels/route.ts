import { NextRequest, NextResponse } from "next/server";
import { sfQuery } from "@/lib/snowflake";
import { parseFilters, perfWhere, Where } from "@/lib/filterSql";

// Channel performance (with playbook ROAS targets) + campaign list
const TARGET_ROAS: Record<string, number> = {
  "Paid Search": 4.5, "Paid Social": 3.2, "Retargeting": 6.0, "Programmatic Display": 1.2, "Connected TV": 1.0,
  "YouTube Video": 1.6, "Native Ads": 1.8, "SEO / Organic Search": 8.0, "Email Marketing": 9.0, "Content Marketing": 4.0,
  "Webinars & Events": 5.0, "Influencer": 2.4, "Affiliate": 3.8, "Podcast Sponsorship": 1.5, "Public Relations": 2.0,
};
const FLOOR_ROAS: Record<string, number> = {
  "Paid Search": 3.0, "Paid Social": 2.0, "Retargeting": 4.0, "Programmatic Display": 0.8, "Connected TV": 0.7,
  "YouTube Video": 1.0, "Native Ads": 1.2, "SEO / Organic Search": 5.0, "Email Marketing": 6.0, "Content Marketing": 2.5,
  "Webinars & Events": 3.0, "Influencer": 1.5, "Affiliate": 2.5, "Podcast Sponsorship": 1.0, "Public Relations": 1.2,
};

export async function GET(req: NextRequest) {
  try {
    const f = parseFilters(req.nextUrl.searchParams);
    const w = perfWhere(f);
    const cw = new Where().in("INDUSTRY", f.industries).in("SERVICE_LINE", f.serviceLines);
    const [channels, campaigns] = await Promise.all([
      sfQuery(`SELECT m.CHANNEL_NAME, m.CHANNEL_GROUP, SUM(m.SPEND) SPEND, SUM(m.REVENUE) REVENUE, SUM(m.CONVERSIONS) CONVERSIONS,
                      SUM(m.CLICKS) CLICKS, SUM(m.IMPRESSIONS) IMPRESSIONS
               FROM VW_MONTHLY_PERFORMANCE m ${w.sql()} GROUP BY 1, 2 ORDER BY SUM(m.SPEND) DESC`, w.binds),
      sfQuery(`SELECT CAMPAIGN_NAME, CLIENT_NAME, SERVICE_LINE, OBJECTIVE, STATUS, BUDGET, SPEND, REVENUE, ROAS, CPA, BUDGET_UTILIZATION, CAMPAIGN_LEAD
               FROM VW_CAMPAIGN_SUMMARY ${cw.sql()} ORDER BY IFF(STATUS = 'Active', 0, 1), ROAS LIMIT 200`, cw.binds),
    ]);
    const enriched = channels.map((c) => ({
      ...c,
      TARGET_ROAS: TARGET_ROAS[String(c.CHANNEL_NAME)] ?? null,
      FLOOR_ROAS: FLOOR_ROAS[String(c.CHANNEL_NAME)] ?? null,
    }));
    return NextResponse.json({ channels: enriched, campaigns });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
