# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement the Expense & Budget Visualizer as a vanilla HTML/CSS/JS single-page application with no build step. Work flows in waves: scaffold files → HTML structure + CSS → JS logic (bottom-up: utilities → storage → state → validation → CRUD → render → wiring) → integration checkpoint → property-based tests → cross-browser verification.

## Tasks

- [x] 1. Set up project file structure
  - [x] 1.1. Create `index.html` with HTML5 boilerplate, `<meta charset>`, viewport meta, `<title>`, Chart.js 4.x CDN `<script>` tag, and links to `css/style.css` and `js/app.js`
    _Requirements: 6.1, 6.4_
  - [x] 1.2. Create `css/style.css` as an empty file with a header comment and `js/app.js` as an empty file with a header comment; confirm the folder contains exactly one CSS file and one JS file
    _Requirements: 6.2, 6.3_

- [x] 2. Build the semantic HTML structure in `index.html`
  - [x] 2.1. Add `.app-header` with `.header-brand` (icon + title + subtitle) and `#header-date` span
    _Requirements: 7.1_
  - [x] 2.2. Add `.balance-row` with three `.balance-card` elements containing `#total-balance`, `#total-spent`, `#total-items`, and `#total-count`
    _Requirements: 3.1_
  - [x] 2.3. Add two-column `.main-grid` with left column for the Input Form card and right column `.right-col` for the Transaction List card and Chart card
    _Requirements: 7.2_
  - [x] 2.4. Inside the Input Form card add `<form id="transaction-form">` with `#input-name` (text), `#input-amount` (number), `#input-category` (select: Food / Transport / Fun), each in `.form-group` with `<label>`, `.form-control`, and `.error-msg` span; add `.btn-add` submit button
    _Requirements: 1.1_
  - [x] 2.5. Inside the Transaction List card add `.list-header` with `#list-count` badge and `#transaction-list` div with `role="list"`
    _Requirements: 2.1, 2.5_
  - [x] 2.6. Inside the Chart card add `.chart-row` containing `#chart-wrapper` with `<canvas id="expense-chart">`, `#chart-no-data` placeholder div, and `#chart-legend` div
    _Requirements: 4.1, 4.3, 4.5_
  - [x] 2.7. Add `#toast-container` as a fixed-position sibling at the bottom of `<body>`
    _Requirements: 1.2_

- [x] 3. Implement CSS theme and layout in `css/style.css`
  - [x] 3.1. Define CSS custom properties on `:root`: background levels, accent colours, category colours (`--category-food: #f97316`, `--category-transport: #3b82f6`, `--category-fun: #a855f7`), text levels, border colours, radius tokens, and transition duration
    _Requirements: 7.1, 7.3_
  - [x] 3.2. Apply CSS reset (`box-sizing: border-box`, margin/padding zero) and base body styles: dark background, primary text colour, system font stack
    _Requirements: 7.1_
  - [x] 3.3. Style `.app-wrapper` (max-width 1100 px, centred), `.app-header` (flex row, space-between), `.header-brand`, and `#header-date`
    _Requirements: 7.1_
  - [x] 3.4. Style `.balance-row` as a 3-column CSS Grid with `.balance-card`, `.balance-icon` colour variants, and `.balance-info` (label, `.amount` colour variants, `.sub` text)
    _Requirements: 3.1, 7.1_
  - [x] 3.5. Style `.main-grid` as a 2-column CSS Grid (`380px 1fr`) and `.right-col` as a flex column; add `.card` base styles (background, border, border-radius, padding)
    _Requirements: 7.2_
  - [x] 3.6. Style the Input Form: `.form-group` spacing, `input`/`select` base with focus ring, `.error` border state, `.error-msg` (hidden by default, shown via `.has-error`), `.select-wrapper` custom arrow, `.btn-add` gradient button with hover/active transforms
    _Requirements: 1.1, 1.3_
  - [x] 3.7. Style `.transaction-list` (max-height, `overflow-y: auto`, custom scrollbar), `.transaction-item` with `slideIn` keyframe, `.category-dot` colour variants, `.item-info`, `.item-amount`, `.btn-delete` hover-red state, `.empty-state`
    _Requirements: 2.2, 2.3, 2.5_
  - [x] 3.8. Style the chart section: `.chart-row` 2-column inner grid, `.chart-container` (flex centre, 200 px height), `#chart-no-data`, `.legend`, `.legend-item`, `.legend-dot` colour variants, `.legend-value`, `.legend-pct`
    _Requirements: 4.1, 4.5, 7.3_
  - [x] 3.9. Style `.toast-container` (fixed bottom-right), `.toast` base and type variants (`success`, `error`, `info`) with `toastIn`/`toastOut` keyframe animations
    _Requirements: 1.2_
  - [x] 3.10. Add responsive media queries: collapse `.main-grid` to 1 column at ≤ 860 px; collapse `.balance-row`, `.chart-row`, and `.app-header` to 1 column at ≤ 600 px
    _Requirements: 7.2_

- [x] 4. Implement JavaScript in `js/app.js`
  - [x] 4.1. Declare module-level constants: `STORAGE_KEY`, frozen `CATEGORIES` object (Food / Transport / Fun with `color`, `icon`, `cssClass`); declare `let transactions = []` and `let chartInstance = null`
    _Requirements: 6.1, 7.3_
  - [x] 4.2. Implement utility functions: `uid()`, `formatCurrency(amount)`, `relativeDate(isoString)`, `escapeHTML(str)`, `showToast(message, type)`
    _Requirements: 2.2, 1.2_
  - [x] 4.3. Implement `loadFromStorage()`: reads `STORAGE_KEY`, wraps `JSON.parse` in try/catch, validates result is an array, returns `[]` and logs `console.warn` on any error
    _Requirements: 5.3, 5.4_
  - [x] 4.4. Implement `saveToStorage()`: serialises `transactions` with `JSON.stringify`, wraps `localStorage.setItem` in try/catch, logs `console.warn` on failure
    _Requirements: 5.1, 5.2_
  - [x] 4.5. Implement `computeCategoryTotals(transactions)`: pure function that reduces the array into `{ Food: 0, Transport: 0, Fun: 0 }` by summing `amount` per `category`
    _Requirements: 4.1_
  - [x] 4.6. Implement `clearErrors()` and `setError(input, message)`; implement `validateForm()` that reads and trims field values, calls the error helpers, and returns `true` only when all three fields pass
    _Requirements: 1.3, 1.4_
  - [x] 4.7. Implement `addTransaction(name, amount, category)`: construct a Transaction object with `uid()`, trimmed name, `Math.round(Number(amount))`, category, and `new Date().toISOString()`; `unshift` onto `transactions`; call `saveToStorage()`
    _Requirements: 1.2, 5.1_
  - [x] 4.8. Implement `deleteTransaction(id)`: filter `transactions` to remove the matching id; call `saveToStorage()`
    _Requirements: 2.4, 5.2_
  - [x] 4.9. Implement `renderBalance()`: compute sum of all `transaction.amount` values; update `#total-balance`, `#total-spent`, `#total-items`, and `#total-count` using `formatCurrency` and item count
    _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [x] 4.10. Implement `buildTransactionItem(tx)`: create `.transaction-item` div with `data-id`; set `innerHTML` using `escapeHTML`, `formatCurrency`, category dot CSS class from `CATEGORIES`, and `relativeDate`; attach `.btn-delete` click listener that fades the row then calls `deleteTransaction` + `renderAll` + `showToast`
    _Requirements: 2.2, 2.4_
  - [x] 4.11. Implement `renderList()`: set `#list-count` text; show empty-state HTML if `transactions.length === 0`; otherwise build a `DocumentFragment` from `transactions` via `buildTransactionItem` and replace `#transaction-list` contents in one DOM operation
    _Requirements: 2.1, 2.2, 2.5_
  - [x] 4.12. Implement `renderLegend(totals, grandTotal)`: clear `#chart-legend`; for each key in `CATEGORIES` create a `.legend-item` with `.legend-dot`, icon, name, `formatCurrency(val)`, and percentage string
    _Requirements: 4.5, 7.3_
  - [x] 4.13. Implement `renderChart()`: call `computeCategoryTotals` and `renderLegend`; if `grandTotal === 0` destroy `chartInstance`, show `#chart-no-data`, hide `#chart-wrapper`, and return; if `chartInstance` exists mutate its data and call `chart.update('active')`; otherwise create a new Chart.js doughnut instance with `cutout: '68%'`, custom tooltip using `formatCurrency`, and `legend.display: false`; guard with `typeof Chart !== 'undefined'`
    _Requirements: 4.1, 4.2, 4.3, 4.4_
  - [x] 4.14. Implement `renderAll()` calling `renderBalance()`, `renderList()`, `renderChart()` in sequence; implement `setHeaderDate()` writing `new Date()` formatted to `#header-date`
    _Requirements: 3.2, 3.3, 4.2, 7.1_
  - [x] 4.15. Implement `init()`: call `loadFromStorage()` and assign to `transactions`; call `setHeaderDate()` and `renderAll()`; attach `submit` listener on `#transaction-form` (validate → addTransaction → renderAll → showToast → `form.reset()` → `clearErrors()` → `inputName.focus()`); attach `input` listeners on the three form fields to call `clearErrors()` per field
    _Requirements: 1.2, 1.5, 1.6, 5.3_
  - [x] 4.16. Call `init()` at the bottom of `app.js` as the single entry point
    _Requirements: 6.1_

- [ ] 5. Integration checkpoint — verify full user flow in-browser
  - [x] 5.1. Open `index.html` via `file://`; confirm no console errors, header date is correct, all three balance cards show Rp 0, the transaction list shows the empty-state message, and the chart shows the no-data placeholder
    _Requirements: 3.4, 2.5, 4.3, 5.3, 6.4_
  - [x] 5.2. Submit the form with all fields empty; confirm three inline error messages appear and no transaction is created
    _Requirements: 1.3_
  - [x] 5.3. Submit valid transactions for each of the three categories; confirm newest-first ordering, correct name/amount/category display, balance updates, and chart + legend updates after each addition
    _Requirements: 1.2, 1.5, 2.1, 2.2, 3.2, 4.2, 4.5_
  - [ ] 5.4. Delete one transaction; confirm it disappears from the list, the balance decreases by the correct amount, and the chart updates
    _Requirements: 2.4, 3.3, 4.2_
  - [ ] 5.5. Reload the page; confirm all previously saved transactions are restored and all UI sections reflect the saved state
    _Requirements: 5.3_
  - [ ] 5.6. Corrupt the LocalStorage value via DevTools; reload the page; confirm the app initialises with an empty list and no unhandled console errors
    _Requirements: 5.4_

- [ ] 6. Write property-based tests
  - [ ] 6.1. Write a property test for the Transaction List Ordering Invariant using fast-check: generate arrays of `n` arbitrary transaction objects (n = 0…50), call `addTransaction` for each, assert `transactions` array order equals reverse insertion order (min 100 iterations)
    _Requirements: 2.1_
  - [ ] 6.2. Write a property test for the Balance Sum Invariant using fast-check: generate a random transaction set and a random subset of IDs to delete, call `deleteTransaction` for each, assert `transactions.reduce((s,t)=>s+t.amount,0)` equals the expected remainder at every step (min 100 iterations)
    _Requirements: 3.2, 3.3_
  - [ ] 6.3. Write a property test for the Chart Data Accuracy Invariant using fast-check: generate transaction sets with arbitrary category distributions, call `computeCategoryTotals`, compare each category total against an independent reference computation `transactions.filter(t=>t.category===c).reduce(...)` (min 100 iterations)
    _Requirements: 4.1, 4.2_

- [ ] 7. Cross-browser and responsive verification
  - [ ] 7.1. Test the full add/delete/persist flow in Chrome, Firefox, Edge, and Safari; confirm no layout breaks or JS errors
    _Requirements: 6.5_
  - [ ] 7.2. Resize the viewport to 360 px, 600 px, 860 px, and 1440 px; confirm layout collapses correctly at each breakpoint and all content remains usable
    _Requirements: 7.2_
  - [ ] 7.3. Confirm category colours in transaction list dots, chart segments, and legend dots all match `CATEGORIES` colour constants for Food, Transport, and Fun
    _Requirements: 7.3_

## Notes

- The application has no build step. Open `index.html` directly in a browser to run it.
- Property-based tests (task 6) require fast-check to be available; they can be run in a separate `test.html` page or via Node with jsdom — no test infrastructure needs to be bundled into the production files.
- Tasks 2 and 3 (HTML structure and CSS) can proceed in parallel after task 1 is complete.
- JS tasks 4.1–4.5 (constants, utilities, storage, `computeCategoryTotals`) have no dependencies on each other and can be written in any order within wave 2.
- If Chart.js fails to load from CDN (e.g. offline), `renderChart` falls back to the no-data placeholder; the rest of the app remains fully functional.

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "3.1", "3.2"] },
    { "id": 2, "tasks": ["3.3", "3.4", "3.5", "3.6", "3.7", "3.8", "3.9", "3.10"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5"] },
    { "id": 4, "tasks": ["4.6", "4.7", "4.8"] },
    { "id": 5, "tasks": ["4.9", "4.10", "4.11", "4.12", "4.13"] },
    { "id": 6, "tasks": ["4.14"] },
    { "id": 7, "tasks": ["4.15"] },
    { "id": 8, "tasks": ["4.16"] },
    { "id": 9, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6"] },
    { "id": 10, "tasks": ["6.1", "6.2", "6.3"] },
    { "id": 11, "tasks": ["7.1", "7.2", "7.3"] }
  ]
}
```
