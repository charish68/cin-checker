import {
  COMPANY_TYPE_CODES,
  LISTING_STATUS_CODES,
  MIN_INCORPORATION_YEAR,
  STATE_CODES,
} from "../data/codes.js";
import { parseInput } from "./parse.js";

export const STATUS = {
  FORMAT_OK: "Format OK",
  CHECK_THIS: "Check this",
  INVALID: "Invalid",
};

const MAX_SCAN_LENGTH = 100;
const NOT_APPLICABLE = "Not applicable";
const UNREADABLE = "—";

function isAsciiLetter(ch) {
  return ch >= "A" && ch <= "Z";
}

function isAsciiDigit(ch) {
  return ch >= "0" && ch <= "9";
}

function describeBadDigit(ch, position) {
  if (ch === "O") {
    return `Position ${position}: letter 'O' found where a digit is expected — did you mean '0'?`;
  }
  return `Position ${position}: '${ch}' found where a digit (0–9) is expected.`;
}

function describeBadLetter(ch, position) {
  if (ch === "0") {
    return `Position ${position}: digit '0' found where a letter (A–Z) is expected — did you mean 'O'?`;
  }
  return `Position ${position}: '${ch}' found where a letter (A–Z) is expected.`;
}

function makeEmptyFields(kind = "Unrecognised", placeholder = UNREADABLE) {
  return {
    kind,
    listingStatus: placeholder,
    nicCode: placeholder,
    stateCode: placeholder,
    stateName: placeholder,
    year: placeholder,
    companyTypeCode: placeholder,
    companyTypeName: placeholder,
    registrationNumber: placeholder,
  };
}

/**
 * Pure validator for a single CIN or LLPIN string.
 * Never silently corrects the input — records notes for case/whitespace
 * and returns a separate `suggestion` when an obvious typo fix exists.
 */
export function validateEntry(raw, options = {}) {
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const original = typeof raw === "string" ? raw : String(raw ?? "");
  const trimmed = original.trim();
  const notes = [];
  const errors = [];

  if (trimmed.length === 0) {
    return {
      raw: original,
      normalized: "",
      status: STATUS.INVALID,
      fields: makeEmptyFields(),
      errors: ["Entry is empty."],
      notes,
      suggestion: null,
      isDuplicate: false,
      duplicateOf: null,
    };
  }

  if (trimmed.length !== original.length) {
    notes.push("Extra leading or trailing spaces ignored for checking.");
  }

  if (trimmed !== trimmed.toUpperCase()) {
    notes.push("Input contained lowercase letters; read as uppercase.");
  }

  const upper = trimmed.toUpperCase();

  // Check for embedded spaces (e.g. "L17110 MH1973PLC019786").
  if (/\s/.test(upper)) {
    const compact = upper.replace(/\s+/g, "");
    const spacePositions = findPositions(upper, /\s/);
    const posLabel = spacePositions.length === 1 ? "position" : "positions";
    const looksLikeCompactCin = compact.length === 21;
    const looksLikeCompactLlpin = /^[A-Z]{3}-[0-9]{4}$/.test(compact);
    const kind = looksLikeCompactCin
      ? "Company"
      : looksLikeCompactLlpin
      ? "LLP"
      : "Unrecognised";

    errors.push(
      `Contains spaces inside the number (${posLabel} ${spacePositions.join(", ")}).`
    );
    return {
      raw: original,
      normalized: upper,
      status: STATUS.INVALID,
      fields: makeEmptyFields(kind, UNREADABLE),
      errors,
      notes,
      suggestion: looksLikeCompactCin || looksLikeCompactLlpin ? compact : null,
      isDuplicate: false,
      duplicateOf: null,
    };
  }

  // Guard against extremely long lines so 1,000+ huge inputs stay instant.
  if (upper.length > MAX_SCAN_LENGTH) {
    return {
      raw: original,
      normalized: upper,
      status: STATUS.INVALID,
      fields: makeEmptyFields("Unrecognised", UNREADABLE),
      errors: [
        `Too long (${upper.length} characters). Expected 21 characters for a CIN or 8 characters (AAA-1234) for an LLPIN.`,
      ],
      notes,
      suggestion: null,
      isDuplicate: false,
      duplicateOf: null,
    };
  }

  // Only treat as LLPIN if it actually resembles one (e.g. AAA-1234 or AAB1234).
  const hasLlpinHyphenShape = /^[A-Z0-9]{3}-[A-Z0-9]{4}$/.test(upper);
  const isMissingHyphenLlpin =
    upper.length === 7 && /^[A-Z]{3}[A-Z0-9]{4}$/.test(upper);
  const looksLikeWrongSepLlpin =
    upper.length === 8 && /^[A-Z]{3}[^A-Z0-9-][0-9]{4}$/.test(upper);

  if (hasLlpinHyphenShape || isMissingHyphenLlpin || looksLikeWrongSepLlpin) {
    return validateLlpin(original, upper, errors, notes);
  }

  if (upper.length === 21) {
    return validateCin(original, upper, currentYear, errors, notes);
  }

  errors.push(
    `Does not look like a CIN (21 characters) or an LLPIN (8 characters, like AAA-1234). Got ${upper.length} characters.`
  );
  return {
    raw: original,
    normalized: upper,
    status: STATUS.INVALID,
    fields: makeEmptyFields("Unrecognised", UNREADABLE),
    errors,
    notes,
    suggestion: null,
    isDuplicate: false,
    duplicateOf: null,
  };
}

function findPositions(str, regex) {
  const positions = [];
  for (let i = 0; i < str.length; i++) {
    if (regex.test(str[i])) {
      positions.push(i + 1);
    }
  }
  return positions;
}

function validateLlpin(original, upper, errors, notes) {
  const fields = makeEmptyFields("LLP", NOT_APPLICABLE);

  // Missing hyphen helper: e.g. AAA1234
  if (upper.length === 7 && !upper.includes("-")) {
    const withHyphen = `${upper.slice(0, 3)}-${upper.slice(3)}`;
    errors.push(
      `Wrong length (7 characters; expected 8 with a hyphen after position 3, like AAA-1234).`
    );
    const suggestionChars = withHyphen.split("");
    let hasBadChar = false;
    for (let i = 0; i < 3; i++) {
      const ch = withHyphen[i];
      if (!isAsciiLetter(ch)) {
        errors.push(describeBadLetter(ch, i + 1));
        if (ch === "0") suggestionChars[i] = "O";
        else hasBadChar = true;
      }
    }
    for (let i = 4; i < 8; i++) {
      const ch = withHyphen[i];
      if (!isAsciiDigit(ch)) {
        errors.push(describeBadDigit(ch, i));
        if (ch === "O") suggestionChars[i] = "0";
        else hasBadChar = true;
      }
    }
    return {
      raw: original,
      normalized: upper,
      status: STATUS.INVALID,
      fields,
      errors,
      notes,
      suggestion: hasBadChar ? null : suggestionChars.join(""),
      isDuplicate: false,
      duplicateOf: null,
    };
  }

  if (upper.length !== 8) {
    errors.push(
      `Wrong length (${upper.length} characters). Expected 8 characters (AAA-1234) for an LLPIN or 21 characters for a CIN.`
    );
    return {
      raw: original,
      normalized: upper,
      status: STATUS.INVALID,
      fields,
      errors,
      notes,
      suggestion: null,
      isDuplicate: false,
      duplicateOf: null,
    };
  }

  const suggestionChars = upper.split("");
  let unfixable = false;

  // Positions 1–3: uppercase ASCII letters
  for (let i = 0; i < 3; i++) {
    const ch = upper[i];
    if (!isAsciiLetter(ch)) {
      errors.push(describeBadLetter(ch, i + 1));
      if (ch === "0") suggestionChars[i] = "O";
      else unfixable = true;
    }
  }

  // Position 4: hyphen
  if (upper[3] !== "-") {
    errors.push(
      `Position 4: expected hyphen '-' (got '${upper[3]}').`
    );
    suggestionChars[3] = "-";
  }

  // Positions 5–8: digits
  for (let i = 4; i < 8; i++) {
    const ch = upper[i];
    if (!isAsciiDigit(ch)) {
      errors.push(describeBadDigit(ch, i + 1));
      if (ch === "O") suggestionChars[i] = "0";
      else unfixable = true;
    }
  }

  const hasErrors = errors.length > 0;
  const candidate = suggestionChars.join("");

  return {
    raw: original,
    normalized: upper,
    status: hasErrors ? STATUS.INVALID : STATUS.FORMAT_OK,
    fields,
    errors,
    notes: hasErrors
      ? notes
      : [
          ...notes,
          "LLPIN does not encode listing status, state, year, or company type.",
        ],
    suggestion: hasErrors && !unfixable && candidate !== upper ? candidate : null,
    isDuplicate: false,
    duplicateOf: null,
  };
}

function validateCin(original, upper, currentYear, errors, notes) {
  const fields = makeEmptyFields("Company", UNREADABLE);

  if (upper.length !== 21) {
    errors.push(
      `Wrong length (${upper.length} characters). Expected 21 characters for a CIN or 8 characters (AAA-1234) for an LLPIN.`
    );
    return {
      raw: original,
      normalized: upper,
      status: STATUS.INVALID,
      fields,
      errors,
      notes,
      suggestion: null,
      isDuplicate: false,
      duplicateOf: null,
    };
  }

  const suggestionChars = upper.split("");
  let suggestionMade = false;
  let unfixable = false;

  // Segment 1 (pos 1): Listing status L or U
  const listingChar = upper[0];
  if (LISTING_STATUS_CODES[listingChar]) {
    fields.listingStatus = LISTING_STATUS_CODES[listingChar];
  } else {
    errors.push(
      `Position 1: expected 'L' (Listed) or 'U' (Unlisted), got '${listingChar}'.`
    );
    unfixable = true;
  }

  // Segment 2 (pos 2–6): 5-digit NIC industry code (numeric check only)
  const nic = upper.slice(1, 6);
  let nicOk = true;
  for (let i = 1; i <= 5; i++) {
    const ch = upper[i];
    if (!isAsciiDigit(ch)) {
      nicOk = false;
      errors.push(describeBadDigit(ch, i + 1));
      if (ch === "O") {
        suggestionChars[i] = "0";
        suggestionMade = true;
      } else {
        unfixable = true;
      }
    }
  }
  if (nicOk) {
    fields.nicCode = nic;
  }

  // Segment 3 (pos 7–8): 2-letter state / RoC code
  const stateCode = upper.slice(6, 8);
  let stateLettersOk = true;
  for (let i = 6; i <= 7; i++) {
    const ch = upper[i];
    if (!isAsciiLetter(ch)) {
      stateLettersOk = false;
      errors.push(describeBadLetter(ch, i + 1));
      if (ch === "0") {
        suggestionChars[i] = "O";
        suggestionMade = true;
      } else {
        unfixable = true;
      }
    }
  }
  let unknownState = false;
  if (stateLettersOk) {
    fields.stateCode = stateCode;
    const stateInfo = STATE_CODES[stateCode];
    if (stateInfo) {
      fields.stateName = stateInfo.name;
      if (stateInfo.note) {
        notes.push(`State code '${stateCode}': ${stateInfo.note}`);
      }
    } else {
      fields.stateName = "Unknown code";
      unknownState = true;
      notes.push(
        `State/RoC code '${stateCode}' is not in our reference list — please verify on MCA.`
      );
    }
  }

  // Segment 4 (pos 9–12): 4-digit year of incorporation (1850..currentYear)
  const yearStr = upper.slice(8, 12);
  let yearDigitsOk = true;
  for (let i = 8; i <= 11; i++) {
    const ch = upper[i];
    if (!isAsciiDigit(ch)) {
      yearDigitsOk = false;
      errors.push(describeBadDigit(ch, i + 1));
      if (ch === "O") {
        suggestionChars[i] = "0";
        suggestionMade = true;
      } else {
        unfixable = true;
      }
    }
  }
  if (yearDigitsOk) {
    const yearNum = Number(yearStr);
    fields.year = yearStr;
    if (yearNum < MIN_INCORPORATION_YEAR) {
      errors.push(
        `Positions 9–12: year ${yearNum} is before ${MIN_INCORPORATION_YEAR}.`
      );
      unfixable = true;
    } else if (yearNum > currentYear) {
      errors.push(
        `Positions 9–12: year ${yearNum} is in the future (current year: ${currentYear}).`
      );
      unfixable = true;
    }
  }

  // Segment 5 (pos 13–15): 3-letter company type code
  const typeCode = upper.slice(12, 15);
  let typeLettersOk = true;
  for (let i = 12; i <= 14; i++) {
    const ch = upper[i];
    if (!isAsciiLetter(ch)) {
      typeLettersOk = false;
      errors.push(describeBadLetter(ch, i + 1));
      if (ch === "0") {
        suggestionChars[i] = "O";
        suggestionMade = true;
      } else {
        unfixable = true;
      }
    }
  }
  let unknownType = false;
  if (typeLettersOk) {
    fields.companyTypeCode = typeCode;
    const typeInfo = COMPANY_TYPE_CODES[typeCode];
    if (typeInfo) {
      fields.companyTypeName = typeInfo.name;
      if (typeInfo.note) {
        notes.push(`Company type '${typeCode}': ${typeInfo.note}`);
      }
    } else {
      fields.companyTypeName = "Unknown code";
      unknownType = true;
      notes.push(
        `Company type code '${typeCode}' is not in our reference list — please verify on MCA.`
      );
    }
  }

  // Segment 6 (pos 16–21): 6-digit RoC registration number
  const regNum = upper.slice(15, 21);
  let regOk = true;
  for (let i = 15; i <= 20; i++) {
    const ch = upper[i];
    if (!isAsciiDigit(ch)) {
      regOk = false;
      errors.push(describeBadDigit(ch, i + 1));
      if (ch === "O") {
        suggestionChars[i] = "0";
        suggestionMade = true;
      } else {
        unfixable = true;
      }
    }
  }
  if (regOk) {
    fields.registrationNumber = regNum;
  }

  let status = STATUS.FORMAT_OK;
  if (errors.length > 0) {
    status = STATUS.INVALID;
  } else if (unknownState || unknownType) {
    status = STATUS.CHECK_THIS;
  }

  return {
    raw: original,
    normalized: upper,
    status,
    fields,
    errors,
    notes,
    suggestion:
      errors.length > 0 && suggestionMade && !unfixable
        ? suggestionChars.join("")
        : null,
    isDuplicate: false,
    duplicateOf: null,
  };
}

/**
 * Checks a multi-line / Excel-pasted block of text.
 * Returns per-entry results (with duplicate tagging) and a summary count.
 */
export function checkBatch(text, options = {}) {
  const parsed = parseInput(text);
  const seen = new Map();
  const entries = [];

  let formatOk = 0;
  let checkThis = 0;
  let invalid = 0;
  let duplicates = 0;

  for (const item of parsed) {
    const result = validateEntry(item.raw, options);
    const key = result.normalized;

    let isDuplicate = false;
    let duplicateOf = null;
    if (key.length > 0) {
      if (seen.has(key)) {
        isDuplicate = true;
        duplicateOf = seen.get(key);
        duplicates += 1;
        result.notes.push(`Duplicate of line ${duplicateOf}.`);
      } else {
        seen.set(key, item.line);
      }
    }

    if (result.status === STATUS.FORMAT_OK) formatOk += 1;
    else if (result.status === STATUS.CHECK_THIS) checkThis += 1;
    else invalid += 1;

    entries.push({
      index: item.index,
      line: item.line,
      ...result,
      isDuplicate,
      duplicateOf,
    });
  }

  return {
    entries,
    summary: {
      total: entries.length,
      formatOk,
      checkThis,
      invalid,
      duplicates,
    },
  };
}
