import { NextRequest, NextResponse } from "next/server";
import { sfQuery } from "@/lib/snowflake";
import { parseFilters, perfWhere } from "@/lib/filterSql";

// Agency Overview: KPI totals, monthly trend, service-line and industry breakdowns
export async function GET(req: NextRequest) {
  try {
    const f = parseFilters(req.nextUrl.searchParams);
    const w = perfWhere(f);
    const agg = `SUM(m.SPEND) SPEND, SUM(m.REVENUE) REVENUE, SUM(m.LEADS) LEADS, SUM(m.CONVERSIONS) CONVERSIONS,
                 SUM(m.CLICKS) CLICKS, SUM(m.IMPRESSIONS) IMPRESSIONS`;
    const [kpi, trend, service, industry] = await Promise.all([
      sfQuery(`SELECT ${agg} FROM VW_MONTHLY_PERFORMANCE m ${w.sql()}`, w.binds),
      sfQuery(`SELECT TO_CHAR(m.MONTH_START,'YYYY-MM') AS MONTH, ${agg} FROM VW_MONTHLY_PERFORMANCE m ${w.sql()} GROUP BY 1 ORDER BY 1`, w.binds),
      sfQuery(`SELECT m.SERVICE_LINE, ${agg} FROM VW_MONTHLY_PERFORMANCE m ${w.sql()} GROUP BY 1 ORDER BY SUM(m.REVENUE) DESC`, w.binds),
      sfQuery(`SELECT m.INDUSTRY, ${agg} FROM VW_MONTHLY_PERFORMANCE m ${w.sql()} GROUP BY 1 ORDER BY SUM(m.REVENUE)/NULLIF(SUM(m.SPEND),0) DESC`, w.binds),
    ]);
    return NextResponse.json({ kpi: kpi[0] ?? {}, trend, service, industry });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
