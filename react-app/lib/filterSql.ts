// Server-side: turn ?industries=a|b&tiers=... into bound SQL predicates (values are never interpolated).
import { FilterState, FILTER_KEYS } from "./types";

const MAX_VALUES = 200;

export function parseFilters(sp: URLSearchParams): FilterState {
  const list = (k: string) => (sp.get(k) ? sp.get(k)!.split("|").map((s) => s.trim()).filter(Boolean).slice(0, MAX_VALUES) : []);
  const f = {} as Record<string, unknown>;
  for (const k of FILTER_KEYS) f[k] = list(k);
  f.years = (f.years as string[]).map(Number).filter((n) => Number.isInteger(n) && n > 2000 && n < 2100);
  return f as unknown as FilterState;
}

export class Where {
  parts: string[] = [];
  binds: (string | number)[] = [];

  in(col: string, values: (string | number)[]) {
    if (!values.length) return this;
    this.parts.push(`${col} IN (${values.map(() => "?").join(", ")})`);
    this.binds.push(...values);
    return this;
  }

  raw(predicate: string, ...binds: (string | number)[]) {
    this.parts.push(predicate);
    this.binds.push(...binds);
    return this;
  }

  sql(prefix = "WHERE") {
    return this.parts.length ? `${prefix} ${this.parts.join(" AND ")}` : "";
  }
}

// Filters against VW_MONTHLY_PERFORMANCE (alias m)
export function perfWhere(f: FilterState, alias = "m"): Where {
  return new Where()
    .in(`${alias}.INDUSTRY`, f.industries)
    .in(`${alias}.TIER`, f.tiers)
    .in(`${alias}.SERVICE_LINE`, f.serviceLines)
    .in(`${alias}.CHANNEL_GROUP`, f.channelGroups)
    .in(`${alias}.CHANNEL_NAME`, f.channels)
    .in(`${alias}.YEAR`, f.years);
}
