# Design Document

## Overview

The Expense & Budget Visualizer is a zero-dependency, single-page web application delivered as three files: `index.html`, `css/style.css`, and `js/app.js`. It has no build step, no server, and no framework. Chart.js 4.x is loaded from a CDN at runtime for the doughnut chart.

The key design decisions are:

- **Single source of truth in memory.** A module-level `transactions` array in `app.js` is the authoritative state. All renders read from this array; LocalStorage is a write-through cache only.
- **Full re-render on every mutation.** Each add/delete calls `renderAll()`, which synchronously updates the balance cards, the transaction list, and the chart. This is fast enough for the data volumes involved (hundreds of entries) and eliminates synchronisation bugs.
- **Chart.js instance reuse.** A single `Chart` instance is created on the first render that has data and updated in place on subsequent renders by mutating `chart.data` and calling `chart.update()`. Destroying and recreating the canvas on every change causes visible flicker.

---

## Architecture

```mermaid
flowchart TD
    subgraph Browser
        HTML[index.html]
        CSS[css/style.css]
        JS[js/app.js]
        LS[(LocalStorage)]
        CDN[Chart.js CDN]
    end

    HTML -->|links| CSS
    HTML -->|loads| CDN
    HTML -->|loads| JS
    JS -->|reads/writes| LS
    JS -->|calls Chart API| CDN
    JS -->|manipulates| HTML
```

All arrows are unidirectional. `app.js` is the only module with logic; `index.html` is pure structure; `style.css` is pure presentation.

---

## Component Design

### 1. Data Layer — `StorageService`

Encapsulated functions (not a class) inside `app.js` that isolate all LocalStorage access.

```
load()   → Transaction[]   // JSON.parse with try/catch; returns [] on error
save(transactions)         // JSON.stringify and setItem
```

**Corrupt-data contract:** Any exception thrown by `JSON.parse` or any value that is not an array is caught; the function returns `[]` and logs a warning to `console.warn`. This satisfies requirement 5.4.

### 2. State

```js
// Module-level, never reassigned from outside these functions
let transactions = [];   // Transaction[]
let chartInstance = null; // Chart | null
```

A `Transaction` object has this shape:

```js
{
  id:        string,   // uid() — Date.now()+random, URL-safe
  name:      string,   // trimmed, 1–60 chars
  amount:    number,   // positive integer (Math.round applied)
  category:  'Food' | 'Transport' | 'Fun',
  createdAt: string,   // ISO 8601 timestamp
}
```

### 3. Category Metadata

A frozen constant object maps each category key to its display properties, keeping colour assignments in one place and satisfying requirement 7.3.

```js
const CATEGORIES = {
  Food:      { color: '#f97316', icon: '🍔', cssClass: 'food'      },
  Transport: { color: '#3b82f6', icon: '🚌', cssClass: 'transport' },
  Fun:       { color: '#a855f7', icon: '🎮', cssClass: 'fun'       },
};
```

Both `renderList` and `renderChart` derive colours from this constant, ensuring consistency.

### 4. Validation — `validateForm()`

Runs synchronously on form submit. Checks in order:

1. Item Name — non-empty, ≤ 60 characters.
2. Amount — non-empty, `Number(value) > 0`, ≤ 999,999,999.
3. Category — non-empty select value.

For each failing field: adds `has-error` class to the `.form-group`, sets `error` class on the input, and writes a message into the `.error-msg` span. Returns `true` only if all three pass.

Error clearing (requirement 1.6) is wired by attaching an `input` event listener to each field on init that removes `has-error` / `error` classes when the user types.

### 5. Render Pipeline — `renderAll()`

```
renderAll()
  ├─ renderBalance()     // updates 3 summary card DOM nodes
  ├─ renderList()        // rebuilds transaction list via DocumentFragment
  └─ renderChart()       // creates or updates Chart.js instance
```

`renderList` builds a `DocumentFragment` and replaces the list container's contents in one DOM operation, avoiding repeated reflows.

`renderChart` calls `chart.update('active')` when the instance already exists, or `new Chart(...)` on first use. When the transaction array is empty it destroys any existing instance and shows a no-data placeholder.

### 6. Event Wiring

All event listeners are attached once in `init()`:

| Event | Element | Handler |
|---|---|---|
| `submit` | `#transaction-form` | validate → addTransaction → renderAll → toast |
| `input` | `#input-name`, `#input-amount`, `#input-category` | clear field error |
| `click` | `.btn-delete` (delegated via list container) | deleteTransaction → renderAll → toast |

Delete uses event delegation on the list container rather than attaching a listener to each row, so no listener cleanup is needed when rows are replaced.

### 7. Toast Notifications

A `showToast(message, type)` utility appends a `.toast` div to `#toast-container`, which is a fixed-position overlay. CSS animations handle fade-in and fade-out; `setTimeout` removes the element after 2.8 s. No queue limit — multiple toasts stack vertically.

---

## Components and Interfaces

### StorageService (functions in app.js)

```
load() → Transaction[]
  Reads STORAGE_KEY from localStorage.
  On any error or non-array result, returns [].

save(transactions: Transaction[]) → void
  Serialises transactions to JSON and writes to STORAGE_KEY.
  Wraps setItem in try/catch; logs console.warn on failure.
```

### ValidationService (validateForm function)

```
validateForm() → boolean
  Reads inputName, inputAmount, inputCategory DOM values.
  For each invalid field: sets has-error on .form-group, error on input, writes .error-msg text.
  Returns true only when all three fields pass.
```

### RenderPipeline (renderAll and sub-functions)

```
renderAll() → void
  Calls renderBalance(), renderList(), renderChart() in sequence.

renderBalance() → void
  Reads transactions; updates #total-balance, #total-spent, #total-items, #total-count.

renderList() → void
  Builds a DocumentFragment from transactions (newest-first).
  Replaces #transaction-list contents.
  Shows empty-state markup when transactions.length === 0.

renderChart() → void
  Computes per-category totals via computeCategoryTotals().
  If totals are all zero: destroys chartInstance, shows #chart-no-data.
  If chartInstance exists: mutates chart.data and calls chart.update('active').
  Otherwise: creates new Chart on #expense-chart canvas.

renderLegend(totals, grandTotal) → void
  Rebuilds #chart-legend with one .legend-item per category.
```

### EventController (init function)

```
init() → void
  Calls StorageService.load() → assigns transactions.
  Calls setHeaderDate(), renderAll().
  Attaches all DOM event listeners (form submit, field input, list click delegation).
```

### Utilities

```
uid() → string
  Returns Date.now().toString(36) + random suffix. Collision probability negligible at app scale.

formatCurrency(amount: number) → string
  Returns 'Rp X' with locale-formatted number; abbreviates ≥1,000,000 as 'Rp Xjt'.

relativeDate(isoString: string) → string
  Returns human-readable relative label ('just now', '5m ago', 'yesterday', '12 Dec').

escapeHTML(str: string) → string
  Replaces &, <, >, " with HTML entities before inserting into innerHTML.

computeCategoryTotals(transactions: Transaction[]) → { Food: number, Transport: number, Fun: number }
  Reduces transactions into per-category sums. Pure function; no side effects.

showToast(message: string, type: 'success'|'error'|'info') → void
  Appends .toast div to #toast-container; removes it after 2800 ms.
```

---

## Data Models

### Transaction (runtime object)

| Field | Type | Constraints |
|---|---|---|
| `id` | `string` | Unique; generated by `uid()` |
| `name` | `string` | Trimmed; 1–60 characters |
| `amount` | `number` | Positive integer; `Math.round` applied |
| `category` | `'Food' \| 'Transport' \| 'Fun'` | Must match a key of `CATEGORIES` |
| `createdAt` | `string` | ISO 8601 from `new Date().toISOString()` |

### LocalStorage Schema

One key: `expense_visualizer_transactions`.  
Value: JSON-serialised `Transaction[]`.

---

## File Structure

```
project/
├── index.html          ← semantic HTML5 structure; no inline scripts/styles
├── css/
│   └── style.css       ← all visual rules; CSS custom properties for theming
└── js/
    └── app.js          ← all application logic; no globals except Chart (CDN)
```

---

## Layout Architecture

```mermaid
flowchart TD
    Header["app-header (flex row)"]
    BalanceRow["balance-row (3-col CSS Grid)"]
    MainGrid["main-grid (2-col CSS Grid: 380px | 1fr)"]
    FormCard["Left — Input Form card"]
    RightCol["Right — flex column"]
    ListCard["Transaction List card"]
    ChartCard["Chart + Legend card (2-col inner grid)"]

    Header --> BalanceRow --> MainGrid
    MainGrid --> FormCard
    MainGrid --> RightCol
    RightCol --> ListCard
    RightCol --> ChartCard
```

**Responsive breakpoints:**

| Viewport | Layout change |
|---|---|
| ≤ 860 px | `main-grid` collapses to 1 column; form moves above list/chart |
| ≤ 600 px | `balance-row` collapses to 1 column; chart inner grid collapses to 1 column |

---

## Error Handling

| Scenario | Handling |
|---|---|
| LocalStorage unavailable (private mode, quota exceeded) | `StorageService.save` wraps `setItem` in try/catch; logs `console.warn`; app continues in-memory |
| Corrupt LocalStorage JSON | `StorageService.load` catches parse error; returns `[]`; logs `console.warn` |
| Chart.js CDN fails to load | `renderChart` guards with `typeof Chart !== 'undefined'`; falls back to no-data placeholder text |
| Amount overflow (> 999,999,999) | Blocked at validation; inline error shown |

---

## Testing Strategy

Because the application is vanilla JS with no framework, the appropriate testing approach is:

- **Example-based unit tests** (using a test runner such as Vitest or plain `<script>` assertions) for form validation logic, `StorageService`, and `uid()` uniqueness.
- **Integration / DOM tests** (using jsdom or a real browser via Playwright) for submit-to-list, delete-from-list, and LocalStorage round-trip behaviour.
- **Property-based tests** (using fast-check) for the three invariants identified below — these cover arbitrary data sizes and orderings that example tests would miss.
- **Visual / manual tests** for layout responsiveness, colour contrast, and chart rendering (requirements 7.1–7.3, 4.4).
- **No test setup is required to run the application** — tests are a development-time concern only, satisfying NFR-1.

---

## Correctness Properties

### Property 1: Transaction List Ordering Invariant

**Statement:** For any sequence of `n` transaction additions (n ≥ 0), the Transaction List displays each transaction exactly once and in reverse insertion order (newest first).

**Formal:** `∀ additions a₁…aₙ: displayOrder = [aₙ, aₙ₋₁, …, a₁]`

**How to test:** Use fast-check to generate arrays of arbitrary transaction objects, call `addTransaction` for each, and assert that the rendered list order equals the reverse of the insertion order.

**PBT library:** fast-check ≥ 3.x, minimum 100 iterations.

**Validates: Requirements 2.1**

---

### Property 2: Balance Sum Invariant

**Statement:** At any point in time, the displayed Balance equals the arithmetic sum of the `amount` fields of all currently stored transactions.

**Formal:** `∀ T ⊆ Transactions: Balance = Σ t.amount for t ∈ T`

This invariant must hold after any add, any delete, and any combination thereof.

**How to test:** Use fast-check to generate a random set of transactions and a random subsequence of deletions. After each mutation, assert `computeBalance(transactions) === transactions.reduce((s, t) => s + t.amount, 0)`.

**PBT library:** fast-check ≥ 3.x, minimum 100 iterations.

**Validates: Requirements 3.2, 3.3**

---

### Property 3: Chart Data Accuracy Invariant

**Statement:** For any set of stored transactions, the data values supplied to the Chart.js instance equal the per-category sums computed directly from the transaction array.

**Formal:** `∀ T, ∀ c ∈ {Food, Transport, Fun}: chartData[c] = Σ t.amount for t ∈ T where t.category = c`

**How to test:** Use fast-check to generate random transaction sets with arbitrary category distributions. Call `computeCategoryTotals(transactions)` and compare each category total against an independent reference computation.

**PBT library:** fast-check ≥ 3.x, minimum 100 iterations.

**Validates: Requirements 4.1, 4.2**
