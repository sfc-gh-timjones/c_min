import { NextResponse } from "next/server";
import { sfQuery } from "@/lib/snowflake";

export async function GET() {
  try {
    const rows = await sfQuery(`
      SELECT 'industries' AS K, INDUSTRY AS V FROM DIM_CLIENT GROUP BY 2
      UNION ALL SELECT 'tiers', TIER FROM DIM_CLIENT GROUP BY 2
      UNION ALL SELECT 'serviceLines', SERVICE_LINE FROM DIM_CAMPAIGN GROUP BY 2
      UNION ALL SELECT 'channelGroups', CHANNEL_GROUP FROM DIM_CHANNEL GROUP BY 2
      UNION ALL SELECT 'channels', CHANNEL_NAME FROM DIM_CHANNEL GROUP BY 2
      UNION ALL SELECT 'years', TO_VARCHAR(YEAR) FROM VW_MONTHLY_PERFORMANCE GROUP BY 2`);
    const out: Record<string, (string | number)[]> = { industries: [], tiers: [], serviceLines: [], channelGroups: [], channels: [], years: [] };
    for (const r of rows) if (r.V != null) out[String(r.K)].push(String(r.V));
    for (const k of Object.keys(out)) (out[k] as string[]).sort();
    out.tiers = ["Strategic", "Growth", "Core"];
    out.years = (out.years as string[]).map(Number).sort((a, b) => b - a);
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
