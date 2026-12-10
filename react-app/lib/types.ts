export interface FilterState {
  industries: string[];
  tiers: string[];
  serviceLines: string[];
  channelGroups: string[];
  channels: string[];
  years: number[];
}

export const EMPTY_FILTERS: FilterState = {
  industries: [], tiers: [], serviceLines: [], channelGroups: [], channels: [], years: [],
};

export type FilterOptions = FilterState;

export const FILTER_KEYS = ["industries", "tiers", "serviceLines", "channelGroups", "channels", "years"] as const;

export type Tab = "overview" | "clients" | "channels";
