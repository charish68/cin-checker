import assert from "node:assert/strict";
import test from "node:test";
import {
  COMPANY_TYPE_CODES,
  MIN_INCORPORATION_YEAR,
  STATE_CODES,
} from "../src/data/codes.js";
import { toCsv, toTsv } from "../src/lib/export.js";
import { parseInput } from "../src/lib/parse.js";
import { checkBatch, STATUS, validateEntry } from "../src/lib/validate.js";

const CURRENT_YEAR = 2026;

test("empty input and blank lines return empty summary", () => {
  const result = checkBatch("", { currentYear: CURRENT_YEAR });
  assert.deepEqual(result.entries, []);
  assert.deepEqual(result.summary, {
    total: 0,
    formatOk: 0,
    checkThis: 0,
    invalid: 0,
    duplicates: 0,
  });

  const blanks = checkBatch("\n   \n\t\n,\n", { currentYear: CURRENT_YEAR });
  assert.equal(blanks.entries.length, 0);
});

test("valid listed CIN decodes all segments with status Format OK", () => {
  const res = validateEntry("L01631KA2010PTC096843", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(res.status, STATUS.FORMAT_OK);
  assert.equal(res.fields.kind, "Company");
  assert.equal(res.fields.listingStatus, "Listed");
  assert.equal(res.fields.nicCode, "01631");
  assert.equal(res.fields.stateCode, "KA");
  assert.equal(res.fields.stateName, "Karnataka");
  assert.equal(res.fields.year, "2010");
  assert.equal(res.fields.companyTypeCode, "PTC");
  assert.equal(res.fields.companyTypeName, "Private Limited Company");
  assert.equal(res.fields.registrationNumber, "096843");
  assert.deepEqual(res.errors, []);
});

test("valid LLPIN returns Format OK and Not applicable for unavailable fields", () => {
  const res = validateEntry("AAA-1234", { currentYear: CURRENT_YEAR });
  assert.equal(res.status, STATUS.FORMAT_OK);
  assert.equal(res.fields.kind, "LLP");
  assert.equal(res.fields.listingStatus, "Not applicable");
  assert.equal(res.fields.stateCode, "Not applicable");
  assert.equal(res.fields.stateName, "Not applicable");
  assert.equal(res.fields.year, "Not applicable");
  assert.equal(res.fields.companyTypeCode, "Not applicable");
  assert.equal(res.fields.companyTypeName, "Not applicable");
  assert.equal(res.fields.nicCode, "Not applicable");
  assert.equal(res.fields.registrationNumber, "Not applicable");
});

test("legacy and RoC codes are accepted with explanatory notes", () => {
  const orRes = validateEntry("U40109OR2020PLC032901", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(orRes.status, STATUS.FORMAT_OK);
  assert.ok(orRes.notes.some((n) => n.includes("Older code for Odisha")));

  const tgRes = validateEntry("U45200TG2011PTC072298", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(tgRes.status, STATUS.FORMAT_OK);
  assert.ok(tgRes.notes.some((n) => n.includes("Older code for Telangana")));

  const urRes = validateEntry("U91200UR2004SGC028357", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(urRes.status, STATUS.FORMAT_OK);
  assert.ok(urRes.notes.some((n) => n.includes("Older code for Uttarakhand")));

  const pnRes = validateEntry("U31909PN1991PTC063403", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(pnRes.status, STATUS.FORMAT_OK);
  assert.equal(pnRes.fields.stateName, "Maharashtra (RoC Pune)");

  const lhRes = validateEntry("U52599LH2021PTC011275", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(lhRes.status, STATUS.FORMAT_OK);
  assert.equal(lhRes.fields.stateName, "Ladakh");

  const tzRes = validateEntry("U65993TZ2000PTC009282", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(tzRes.status, STATUS.FORMAT_OK);
  assert.equal(tzRes.fields.stateName, "Tamil Nadu (RoC Coimbatore)");
});

test("unconfirmed codes stay marked confirmed: false in codes.js", () => {
  assert.equal(STATE_CODES.AN.confirmed, false);
  for (const code of ["FLC", "GAP", "GAT", "ULL", "ULT"]) {
    assert.equal(COMPANY_TYPE_CODES[code].confirmed, false);
  }
  assert.equal("LA" in STATE_CODES, false);
  assert.equal("CG" in STATE_CODES, false);
  assert.equal("PD" in STATE_CODES, false);
  assert.equal("NTC" in COMPANY_TYPE_CODES, false);
});

test("unknown state or type code with valid structure returns Check this", () => {
  const unknownState = validateEntry("U72900LA2022PTC123456", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(unknownState.status, STATUS.CHECK_THIS);
  assert.deepEqual(unknownState.errors, []);
  assert.ok(unknownState.notes.some((n) => n.includes("LA")));

  const unknownType = validateEntry("U72900KA2022NTC123456", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(unknownType.status, STATUS.CHECK_THIS);
  assert.deepEqual(unknownType.errors, []);
  assert.ok(unknownType.notes.some((n) => n.includes("NTC")));
});

test("lowercase input is checked, preserved verbatim, and adds a note", () => {
  const raw = "u72900ka2020ptc123456";
  const res = validateEntry(raw, { currentYear: CURRENT_YEAR });
  assert.equal(res.status, STATUS.FORMAT_OK);
  assert.equal(res.raw, raw);
  assert.ok(
    res.notes.some((n) => n.includes("lowercase letters; read as uppercase"))
  );

  const llp = validateEntry("aab-0123", { currentYear: CURRENT_YEAR });
  assert.equal(llp.status, STATUS.FORMAT_OK);
  assert.equal(llp.raw, "aab-0123");
  assert.ok(
    llp.notes.some((n) => n.includes("lowercase letters; read as uppercase"))
  );
});

test("extra whitespace adds a note without mutating raw input", () => {
  const res = validateEntry("  U72900KA2020PTC123456  ", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(res.status, STATUS.FORMAT_OK);
  assert.equal(res.raw, "  U72900KA2020PTC123456  ");
  assert.ok(res.notes.some((n) => n.includes("leading or trailing spaces")));
});

test("embedded spaces inside number are flagged with positions and suggestion", () => {
  const res = validateEntry("U72900 KA 2020 PTC 123456", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(res.status, STATUS.INVALID);
  assert.equal(res.suggestion, "U72900KA2020PTC123456");
  assert.ok(res.errors[0].includes("positions"));
});

test("reports every problem on a CIN line, not only the first", () => {
  // Bad listing ('X'), bad NIC pos 2 ('O'), bad state pos 7 ('1'), future year ('2099'),
  // bad type pos 14 ('2'), bad reg pos 21 ('O')
  const res = validateEntry("XO29001A2099P2C12345O", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(res.status, STATUS.INVALID);
  assert.ok(res.errors.length >= 6);
  assert.ok(res.errors.some((e) => e.includes("Position 1")));
  assert.ok(res.errors.some((e) => e.includes("Position 2") && e.includes("'O'")));
  assert.ok(res.errors.some((e) => e.includes("Position 7")));
  assert.ok(res.errors.some((e) => e.includes("2099")));
  assert.ok(res.errors.some((e) => e.includes("Position 14")));
  assert.ok(res.errors.some((e) => e.includes("Position 21") && e.includes("'O'")));
});

test("letter O typed for zero suggests corrected CIN and LLPIN", () => {
  const cin = validateEntry("UO1631KA2O1OPTC09684O", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(cin.status, STATUS.INVALID);
  assert.equal(cin.suggestion, "U01631KA2010PTC096840");
  assert.equal(cin.errors.length, 4);

  const llp = validateEntry("AAA-12O4", { currentYear: CURRENT_YEAR });
  assert.equal(llp.status, STATUS.INVALID);
  assert.equal(llp.suggestion, "AAA-1204");
});

test("LLPIN missing hyphen reports error and suggests hyphenated format", () => {
  const res = validateEntry("AAB1234", { currentYear: CURRENT_YEAR });
  assert.equal(res.status, STATUS.INVALID);
  assert.equal(res.suggestion, "AAB-1234");
  assert.ok(res.errors.some((e) => e.includes("hyphen")));
});

test("year boundaries: 1850 and current year pass; 1849 and future fail", () => {
  assert.equal(
    validateEntry(`U01631KA${MIN_INCORPORATION_YEAR}PTC000001`, {
      currentYear: CURRENT_YEAR,
    }).status,
    STATUS.FORMAT_OK
  );
  assert.equal(
    validateEntry(`U01631KA${CURRENT_YEAR}PTC000001`, {
      currentYear: CURRENT_YEAR,
    }).status,
    STATUS.FORMAT_OK
  );
  assert.equal(
    validateEntry("U01631KA1849PTC000001", {
      currentYear: CURRENT_YEAR,
    }).status,
    STATUS.INVALID
  );
  assert.equal(
    validateEntry(`U01631KA${CURRENT_YEAR + 1}PTC000001`, {
      currentYear: CURRENT_YEAR,
    }).status,
    STATUS.INVALID
  );
});

test("parseInput splits commas and tabs from Excel while tracking line numbers", () => {
  const parsed = parseInput("AAA-1234,AAB-5678\n\nU72900KA2020PTC123456\tAAC-9999");
  assert.equal(parsed.length, 4);
  assert.equal(parsed[0].line, 1);
  assert.equal(parsed[1].line, 1);
  assert.equal(parsed[2].line, 3);
  assert.equal(parsed[3].line, 3);
});

test("checkBatch detects case-insensitive duplicates and counts summary", () => {
  const input = [
    "L01631KA2010PTC096843",
    "l01631ka2010ptc096843",
    "U72900ZZ2020PTC123456",
    "BAD",
    "AAA-1234",
  ].join("\n");

  const result = checkBatch(input, { currentYear: CURRENT_YEAR });
  assert.deepEqual(result.summary, {
    total: 5,
    formatOk: 3,
    checkThis: 1,
    invalid: 1,
    duplicates: 1,
  });
  assert.equal(result.entries[1].isDuplicate, true);
  assert.equal(result.entries[1].duplicateOf, 1);
});

test("very long lines are rejected cleanly without crashing", () => {
  const longLine = "U".repeat(5000);
  const res = validateEntry(longLine, { currentYear: CURRENT_YEAR });
  assert.equal(res.status, STATUS.INVALID);
  assert.ok(res.errors[0].includes("5000 characters"));
});

test("handles 1,200 lines quickly with accurate totals", () => {
  const lines = [];
  for (let i = 0; i < 1200; i++) {
    const seq = String(i).padStart(6, "0");
    lines.push(`U72900KA2020PTC${seq}`);
  }
  const start = Date.now();
  const result = checkBatch(lines.join("\n"), { currentYear: CURRENT_YEAR });
  const elapsedMs = Date.now() - start;

  assert.equal(result.summary.total, 1200);
  assert.equal(result.summary.formatOk, 1200);
  assert.equal(result.summary.invalid, 0);
  assert.equal(result.summary.duplicates, 0);
  assert.ok(elapsedMs < 2000, `Expected < 2000ms, got ${elapsedMs}ms`);
});

test("CSV and TSV export include headers and escape commas and quotes", () => {
  const result = checkBatch('L01631KA2010PTC096843\n"bad,val"', {
    currentYear: CURRENT_YEAR,
  });
  const csv = toCsv(result.entries);
  assert.ok(csv.startsWith("Line,Input,Status,"));
  assert.ok(csv.includes('"""bad"'));

  const tsv = toTsv(result.entries);
  assert.ok(tsv.startsWith("Line\tInput\tStatus\t"));
  assert.equal(tsv.split("\n").length, 4);
});

test("CSV export neutralizes spreadsheet formula injection (=, +, -, @)", () => {
  const dangerous = [
    "=CMD|'/C calc'!A0",
    "+1+1",
    "-1234",
    "@SUM(A1:A2)",
  ].join("\n");
  const result = checkBatch(dangerous, { currentYear: CURRENT_YEAR });
  const csv = toCsv(result.entries);
  const rows = csv.split("\r\n").slice(1);

  assert.equal(rows.length, 4);
  assert.ok(rows[0].includes("'=CMD"));
  assert.ok(rows[1].includes("'+1+1"));
  assert.ok(rows[2].includes("'-1234"));
  assert.ok(rows[3].includes("'@SUM(A1:A2)"));
});

test("unknown state and company type names do not duplicate the code", () => {
  const stateRes = validateEntry("U72900ZZ2022PTC123456", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(stateRes.fields.stateName, "Unknown code");
  assert.equal(stateRes.fields.stateCode, "ZZ");
  assert.ok(!stateRes.fields.stateName.includes("(ZZ)"));

  const typeRes = validateEntry("U72900KA2022XYZ123456", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(typeRes.fields.companyTypeName, "Unknown code");
  assert.equal(typeRes.fields.companyTypeCode, "XYZ");
  assert.ok(!typeRes.fields.companyTypeName.includes("(XYZ)"));
});

test("unrecognised inputs like =1+1 are labelled Unrecognised, not LLP", () => {
  for (const bad of ["=1+1", "BAD", "12345", "hello@world"]) {
    const res = validateEntry(bad, { currentYear: CURRENT_YEAR });
    assert.equal(res.status, STATUS.INVALID);
    assert.equal(res.fields.kind, "Unrecognised");
  }
});

test("unreadable values use em dash, while LLPIN uses Not applicable", () => {
  const unrec = validateEntry("=1+1", { currentYear: CURRENT_YEAR });
  assert.equal(unrec.fields.listingStatus, "—");
  assert.equal(unrec.fields.stateCode, "—");
  assert.equal(unrec.fields.stateName, "—");
  assert.equal(unrec.fields.year, "—");
  assert.equal(unrec.fields.companyTypeCode, "—");
  assert.equal(unrec.fields.companyTypeName, "—");

  const badCin = validateEntry("XO29001A2099P2C12345O", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(badCin.fields.listingStatus, "—");
  assert.equal(badCin.fields.stateCode, "—");
  assert.equal(badCin.fields.companyTypeCode, "—");
  assert.equal(badCin.fields.registrationNumber, "—");

  const llp = validateEntry("AAA-1234", { currentYear: CURRENT_YEAR });
  assert.equal(llp.fields.kind, "LLP");
  assert.equal(llp.fields.listingStatus, "Not applicable");
  assert.equal(llp.fields.stateCode, "Not applicable");
  assert.equal(llp.fields.year, "Not applicable");
  assert.equal(llp.fields.companyTypeCode, "Not applicable");
});

test("single embedded space uses singular 'position', multiple use 'positions'", () => {
  const oneSpace = validateEntry("U72900 KA2020PTC123456", {
    currentYear: CURRENT_YEAR,
  });
  assert.ok(oneSpace.errors[0].includes("(position 7)."));

  const multiSpace = validateEntry("U72900 KA 2020 PTC 123456", {
    currentYear: CURRENT_YEAR,
  });
  assert.ok(multiSpace.errors[0].includes("(positions 7, 10, 15, 19)."));
});

test("CIN with a stray space keeps Kind Company, stays Invalid, and suggests fix", () => {
  const res = validateEntry("L17110 MH1973PLC019786", {
    currentYear: CURRENT_YEAR,
  });
  assert.equal(res.status, STATUS.INVALID);
  assert.equal(res.fields.kind, "Company");
  assert.equal(res.suggestion, "L17110MH1973PLC019786");
  assert.ok(res.errors[0].includes("position 7"));
});
