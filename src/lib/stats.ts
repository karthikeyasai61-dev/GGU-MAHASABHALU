import type { SummaryStats } from "./types";

export const EMPTY_SUMMARY_STATS: SummaryStats = {
  totalRegistrations: 0,
  byCategory: {
    STU: 0,
    OST: 0,
    GST: 0,
    TCH: 0,
    OTC: 0,
    SCH: 0,
  },
  attendance: {
    day1Present: 0,
    day1Absent: 0,
    day2Present: 0,
    day2Absent: 0,
  },
  email: {
    sent: 0,
    linkOnly: 0,
    failed: 0,
    pending: 0,
  },
  updatedAt: new Date(0).toISOString(),
};
