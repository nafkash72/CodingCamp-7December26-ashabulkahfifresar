// Expense & Budget Visualizer — app logic

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'expense_visualizer_transactions';

const CATEGORIES = Object.freeze({
  Food:      { color: '#f97316', icon: '🍔', cssClass: 'food'      },
  Transport: { color: '#3b82f6', icon: '🚌', cssClass: 'transport' },
  Fun:       { color: '#a855f7', icon: '🎮', cssClass: 'fun'       },
});

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let transactions  = [];
let chartInstance = null;

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

/**
 * uid() → string
 * Generates a URL-safe unique ID using the current timestamp in base-36
 * plus a random base-36 suffix. Collision probability is negligible at app scale.
 */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/**
 * formatCurrency(amount) → string
 * Returns 'Rp X' with a locale-formatted integer.
 * Amounts ≥ 1,000,000 are abbreviated as 'Rp Xjt' (e.g. 'Rp 2.5jt').
 *
 * @param {number} amount
 * @returns {string}
 */
function formatCurrency(amount) {
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    // Show one decimal place only when it is non-zero
    const formatted = millions % 1 === 0
      ? millions.toLocaleString('id-ID')
      : millions.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `Rp ${formatted}jt`;
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

/**
 * relativeDate(isoString) → string
 * Converts an ISO 8601 timestamp into a human-readable relative label.
 *
 * Labels returned:
 *   'just now'   — less than 60 seconds ago
 *   'Xm ago'     — 1–59 minutes ago
 *   'Xh ago'     — 1–23 hours ago
 *   'yesterday'  — 1 calendar day ago
 *   'DD Mon'     — older dates (e.g. '12 Dec')
 *
 * @param {string} isoString
 * @returns {string}
 */
function relativeDate(isoString) {
  const now   = Date.now();
  const then  = new Date(isoString).getTime();
  const diffS = Math.floor((now - then) / 1000);   // seconds elapsed

  if (diffS < 60)  return 'just now';
  if (diffS < 3600) return `${Math.floor(diffS / 60)}m ago`;
  if (diffS < 86400) return `${Math.floor(diffS / 3600)}h ago`;

  // Check if it was yesterday (previous calendar day, not simply 24–48 h ago)
  const todayMidnight     = new Date(); todayMidnight.setHours(0, 0, 0, 0);
  const yesterdayMidnight = new Date(todayMidnight); yesterdayMidnight.setDate(yesterdayMidnight.getDate() - 1);
  const thenDate          = new Date(isoString);

  if (thenDate >= yesterdayMidnight && thenDate < todayMidnight) {
    return 'yesterday';
  }

  // Older: format as 'DD Mon'
  return thenDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/**
 * escapeHTML(str) → string
 * Escapes the four characters that have special meaning in HTML
 * (&, <, >, ") so the string is safe to inject via innerHTML.
 *
 * @param {string} str
 * @returns {string}
 */
function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * showToast(message, type) → void
 * Appends a transient .toast notification to #toast-container.
 * Removes itself after 2800 ms. Multiple toasts stack vertically.
 *
 * @param {string} message
 * @param {'success'|'error'|'info'} type
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 2800);
}

// ---------------------------------------------------------------------------
// Storage Service
// ---------------------------------------------------------------------------

/**
 * loadFromStorage() → Transaction[]
 * Reads the serialised transaction array from LocalStorage.
 * Wraps JSON.parse in a try/catch so corrupt or missing data never throws.
 * Returns [] and logs a console.warn on any error or when the stored value
 * is not an array, satisfying requirements 5.3 and 5.4.
 *
 * @returns {Array}
 */
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.warn('[loadFromStorage] Stored value is not an array; resetting to [].', parsed);
      return [];
    }
    return parsed;
  } catch (err) {
    console.warn('[loadFromStorage] Failed to parse LocalStorage data; resetting to [].', err);
    return [];
  }
}

/**
 * saveToStorage() → void
 * Serialises the module-level `transactions` array and writes it to
 * LocalStorage under STORAGE_KEY. Wraps the write in a try/catch so
 * failures (e.g. quota exceeded, private-browsing restrictions) are
 * surfaced only as a console.warn and never propagate as thrown errors,
 * satisfying requirements 5.1 and 5.2.
 */
function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (err) {
    console.warn('[saveToStorage] Failed to persist transactions to LocalStorage.', err);
  }
}

// ---------------------------------------------------------------------------
// Category Totals
// ---------------------------------------------------------------------------

/**
 * computeCategoryTotals(transactions) → { Food: number, Transport: number, Fun: number }
 * Pure function. Reduces a Transaction array into per-category amount sums.
 * Transactions whose category does not match a known key are silently ignored.
 * Has no side effects and does not mutate the input array.
 *
 * @param {Array} transactions
 * @returns {{ Food: number, Transport: number, Fun: number }}
 */
function computeCategoryTotals(transactions) {
  return transactions.reduce(
    (totals, tx) => {
      if (Object.prototype.hasOwnProperty.call(totals, tx.category)) {
        totals[tx.category] += tx.amount;
      }
      return totals;
    },
    { Food: 0, Transport: 0, Fun: 0 },
  );
}

// ---------------------------------------------------------------------------
// Form Validation
// ---------------------------------------------------------------------------

/**
 * clearErrors() → void
 * Removes all error state from the add-expense form.
 * Strips `has-error` from every `.form-group` and `error` from every
 * input / select inside the form, satisfying requirement 1.6.
 */
function clearErrors() {
  document.querySelectorAll('.form-group').forEach(group => {
    group.classList.remove('has-error');
  });
  document.querySelectorAll('.form-group input, .form-group select').forEach(el => {
    el.classList.remove('error');
  });
}

/**
 * setError(input, message) → void
 * Marks a single field as invalid and writes the error message.
 *
 * Given a form input or select element:
 *   1. Finds its closest ancestor `.form-group`.
 *   2. Adds `has-error` to the form group.
 *   3. Adds `error` to the input/select itself.
 *   4. Sets the text of the first `.error-msg` span in that group.
 *
 * @param {HTMLElement} input   - The input or select element that failed.
 * @param {string}      message - Human-readable error text.
 */
function setError(input, message) {
  const group = input.closest('.form-group');
  if (!group) return;
  group.classList.add('has-error');
  input.classList.add('error');
  const span = group.querySelector('.error-msg');
  if (span) span.textContent = message;
}

/**
 * validateForm() → boolean
 * Synchronously validates the add-expense form fields.
 *
 * Rules (requirements 1.3, 1.4):
 *   • Item Name  — non-empty, ≤ 60 characters.
 *   • Amount     — non-empty, Number(value) > 0, ≤ 999,999,999.
 *   • Category   — non-empty select value.
 *
 * Always calls clearErrors() first to reset prior state.
 * Calls setError() for every field that fails.
 * Returns true only when all three fields pass.
 *
 * @returns {boolean}
 */
function validateForm() {
  const nameInput     = document.getElementById('input-name');
  const amountInput   = document.getElementById('input-amount');
  const categoryInput = document.getElementById('input-category');

  clearErrors();

  let valid = true;

  // --- Item Name ---
  const nameVal = nameInput.value.trim();
  if (nameVal === '') {
    setError(nameInput, 'Item name is required.');
    valid = false;
  } else if (nameVal.length > 60) {
    setError(nameInput, 'Item name must be 60 characters or fewer.');
    valid = false;
  }

  // --- Amount ---
  const amountVal = amountInput.value.trim();
  const amountNum = Number(amountVal);
  if (amountVal === '') {
    setError(amountInput, 'Amount is required.');
    valid = false;
  } else if (!(amountNum > 0)) {
    setError(amountInput, 'Amount must be a positive number.');
    valid = false;
  } else if (amountNum > 999_999_999) {
    setError(amountInput, 'Amount must be 999,999,999 or less.');
    valid = false;
  }

  // --- Category ---
  const categoryVal = categoryInput.value.trim();
  if (categoryVal === '') {
    setError(categoryInput, 'Please select a category.');
    valid = false;
  }

  return valid;
}

// ---------------------------------------------------------------------------
// CRUD Operations
// ---------------------------------------------------------------------------

/**
 * addTransaction(name, amount, category) → void
 * Constructs a new Transaction object and prepends it to the module-level
 * `transactions` array (newest-first order), then persists to LocalStorage.
 *
 * The amount is coerced to a number and rounded to the nearest integer so
 * floating-point input (e.g. from a paste) is normalised before storage,
 * satisfying requirement 1.2 and 5.1.
 *
 * @param {string} name      - Trimmed item name (1–60 characters).
 * @param {number|string} amount - Positive numeric cost; Math.round applied.
 * @param {'Food'|'Transport'|'Fun'} category - Must match a key of CATEGORIES.
 */
function addTransaction(name, amount, category) {
  const transaction = {
    id:        uid(),
    name:      name.trim(),
    amount:    Math.round(Number(amount)),
    category:  category,
    createdAt: new Date().toISOString(),
  };

  transactions.unshift(transaction);
  saveToStorage();
}

/**
 * deleteTransaction(id) → void
 * Removes the transaction with the matching id from the module-level
 * `transactions` array and persists the updated array to LocalStorage,
 * satisfying requirements 2.4 and 5.2.
 *
 * @param {string} id - The unique id of the transaction to remove.
 */
function deleteTransaction(id) {
  transactions = transactions.filter(tx => tx.id !== id);
  saveToStorage();
}

// ---------------------------------------------------------------------------
// Render: Balance Cards
// ---------------------------------------------------------------------------

/**
 * renderBalance() → void
 * Recomputes the grand total from the module-level `transactions` array and
 * updates the three balance cards in the DOM.
 *
 * DOM targets:
 *   #total-balance — grand total formatted with formatCurrency (requirement 3.1)
 *   #total-spent   — same grand total (requirement 3.2, 3.3)
 *   #total-items   — grand total formatted with formatCurrency (third balance card amount)
 *   #total-count   — item count label, e.g. "3 items" (requirement 3.4)
 *
 * When no transactions exist every amount shows Rp 0 and the count shows
 * "0 items", satisfying requirement 3.4.
 */
function renderBalance() {
  const total = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const count = transactions.length;

  const elBalance = document.getElementById('total-balance');
  const elSpent   = document.getElementById('total-spent');
  const elItems   = document.getElementById('total-items');
  const elCount   = document.getElementById('total-count');

  if (elBalance) elBalance.textContent = formatCurrency(total);
  if (elSpent)   elSpent.textContent   = formatCurrency(total);
  if (elItems)   elItems.textContent   = formatCurrency(total);
  if (elCount)   elCount.textContent   = `${count} item${count !== 1 ? 's' : ''}`;
}

// ---------------------------------------------------------------------------
// Render: Transaction Item
// ---------------------------------------------------------------------------

/**
 * buildTransactionItem(tx) → HTMLElement
 * Constructs and returns a single `.transaction-item` element for the given
 * transaction object. The element is not yet attached to the DOM; callers are
 * responsible for inserting it.
 *
 * Structure produced:
 *   <div class="transaction-item" data-id="<tx.id>" role="listitem">
 *     <span class="category-dot <cssClass>"></span>
 *     <div class="item-info">
 *       <span class="item-name"><escaped name></span>
 *       <span class="item-meta"><category icon> <category> · <relativeDate></span>
 *     </div>
 *     <span class="item-amount"><formatCurrency></span>
 *     <button class="btn-delete" aria-label="Delete <name>">🗑</button>
 *   </div>
 *
 * The delete button fades the row (opacity → 0, 300 ms) before removing it,
 * satisfying requirement 2.4. `renderAll` and `showToast` are called after the
 * DOM removal to keep UI state consistent.
 *
 * All user-supplied strings are escaped with `escapeHTML` before being written
 * to innerHTML, satisfying requirement 2.2.
 *
 * @param {{ id: string, name: string, amount: number, category: string, createdAt: string }} tx
 * @returns {HTMLElement}
 */
function buildTransactionItem(tx) {
  const cat = CATEGORIES[tx.category] || { cssClass: '', icon: '' };

  const item = document.createElement('div');
  item.className  = 'transaction-item';
  item.dataset.id = tx.id;
  item.setAttribute('role', 'listitem');

  item.innerHTML = `
    <span class="category-dot ${escapeHTML(cat.cssClass)}"></span>
    <div class="item-info">
      <span class="item-name">${escapeHTML(tx.name)}</span>
      <span class="item-meta">${escapeHTML(cat.icon)} ${escapeHTML(tx.category)} · ${escapeHTML(relativeDate(tx.createdAt))}</span>
    </div>
    <span class="item-amount">${escapeHTML(formatCurrency(tx.amount))}</span>
    <button class="btn-delete" aria-label="Delete ${escapeHTML(tx.name)}" title="Delete">🗑</button>
  `;

  // Attach the delete handler after innerHTML is set so we can reference the
  // actual button element rather than relying on event delegation.
  const deleteBtn = item.querySelector('.btn-delete');
  deleteBtn.addEventListener('click', () => {
    // 1. Fade the row out over 300 ms (requirement 2.4 — visual feedback).
    item.style.transition = 'opacity 300ms ease';
    item.style.opacity    = '0';

    // 2. After the fade completes, delete the data, re-render, and notify.
    setTimeout(() => {
      deleteTransaction(tx.id);
      renderAll();
      showToast(`"${tx.name}" removed.`, 'info');
    }, 300);
  });

  return item;
}

// ---------------------------------------------------------------------------
// Render: Transaction List
// ---------------------------------------------------------------------------

/**
 * renderList() → void
 * Updates the transaction list section of the UI from the module-level
 * `transactions` array (which is maintained in newest-first order via unshift).
 *
 * Steps:
 *   1. Updates the #list-count badge to reflect the current item count.
 *   2. When transactions.length === 0, replaces the list container contents
 *      with an empty-state message (requirement 2.5).
 *   3. Otherwise, builds a DocumentFragment by calling buildTransactionItem()
 *      for each entry and replaces the list container's contents in one DOM
 *      operation, minimising reflows (requirements 2.1, 2.2).
 *
 * The transactions array is already in newest-first order, so iterating it
 * directly satisfies the "most recently added at top" invariant (requirement 2.1).
 */
function renderList() {
  const listEl      = document.getElementById('transaction-list');
  const listCountEl = document.getElementById('list-count');

  if (!listEl) return;

  const count = transactions.length;

  // Update the badge count in the list header.
  if (listCountEl) listCountEl.textContent = count;

  // Empty state — no transactions yet.
  if (count === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">🧾</span>
        <p class="empty-state-text">No expenses yet.</p>
        <p class="empty-state-sub">Add your first expense using the form on the left.</p>
      </div>
    `;
    return;
  }

  // Build all items off-DOM, then swap in one operation.
  const fragment = document.createDocumentFragment();
  transactions.forEach(tx => {
    fragment.appendChild(buildTransactionItem(tx));
  });

  listEl.replaceChildren(fragment);
}

// ---------------------------------------------------------------------------
// Render: Chart Legend
// ---------------------------------------------------------------------------

/**
 * renderLegend(totals, grandTotal) → void
 * Populates #chart-legend with one .legend-item per category.
 *
 * Each item contains:
 *   <div class="legend-item">
 *     <span class="legend-dot <cssClass>"></span>
 *     <span class="legend-icon"><icon></span>
 *     <span class="legend-name"><name></span>
 *     <span class="legend-value"><formatCurrency(val)></span>
 *     <span class="legend-pct"><percentage></span>
 *   </div>
 *
 * When grandTotal === 0 every category shows "0%".
 * All text written via innerHTML is escaped with escapeHTML.
 *
 * @param {{ Food: number, Transport: number, Fun: number }} totals
 * @param {number} grandTotal
 */
function renderLegend(totals, grandTotal) {
  const legendEl = document.getElementById('chart-legend');
  if (!legendEl) return;

  legendEl.innerHTML = '';

  Object.keys(CATEGORIES).forEach(key => {
    const cat = CATEGORIES[key];
    const val = totals[key] || 0;
    const pct = grandTotal > 0
      ? Math.round((val / grandTotal) * 100) + '%'
      : '0%';

    const item = document.createElement('div');
    item.className = 'legend-item';
    item.innerHTML =
      `<span class="legend-dot ${escapeHTML(cat.cssClass)}"></span>` +
      `<span class="legend-icon">${escapeHTML(cat.icon)}</span>` +
      `<span class="legend-name">${escapeHTML(key)}</span>` +
      `<span class="legend-value">${escapeHTML(formatCurrency(val))}</span>` +
      `<span class="legend-pct">${escapeHTML(pct)}</span>`;

    legendEl.appendChild(item);
  });
}

// ---------------------------------------------------------------------------
// Render: Chart
// ---------------------------------------------------------------------------

/**
 * renderChart() → void
 * Creates or updates the Chart.js doughnut chart and its legend.
 *
 * Flow:
 *   1. Compute per-category totals and grand total.
 *   2. Always rebuild the legend (shows Rp 0 / 0% when empty).
 *   3. If grandTotal === 0: destroy any existing chartInstance, show the
 *      no-data placeholder, hide the canvas wrapper, and return early.
 *   4. If chartInstance already exists: mutate its data array in-place and
 *      call chart.update('active') — avoids flicker from destroy/recreate.
 *   5. On first render with data: construct a new Chart.js doughnut instance.
 *   6. Whenever data exists: hide #chart-no-data and show #chart-wrapper.
 *
 * The entire function is guarded with `typeof Chart !== 'undefined'` so it
 * degrades gracefully when the CDN fails to load, satisfying requirement 4.4.
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4
 */
function renderChart() {
  // Guard: Chart.js may not have loaded (CDN failure, offline, etc.)
  if (typeof Chart === 'undefined') {
    return;
  }

  // ── 1. Compute totals ────────────────────────────────────────────────────
  const totals     = computeCategoryTotals(transactions);
  const grandTotal = Object.values(totals).reduce((sum, v) => sum + v, 0);

  // ── 2. Rebuild legend (always, so percentages stay in sync) ─────────────
  renderLegend(totals, grandTotal);

  // ── Helper references ────────────────────────────────────────────────────
  const noDataEl  = document.getElementById('chart-no-data');
  const wrapperEl = document.getElementById('chart-wrapper');

  // ── 3. No data: show placeholder, destroy stale instance ────────────────
  if (grandTotal === 0) {
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    if (noDataEl)  noDataEl.style.display  = '';    // restore default display
    if (wrapperEl) wrapperEl.style.display = 'none';
    return;
  }

  // ── Data values in CATEGORIES key order (Food → Transport → Fun) ─────────
  const dataValues = Object.keys(CATEGORIES).map(key => totals[key] || 0);

  // ── 4. Update existing instance in-place ─────────────────────────────────
  if (chartInstance) {
    chartInstance.data.datasets[0].data = dataValues;
    chartInstance.update('active');

    if (noDataEl)  noDataEl.style.display  = 'none';
    if (wrapperEl) wrapperEl.style.display = '';
    return;
  }

  // ── 5. First render with data: create a new Chart instance ───────────────
  const canvas = document.getElementById('expense-chart');
  if (!canvas) return;

  chartInstance = new Chart(canvas, {
    type: 'doughnut',

    data: {
      labels:   Object.keys(CATEGORIES),
      datasets: [{
        data:            dataValues,
        backgroundColor: Object.values(CATEGORIES).map(cat => cat.color),
        borderWidth:     0,
        hoverOffset:     8,
      }],
    },

    options: {
      cutout: '68%',

      plugins: {
        legend: {
          display: false,   // custom legend rendered by renderLegend()
        },

        tooltip: {
          callbacks: {
            /**
             * label(context) → string
             * Overrides Chart.js's default label to show the category name
             * and the amount formatted as a Rupiah string.
             */
            label(context) {
              const label  = context.label || '';
              const value  = context.parsed;
              return ` ${label}: ${formatCurrency(value)}`;
            },
          },
        },
      },
    },
  });

  // ── 6. Show canvas, hide placeholder ─────────────────────────────────────
  if (noDataEl)  noDataEl.style.display  = 'none';
  if (wrapperEl) wrapperEl.style.display = '';
}

// ---------------------------------------------------------------------------
// Render: Header Date
// ---------------------------------------------------------------------------

/**
 * setHeaderDate() → void
 * Writes the current date, formatted as a human-readable locale string, into
 * the #header-date DOM element. Called once from init() on page load.
 *
 * Format: 'Sunday, 7 December 2025' (weekday + day + month name + year).
 * Uses the browser's built-in Intl/toLocaleDateString with 'en-GB' locale so
 * the output is consistent and matches the app's language style (requirement 7.1).
 *
 * The element is updated only when found in the DOM, so the function is safe
 * to call even during unit tests where the full page is not present.
 */
function setHeaderDate() {
  const el = document.getElementById('header-date');
  if (!el) return;

  const now = new Date();
  el.textContent = now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day:     'numeric',
    month:   'long',
    year:    'numeric',
  });
}

// ---------------------------------------------------------------------------
// Render: Full Re-render Coordinator
// ---------------------------------------------------------------------------

/**
 * renderAll() → void
 * Top-level render coordinator. Called after every state mutation (add or
 * delete) to synchronously update all UI regions from the current
 * `transactions` array.
 *
 * Execution order is significant:
 *   1. renderBalance() — recomputes and displays the grand total and item count
 *      (requirements 3.2, 3.3).
 *   2. renderList()    — rebuilds the transaction list in newest-first order
 *      (requirement 2.1).
 *   3. renderChart()   — creates or updates the doughnut chart and legend with
 *      the latest per-category sums (requirements 4.1, 4.2).
 *
 * Full re-render on every mutation eliminates synchronisation bugs at the cost
 * of a full DOM pass, which is acceptable for the data volumes involved
 * (design decision noted in the Overview).
 */
function renderAll() {
  renderBalance();
  renderList();
  renderChart();
}

// ---------------------------------------------------------------------------
// Initialisation
// ---------------------------------------------------------------------------

/**
 * init() → void
 * Application entry point. Called once when the page loads (from task 4.16).
 *
 * Steps:
 *   1. Hydrate the module-level `transactions` array from LocalStorage
 *      (satisfying requirement 5.3 — data survives a page reload).
 *   2. Write the current date into #header-date (requirement 7.1).
 *   3. Render all UI regions from the loaded state.
 *   4. Attach the form submit handler (requirements 1.2, 1.5):
 *        • Validate fields; abort if invalid (requirement 1.3).
 *        • Build and store the new transaction.
 *        • Re-render, notify with a toast, reset the form, clear errors,
 *          and return focus to #input-name so the user can add another
 *          entry without touching the mouse.
 *   5. Attach per-field `input` listeners that clear errors as the user
 *      types, satisfying requirement 1.6 (errors dismiss on correction).
 */
function init() {
  // ── 1. Load persisted state ───────────────────────────────────────────────
  transactions = loadFromStorage();

  // ── 2 & 3. Render initial UI ──────────────────────────────────────────────
  setHeaderDate();
  renderAll();

  // ── 4. Form submit handler ────────────────────────────────────────────────
  const form          = document.getElementById('transaction-form');
  const inputName     = document.getElementById('input-name');
  const inputAmount   = document.getElementById('input-amount');
  const inputCategory = document.getElementById('input-category');

  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();

      // Validate first; bail out if any field fails.
      if (!validateForm()) return;

      // Read field values (amount is left as a string; addTransaction coerces it).
      const name     = inputName.value.trim();
      const amount   = inputAmount.value.trim();
      const category = inputCategory.value.trim();

      // Persist and update state.
      addTransaction(name, amount, category);
      renderAll();

      // User feedback.
      showToast('Transaction added!', 'success');

      // Reset the form to blank and tidy up error styling.
      form.reset();
      clearErrors();

      // Return focus so the user can type the next entry immediately.
      if (inputName) inputName.focus();
    });
  }

  // ── 5. Per-field input listeners — dismiss errors as the user corrects ────
  if (inputName)     inputName.addEventListener('input',    () => clearErrors());
  if (inputAmount)   inputAmount.addEventListener('input',  () => clearErrors());
  if (inputCategory) inputCategory.addEventListener('change', () => clearErrors());
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
init();
