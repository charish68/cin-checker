# CIN & LLPIN Format Checker

A static, browser-only tool to check the format of Indian **CIN** (Corporate Identification Number, 21 characters) and **LLPIN** (Limited Liability Partnership Identification Number, like `AAA-1234`) entries in bulk.

Everything runs locally in your browser. There is no backend, no login, and pasted data never leaves your device.

## What it does

- Accepts one number per line, or pastes from Excel (commas and tabs are split automatically).
- Checks every line and reports **all** problems found, with 1-based character positions.
- Uses three clear statuses (paired with icons and text, never colour alone):
  - **Format OK** — structure, year, and codes match the reference list.
  - **Check this** — structure and year look right, but the state/RoC or company type code is not in the reference list.
  - **Invalid** — wrong length, wrong character type, stray spaces, or year outside `1850`–current year.
- Never silently corrects your input. Lowercase letters and extra outer spaces are checked with a note, and obvious fixes (like `O` for `0`, stray spaces, or a missing LLPIN hyphen) are shown as a **Suggested fix**.
- Flags case-insensitive duplicates (duplicates are included in the status counts and also counted in **Duplicates**).
- Lets you filter by summary count, copy results, and download a CSV (with leading `=`, `+`, `-`, `@` neutralized so Excel treats them as plain text).

## How to run it locally

Because the app uses ES modules, opening `index.html` by double-clicking (`file://`) will not work. Start a local server in this folder:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

*(Or with Node: `npx serve .`)*

## How to run the tests

Requires Node.js (uses the built-in test runner, zero dependencies):

```powershell
npm test
```

## How a CIN is split (21 characters)

| Positions | Length | Segment | Rule |
| :---: | :---: | :--- | :--- |
| `1` | 1 letter | Listing status | `L` (Listed) or `U` (Unlisted) |
| `2–6` | 5 digits | Industry code (NIC) | Numeric check only (`00000–99999`) |
| `7–8` | 2 letters | State / RoC code | Checked against `src/data/codes.js` |
| `9–12` | 4 digits | Year of incorporation | `1850` to current year |
| `13–15` | 3 letters | Company type code | Checked against `src/data/codes.js` |
| `16–21` | 6 digits | RoC registration number | 6 digits (`000000–999999`) |

**LLPIN (`AAA-1234`):** 3 uppercase letters, a hyphen (`-`), and 4 digits. It does **not** encode listing status, state, year, industry, or company type — those fields are shown as `Not applicable`.

## What it cannot tell you

- Whether a company or LLP **actually exists**, is active, or has been struck off on MCA.
- Whether the 5-digit NIC industry code is a real NIC activity code (only digits are checked).
- Foreign LLP numbers (`FLLPIN`) — not included.
- Rare `NTC` company type codes — not included.
- Any internal MCA check digit or allocation rule (none is documented publicly).

## Code list notes

- Legacy/split state codes (`OR`/`OD`, `TG`/`TS`, `UR`/`UT`, `DN`, `DD`) and RoC sub-jurisdiction codes (`PN`, `TZ`) are accepted, with a note saying which is older or specific to a RoC.
- **Not confirmed with a real CIN** (kept in `src/data/codes.js` with `confirmed: false` because references list them, but no full real CIN was confirmed in this project):
  - State/UT: `AN` (Andaman and Nicobar Islands)
  - Company types: `FLC`, `GAP`, `GAT`, `ULL`, `ULT`
- Removed because no real CIN could be shown using them: `LA` (Ladakh uses `LH`), `CG` (Chhattisgarh uses `CT`), `PD` (Puducherry uses `PY`).

## Testing status

- Automated unit tests (`npm test`) cover parsing, CIN/LLPIN validation, edge cases, 1,200-line speed in Node, duplicate counting, and CSV formula neutralization.
- Not verified by automated tests: visual layout in browsers (beyond manual checks), clipboard permissions, Excel/Sheets import of downloaded CSVs, or screen-reader navigation.

Live site: https://charish68.github.io/cin-checker/
