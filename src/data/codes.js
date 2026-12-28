/**
 * State / UT / RoC codes used in CIN positions 7–8 (1-based)
 * and Company Type / Class codes used in CIN positions 13–15 (1-based).
 *
 * Exclusions (intentionally omitted):
 * - LA, CG, PD: removed because no real CIN could be shown using them
 *   (Ladakh uses LH, Chhattisgarh uses CT, Puducherry uses PY).
 * - NTC: omitted per project scope.
 * - Foreign LLPIN (FLLPIN): omitted per project scope.
 *
 * Entries with `confirmed: false` are listed in compliance references
 * but have NOT been confirmed with a real CIN in this project.
 */

export const MIN_INCORPORATION_YEAR = 1850;

export const STATE_CODES = {
  AN: {
    name: "Andaman and Nicobar Islands",
    confirmed: false,
    note: "Not confirmed with a real CIN.",
  },
  AP: { name: "Andhra Pradesh", confirmed: true },
  AR: { name: "Arunachal Pradesh", confirmed: true },
  AS: { name: "Assam", confirmed: true },
  BR: { name: "Bihar", confirmed: true },
  CH: { name: "Chandigarh", confirmed: true },
  CT: { name: "Chhattisgarh", confirmed: true },
  DD: {
    name: "Daman and Diu",
    confirmed: true,
    legacy: true,
    note: "Older UT code (merged with Dadra and Nagar Haveli in 2020).",
  },
  DL: { name: "Delhi", confirmed: true },
  DN: {
    name: "Dadra and Nagar Haveli",
    confirmed: true,
    legacy: true,
    note: "Older UT code (merged with Daman and Diu in 2020).",
  },
  GA: { name: "Goa", confirmed: true },
  GJ: { name: "Gujarat", confirmed: true },
  HP: { name: "Himachal Pradesh", confirmed: true },
  HR: { name: "Haryana", confirmed: true },
  JH: { name: "Jharkhand", confirmed: true },
  JK: { name: "Jammu and Kashmir", confirmed: true },
  KA: { name: "Karnataka", confirmed: true },
  KL: { name: "Kerala", confirmed: true },
  LD: { name: "Lakshadweep", confirmed: true },
  LH: { name: "Ladakh", confirmed: true },
  MH: { name: "Maharashtra", confirmed: true },
  ML: { name: "Meghalaya", confirmed: true },
  MN: { name: "Manipur", confirmed: true },
  MP: { name: "Madhya Pradesh", confirmed: true },
  MZ: { name: "Mizoram", confirmed: true },
  NL: { name: "Nagaland", confirmed: true },
  OD: {
    name: "Odisha",
    confirmed: true,
    note: "Newer code for Odisha (older: OR).",
  },
  OR: {
    name: "Odisha",
    confirmed: true,
    legacy: true,
    note: "Older code for Odisha (newer: OD).",
  },
  PB: { name: "Punjab", confirmed: true },
  PN: {
    name: "Maharashtra (RoC Pune)",
    confirmed: true,
    note: "RoC Pune code for Maharashtra (alongside MH).",
  },
  PY: { name: "Puducherry", confirmed: true },
  RJ: { name: "Rajasthan", confirmed: true },
  SK: { name: "Sikkim", confirmed: true },
  TG: {
    name: "Telangana",
    confirmed: true,
    legacy: true,
    note: "Older code for Telangana (newer: TS).",
  },
  TN: { name: "Tamil Nadu", confirmed: true },
  TR: { name: "Tripura", confirmed: true },
  TS: {
    name: "Telangana",
    confirmed: true,
    note: "Newer code for Telangana (older: TG).",
  },
  TZ: {
    name: "Tamil Nadu (RoC Coimbatore)",
    confirmed: true,
    note: "RoC Coimbatore sub-jurisdiction code (alongside TN).",
  },
  UP: { name: "Uttar Pradesh", confirmed: true },
  UR: {
    name: "Uttarakhand",
    confirmed: true,
    legacy: true,
    note: "Older code for Uttarakhand (newer: UT).",
  },
  UT: {
    name: "Uttarakhand",
    confirmed: true,
    note: "Newer code for Uttarakhand (older: UR).",
  },
  WB: { name: "West Bengal", confirmed: true },
};

export const COMPANY_TYPE_CODES = {
  PTC: { name: "Private Limited Company", confirmed: true },
  PLC: { name: "Public Limited Company", confirmed: true },
  OPC: { name: "One Person Company", confirmed: true },
  GOI: { name: "Government of India Company", confirmed: true },
  SGC: { name: "State Government Company", confirmed: true },
  FTC: { name: "Subsidiary of a Foreign Company", confirmed: true },
  NPL: { name: "Not-for-Profit License Company (Section 8)", confirmed: true },
  FLC: {
    name: "Financial Leasing Company (Public Limited)",
    confirmed: false,
    note: "Not confirmed with a real CIN.",
  },
  GAP: {
    name: "General Association – Public (Limited by Guarantee)",
    confirmed: false,
    note: "Not confirmed with a real CIN.",
  },
  GAT: {
    name: "General Association – Private (Limited by Guarantee)",
    confirmed: false,
    note: "Not confirmed with a real CIN.",
  },
  ULL: {
    name: "Public Company with Unlimited Liability",
    confirmed: false,
    note: "Not confirmed with a real CIN.",
  },
  ULT: {
    name: "Private Company with Unlimited Liability",
    confirmed: false,
    note: "Not confirmed with a real CIN.",
  },
};

export const LISTING_STATUS_CODES = {
  L: "Listed",
  U: "Unlisted",
};
