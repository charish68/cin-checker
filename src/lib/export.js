function neutralizeFormula(value) {
  const str = String(value ?? "");
  // Prefix cells starting with spreadsheet formula characters so Excel/Sheets
  // treat them as plain text instead of executing them.
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvField(value) {
  const safe = neutralizeFormula(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const HEADERS = [
  "Line",
  "Input",
  "Status",
  "Kind",
  "Listing",
  "NIC Code",
  "State Code",
  "State",
  "Year",
  "Type Code",
  "Company Type",
  "Registration Number",
  "Duplicate Of",
  "Errors",
  "Notes",
  "Suggestion",
];

function entryToRow(entry) {
  return [
    entry.line,
    entry.raw,
    entry.status,
    entry.fields.kind,
    entry.fields.listingStatus,
    entry.fields.nicCode,
    entry.fields.stateCode,
    entry.fields.stateName,
    entry.fields.year,
    entry.fields.companyTypeCode,
    entry.fields.companyTypeName,
    entry.fields.registrationNumber,
    entry.isDuplicate ? `Line ${entry.duplicateOf}` : "",
    entry.errors.join(" | "),
    entry.notes.join(" | "),
    entry.suggestion ?? "",
  ];
}

export function toCsv(entries) {
  const lines = [HEADERS.map(escapeCsvField).join(",")];
  for (const entry of entries) {
    lines.push(entryToRow(entry).map(escapeCsvField).join(","));
  }
  return lines.join("\r\n");
}

export function toTsv(entries) {
  const lines = [HEADERS.join("\t")];
  for (const entry of entries) {
    lines.push(
      entryToRow(entry)
        .map((cell) => String(cell ?? "").replace(/[\t\r\n]+/g, " "))
        .join("\t")
    );
  }
  return lines.join("\n");
}
