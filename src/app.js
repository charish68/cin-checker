import { toCsv, toTsv } from "./lib/export.js";
import { checkBatch, STATUS } from "./lib/validate.js";

const EXAMPLE_INPUT = [
  "L01631KA2010PTC096843",
  "u31909pn1991ptc063403",
  "U40109OR2020PLC032901",
  "U52599LH2021PTC011275",
  "AAA-1234",
  "AAB1234",
  "U72900ZZ2022PTC123456",
  "UO1631KA2O1OPTC09684O",
  "XO29001A2099P2C12345O",
  "L01631KA2010PTC096843",
].join("\n");

const MAX_DISPLAY_CHARS = 80;

const textarea = document.getElementById("numbers-input");
const checkBtn = document.getElementById("check-btn");
const exampleBtn = document.getElementById("example-btn");
const clearBtn = document.getElementById("clear-btn");
const inputMessage = document.getElementById("input-message");

const resultsSection = document.getElementById("results-section");
const filterStatus = document.getElementById("filter-status");
const resultsEmpty = document.getElementById("results-empty");
const tableWrap = document.getElementById("table-wrap");
const tbody = document.getElementById("results-tbody");
const cardsContainer = document.getElementById("results-cards");

const countTotal = document.getElementById("count-total");
const countOk = document.getElementById("count-ok");
const countCheck = document.getElementById("count-check");
const countInvalid = document.getElementById("count-invalid");
const countDuplicates = document.getElementById("count-duplicates");

const summaryButtons = Array.from(document.querySelectorAll(".summary-card"));
const copyBtn = document.getElementById("copy-btn");
const csvBtn = document.getElementById("csv-btn");

let lastResult = { entries: [], summary: null };
let activeFilter = "all";

function formatPreview(raw) {
  const str = String(raw ?? "");
  if (str.length <= MAX_DISPLAY_CHARS) {
    return { text: str, truncated: false };
  }
  return {
    text: `${str.slice(0, MAX_DISPLAY_CHARS)}… (${str.length} chars)`,
    truncated: true,
  };
}

function setMessage(text, isError = false) {
  inputMessage.textContent = text;
  inputMessage.classList.toggle("is-error", isError);
}

function createBadge(status) {
  const span = document.createElement("span");
  if (status === STATUS.FORMAT_OK) {
    span.className = "badge badge-ok";
    span.textContent = "✓ Format OK";
  } else if (status === STATUS.CHECK_THIS) {
    span.className = "badge badge-check";
    span.textContent = "⚠ Check this";
  } else {
    span.className = "badge badge-invalid";
    span.textContent = "✕ Invalid";
  }
  return span;
}

function createDetailsFragment(entry) {
  const frag = document.createDocumentFragment();
  const hasErrors = entry.errors.length > 0;
  const hasNotes = entry.notes.length > 0;

  if (hasErrors || hasNotes) {
    const ul = document.createElement("ul");
    ul.className = "detail-list";

    for (const err of entry.errors) {
      const li = document.createElement("li");
      li.className = "detail-error";
      li.textContent = err;
      ul.appendChild(li);
    }
    for (const note of entry.notes) {
      const li = document.createElement("li");
      li.className = "detail-note";
      li.textContent = note;
      ul.appendChild(li);
    }
    frag.appendChild(ul);
  } else {
    const okText = document.createElement("span");
    okText.className = "detail-note";
    okText.textContent = "Structure and codes match reference list.";
    frag.appendChild(okText);
  }

  if (entry.suggestion) {
    const p = document.createElement("div");
    p.className = "suggestion-line";
    const label = document.createElement("strong");
    label.textContent = "Suggested fix: ";
    const code = document.createElement("code");
    code.textContent = entry.suggestion;
    p.appendChild(label);
    p.appendChild(code);
    frag.appendChild(p);
  }

  return frag;
}

function formatState(fields) {
  if (fields.stateCode === "Not applicable" || fields.stateCode === "—") {
    return fields.stateCode;
  }
  return `${fields.stateName} (${fields.stateCode})`;
}

function formatType(fields) {
  if (
    fields.companyTypeCode === "Not applicable" ||
    fields.companyTypeCode === "—"
  ) {
    return fields.companyTypeCode;
  }
  return `${fields.companyTypeName} (${fields.companyTypeCode})`;
}

function hasDecodedFields(fields) {
  return [
    fields.listingStatus,
    fields.stateCode,
    fields.year,
    fields.companyTypeCode,
  ].some((v) => v !== "—" && v !== "Not applicable");
}

function getFilteredEntries() {
  if (activeFilter === "all") return lastResult.entries;
  if (activeFilter === "duplicates") {
    return lastResult.entries.filter((e) => e.isDuplicate);
  }
  return lastResult.entries.filter((e) => e.status === activeFilter);
}

function renderResults() {
  const { summary } = lastResult;
  if (!summary) {
    resultsSection.hidden = true;
    return;
  }

  resultsSection.hidden = false;
  countTotal.textContent = String(summary.total);
  countOk.textContent = String(summary.formatOk);
  countCheck.textContent = String(summary.checkThis);
  countInvalid.textContent = String(summary.invalid);
  countDuplicates.textContent = String(summary.duplicates);

  for (const btn of summaryButtons) {
    const isActive = btn.dataset.filter === activeFilter;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }

  const filtered = getFilteredEntries();
  const filterLabel =
    activeFilter === "all"
      ? "all entries"
      : activeFilter === "duplicates"
      ? "duplicates"
      : activeFilter;
  filterStatus.textContent = `Showing ${filtered.length} of ${summary.total} (${filterLabel})`;

  tbody.textContent = "";
  cardsContainer.textContent = "";

  if (filtered.length === 0) {
    resultsEmpty.hidden = false;
    tableWrap.style.display = "none";
    cardsContainer.style.display = "none";
    return;
  }

  resultsEmpty.hidden = true;
  tableWrap.style.display = "";
  cardsContainer.style.display = "";

  const tableFrag = document.createDocumentFragment();
  const cardsFrag = document.createDocumentFragment();

  for (const entry of filtered) {
    const preview = formatPreview(entry.raw);
    const stateText = formatState(entry.fields);
    const typeText = formatType(entry.fields);

    // Table row (laptop/desktop)
    const tr = document.createElement("tr");
    const invalidWithDecoded =
      entry.status === STATUS.INVALID && hasDecodedFields(entry.fields);

    const tdLine = document.createElement("td");
    tdLine.textContent = String(entry.line);
    tr.appendChild(tdLine);

    const tdInput = document.createElement("td");
    tdInput.className = "mono";
    tdInput.textContent = preview.text;
    if (preview.truncated) {
      tdInput.title = entry.raw.slice(0, 300);
    }
    tr.appendChild(tdInput);

    const tdStatus = document.createElement("td");
    tdStatus.appendChild(createBadge(entry.status));
    if (entry.isDuplicate) {
      const dup = document.createElement("span");
      dup.className = "badge badge-dup";
      dup.textContent = `Duplicate #${entry.duplicateOf}`;
      tdStatus.appendChild(dup);
    }
    tr.appendChild(tdStatus);

    const decodedVals = [
      entry.fields.kind,
      entry.fields.listingStatus,
      stateText,
      entry.fields.year,
      typeText,
    ];
    for (let i = 0; i < decodedVals.length; i++) {
      const td = document.createElement("td");
      if (invalidWithDecoded && i > 0) {
        td.className = "decoded-invalid";
      }
      td.textContent = decodedVals[i];
      if (invalidWithDecoded && i === 1) {
        const hint = document.createElement("span");
        hint.className = "decoded-note";
        hint.textContent = "Read from an invalid number";
        td.appendChild(hint);
      }
      tr.appendChild(td);
    }

    const tdDetails = document.createElement("td");
    tdDetails.appendChild(createDetailsFragment(entry));
    tr.appendChild(tdDetails);

    tableFrag.appendChild(tr);

    // Stacked card (mobile)
    const card = document.createElement("article");
    card.className =
      entry.status === STATUS.FORMAT_OK
        ? "result-card is-ok"
        : entry.status === STATUS.CHECK_THIS
        ? "result-card is-check"
        : "result-card is-invalid";

    const cardTop = document.createElement("div");
    cardTop.className = "card-top";

    const cardId = document.createElement("div");
    cardId.className = "card-id";
    const lineSpan = document.createElement("span");
    lineSpan.className = "card-line";
    lineSpan.textContent = `Line ${entry.line}`;
    const inputSpan = document.createElement("span");
    inputSpan.className = "card-input mono";
    inputSpan.textContent = preview.text;
    cardId.appendChild(lineSpan);
    cardId.appendChild(inputSpan);

    const cardBadges = document.createElement("div");
    cardBadges.className = "card-badges";
    cardBadges.appendChild(createBadge(entry.status));
    if (entry.isDuplicate) {
      const dup = document.createElement("span");
      dup.className = "badge badge-dup";
      dup.textContent = `Duplicate #${entry.duplicateOf}`;
      cardBadges.appendChild(dup);
    }

    cardTop.appendChild(cardId);
    cardTop.appendChild(cardBadges);
    card.appendChild(cardTop);

    const grid = document.createElement("div");
    grid.className = invalidWithDecoded ? "card-grid is-muted" : "card-grid";
    if (invalidWithDecoded) {
      const hint = document.createElement("p");
      hint.className = "decoded-note card-decoded-note";
      hint.textContent = "Read from an invalid number";
      card.appendChild(hint);
    }
    const meta = [
      ["Kind", entry.fields.kind],
      ["Listing", entry.fields.listingStatus],
      ["Year", entry.fields.year],
      ["State", stateText],
      ["Type", typeText],
    ];
    for (const [label, value] of meta) {
      const field = document.createElement("div");
      field.className = "card-field";
      const lbl = document.createElement("span");
      lbl.className = "card-field-label";
      lbl.textContent = label;
      const val = document.createElement("span");
      val.className = "card-field-value";
      val.textContent = value;
      field.appendChild(lbl);
      field.appendChild(val);
      grid.appendChild(field);
    }
    card.appendChild(grid);

    const cardDetails = document.createElement("div");
    cardDetails.className = "card-details";
    cardDetails.appendChild(createDetailsFragment(entry));
    card.appendChild(cardDetails);

    cardsFrag.appendChild(card);
  }

  tbody.appendChild(tableFrag);
  cardsContainer.appendChild(cardsFrag);
}

function runCheck() {
  const rawText = textarea.value;
  const result = checkBatch(rawText);

  if (result.summary.total === 0) {
    lastResult = { entries: [], summary: null };
    resultsSection.hidden = true;
    setMessage(
      "Paste at least one CIN or LLPIN above, or click “Try an example” to see how it works.",
      true
    );
    return;
  }

  lastResult = result;
  activeFilter = "all";
  renderResults();

  const { total, invalid, checkThis } = result.summary;
  const longCount = result.entries.filter((e) => e.raw.trim().length > 100).length;
  if (longCount > 0) {
    setMessage(
      `Checked ${total} entries. ${longCount} very long line(s) were flagged without freezing the page.`
    );
  } else if (invalid === 0 && checkThis === 0) {
    setMessage(`Checked ${total} entries — all match known formats.`);
  } else {
    setMessage(
      `Checked ${total} entries: ${invalid} invalid, ${checkThis} to check.`
    );
  }
}

checkBtn.addEventListener("click", runCheck);

textarea.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runCheck();
  }
});

exampleBtn.addEventListener("click", () => {
  textarea.value = EXAMPLE_INPUT;
  runCheck();
  textarea.focus();
});

clearBtn.addEventListener("click", () => {
  textarea.value = "";
  lastResult = { entries: [], summary: null };
  activeFilter = "all";
  resultsSection.hidden = true;
  setMessage("Cleared. Paste new CINs or LLPINs when ready.");
  textarea.focus();
});

for (const btn of summaryButtons) {
  btn.addEventListener("click", () => {
    activeFilter = btn.dataset.filter;
    renderResults();
  });
}

copyBtn.addEventListener("click", async () => {
  const entries = getFilteredEntries();
  if (entries.length === 0) return;

  const text = toTsv(entries);
  try {
    await navigator.clipboard.writeText(text);
    setMessage(`Copied ${entries.length} row(s) to clipboard.`);
  } catch {
    setMessage(
      "Could not copy automatically (clipboard permission blocked). Use Download CSV instead.",
      true
    );
  }
});

csvBtn.addEventListener("click", () => {
  const entries = getFilteredEntries();
  if (entries.length === 0) return;

  const csv = toCsv(entries);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cin-llpin-check-results.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  setMessage(`Downloaded CSV with ${entries.length} row(s).`);
});
