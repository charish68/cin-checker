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
  "L17110 MH1973PLC019786",
  "XO29001A2099P2C12345O",
  "=1+1",
  "L01631KA2010PTC096843",
].join("\n");

const PAGE_SIZE = 100;
const MAX_DISPLAY_CHARS = 80;

const textarea = document.getElementById("numbers-input");
const checkBtn = document.getElementById("check-btn");
const exampleBtn = document.getElementById("example-btn");
const clearBtn = document.getElementById("clear-btn");
const inputMessage = document.getElementById("input-message");

const resultsSection = document.getElementById("results-section");
const problemsCallout = document.getElementById("problems-callout");
const problemsText = document.getElementById("problems-text");
const jumpInvalidBtn = document.getElementById("jump-invalid-btn");

const filterStatus = document.getElementById("filter-status");
const resultsEmpty = document.getElementById("results-empty");
const tableWrap = document.getElementById("table-wrap");
const tbody = document.getElementById("results-tbody");
const cardsContainer = document.getElementById("results-cards");

const paginationBar = document.getElementById("pagination-bar");
const paginationText = document.getElementById("pagination-text");
const showMoreBtn = document.getElementById("show-more-btn");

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
let visibleLimit = PAGE_SIZE;

function fmt(n) {
  return Number(n).toLocaleString("en-IN");
}

function formatPreview(raw) {
  const str = String(raw ?? "");
  if (str.length <= MAX_DISPLAY_CHARS) {
    return { text: str, truncated: false };
  }
  return {
    text: `${str.slice(0, MAX_DISPLAY_CHARS)}… (${fmt(str.length)} chars)`,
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
      li.className =
        entry.status === STATUS.CHECK_THIS ? "detail-check" : "detail-note";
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
    const div = document.createElement("div");
    div.className = "suggestion-line";
    const label = document.createElement("strong");
    label.textContent = "Suggested fix: ";
    const code = document.createElement("code");
    code.textContent = entry.suggestion;
    div.appendChild(label);
    div.appendChild(code);
    frag.appendChild(div);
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
  if (activeFilter === "problems") {
    return lastResult.entries.filter(
      (e) => e.status === STATUS.INVALID || e.status === STATUS.CHECK_THIS
    );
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
  countTotal.textContent = fmt(summary.total);
  countOk.textContent = fmt(summary.formatOk);
  countCheck.textContent = fmt(summary.checkThis);
  countInvalid.textContent = fmt(summary.invalid);
  countDuplicates.textContent = fmt(summary.duplicates);

  const problemCount = summary.invalid + summary.checkThis;
  if (problemCount > 0 && activeFilter === "all") {
    problemsCallout.hidden = false;
    problemsText.textContent = `${fmt(summary.invalid)} invalid and ${fmt(
      summary.checkThis
    )} to check out of ${fmt(summary.total)} entries.`;
  } else {
    problemsCallout.hidden = true;
  }

  for (const btn of summaryButtons) {
    const isActive = btn.dataset.filter === activeFilter;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }

  const filtered = getFilteredEntries();
  const shown = filtered.slice(0, visibleLimit);
  const filterLabel =
    activeFilter === "all"
      ? "all entries"
      : activeFilter === "duplicates"
      ? "duplicates"
      : activeFilter === "problems"
      ? "problems (Invalid & Check this)"
      : activeFilter;

  filterStatus.textContent = `Showing ${fmt(shown.length)} of ${fmt(
    filtered.length
  )} (${filterLabel})`;

  tbody.textContent = "";
  cardsContainer.textContent = "";

  if (filtered.length === 0) {
    resultsEmpty.hidden = false;
    tableWrap.style.display = "none";
    cardsContainer.style.display = "none";
    paginationBar.hidden = true;
    return;
  }

  resultsEmpty.hidden = true;
  tableWrap.style.display = "";
  cardsContainer.style.display = "";

  const tableFrag = document.createDocumentFragment();
  const cardsFrag = document.createDocumentFragment();

  for (const entry of shown) {
    const preview = formatPreview(entry.raw);
    const stateText = formatState(entry.fields);
    const typeText = formatType(entry.fields);
    const invalidWithDecoded =
      entry.status === STATUS.INVALID && hasDecodedFields(entry.fields);

    // Table row (laptop/desktop)
    const tr = document.createElement("tr");
    if (entry.status === STATUS.INVALID) tr.className = "row-invalid";
    else if (entry.status === STATUS.CHECK_THIS) tr.className = "row-check";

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

    // Stacked card (mobile) — issues/notes shown immediately under the header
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

    const cardDetails = document.createElement("div");
    cardDetails.className = "card-details";
    cardDetails.appendChild(createDetailsFragment(entry));
    card.appendChild(cardDetails);

    if (invalidWithDecoded) {
      const hint = document.createElement("p");
      hint.className = "decoded-note card-decoded-note";
      hint.textContent = "Read from an invalid number";
      card.appendChild(hint);
    }

    const grid = document.createElement("div");
    grid.className = invalidWithDecoded ? "card-grid is-muted" : "card-grid";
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

    cardsFrag.appendChild(card);
  }

  tbody.appendChild(tableFrag);
  cardsContainer.appendChild(cardsFrag);

  const remaining = filtered.length - shown.length;
  if (remaining > 0) {
    paginationBar.hidden = false;
    paginationText.textContent = `Showing ${fmt(shown.length)} of ${fmt(
      filtered.length
    )}`;
    showMoreBtn.textContent = `Show ${fmt(Math.min(PAGE_SIZE, remaining))} more`;
  } else {
    paginationBar.hidden = true;
  }
}

function runCheck(shouldScroll = false) {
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
  visibleLimit = PAGE_SIZE;
  renderResults();

  const { total, invalid, checkThis } = result.summary;
  const longCount = result.entries.filter((e) => e.raw.trim().length > 100).length;
  if (longCount > 0) {
    setMessage(
      `Checked ${fmt(total)} entries. ${fmt(
        longCount
      )} very long line(s) were flagged without freezing the page.`
    );
  } else if (invalid === 0 && checkThis === 0) {
    setMessage(`Checked ${fmt(total)} entries — all match known formats.`);
  } else {
    setMessage(
      `Checked ${fmt(total)} entries: ${fmt(invalid)} invalid, ${fmt(
        checkThis
      )} to check.`
    );
  }

  if (shouldScroll) {
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

checkBtn.addEventListener("click", () => runCheck(true));

textarea.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runCheck(true);
  }
});

exampleBtn.addEventListener("click", () => {
  textarea.value = EXAMPLE_INPUT;
  runCheck(false);
  textarea.focus();
});

clearBtn.addEventListener("click", () => {
  textarea.value = "";
  lastResult = { entries: [], summary: null };
  activeFilter = "all";
  visibleLimit = PAGE_SIZE;
  resultsSection.hidden = true;
  setMessage("Cleared. Paste new CINs or LLPINs when ready.");
  textarea.focus();
});

for (const btn of summaryButtons) {
  btn.addEventListener("click", () => {
    activeFilter = btn.dataset.filter;
    visibleLimit = PAGE_SIZE;
    renderResults();
  });
}

jumpInvalidBtn.addEventListener("click", () => {
  activeFilter = "problems";
  visibleLimit = PAGE_SIZE;
  renderResults();
});

showMoreBtn.addEventListener("click", () => {
  visibleLimit += PAGE_SIZE;
  renderResults();
});

copyBtn.addEventListener("click", async () => {
  const entries = getFilteredEntries();
  if (entries.length === 0) return;

  const text = toTsv(entries);
  try {
    await navigator.clipboard.writeText(text);
    setMessage(`Copied ${fmt(entries.length)} row(s) to clipboard.`);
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
  setMessage(`Downloaded CSV with ${fmt(entries.length)} row(s).`);
});
