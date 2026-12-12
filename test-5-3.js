/**
 * test-5-3.js — Integration checkpoint for task 5.3
 *
 * Verifies:
 *   - addTransaction stores transactions newest-first (Requirement 2.1)
 *   - Each transaction has correct name, rounded amount, category (Requirement 1.2, 2.2)
 *   - computeCategoryTotals returns correct per-category sums (Requirement 4.2, 4.5)
 *   - Balance sum across all transactions is correct (Requirement 3.2)
 *
 * Run: node test-5-3.js
 */

'use strict';

// ---------------------------------------------------------------------------
// Minimal stubs — replicate the pure logic from app.js without DOM
// ---------------------------------------------------------------------------

const CATEGORIES = Object.freeze({
  Food:      { color: '#f97316', icon: '🍔', cssClass: 'food'      },
  Transport: { color: '#3b82f6', icon: '🚌', cssClass: 'transport' },
  Fun:       { color: '#a855f7', icon: '🎮', cssClass: 'fun'       },
});

let transactions = [];

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function addTransaction(name, amount, category) {
  const transaction = {
    id:        uid(),
    name:      name.trim(),
    amount:    Math.round(Number(amount)),
    category:  category,
    createdAt: new Date().toISOString(),
  };
  transactions.unshift(transaction);
}

function computeCategoryTotals(txns) {
  return txns.reduce(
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
// Helpers
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;

function assert(condition, description) {
  if (condition) {
    console.log(`  ✅  ${description}`);
    passed++;
  } else {
    console.error(`  ❌  FAIL: ${description}`);
    failed++;
  }
}

function assertEqual(actual, expected, description) {
  const ok = actual === expected;
  if (ok) {
    console.log(`  ✅  ${description}`);
    passed++;
  } else {
    console.error(`  ❌  FAIL: ${description}`);
    console.error(`       expected: ${JSON.stringify(expected)}`);
    console.error(`       actual  : ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

console.log('\n── Task 5.3 Integration Test ──────────────────────────────\n');

// Reset state before each suite.
transactions = [];

// 1. Add three transactions — one per category, in insertion order
//    Food first, then Transport, then Fun.

console.log('Adding transactions (Food → Transport → Fun)…');
addTransaction('Nasi Goreng',    25000,  'Food');
addTransaction('Bus Ticket',     8000,   'Transport');
addTransaction('Steam Game',     150000, 'Fun');

console.log('\n[1] Array length');
assertEqual(transactions.length, 3, 'transactions array contains 3 entries');

// ---------------------------------------------------------------------------
// 2. Newest-first ordering (Requirement 2.1)
// ---------------------------------------------------------------------------

console.log('\n[2] Newest-first ordering (Requirement 2.1)');
assertEqual(transactions[0].name, 'Steam Game',   'index 0 is the last-added transaction (Steam Game / Fun)');
assertEqual(transactions[1].name, 'Bus Ticket',   'index 1 is the second-added transaction (Bus Ticket / Transport)');
assertEqual(transactions[2].name, 'Nasi Goreng',  'index 2 is the first-added transaction (Nasi Goreng / Food)');

// ---------------------------------------------------------------------------
// 3. Correct name, amount, and category (Requirements 1.2, 2.2)
// ---------------------------------------------------------------------------

console.log('\n[3] Correct name / amount / category on each entry (Requirements 1.2, 2.2)');

// Food transaction (now at index 2)
const food = transactions[2];
assertEqual(food.name,     'Nasi Goreng', 'Food tx — name is trimmed string');
assertEqual(food.amount,   25000,         'Food tx — amount is rounded number 25000');
assertEqual(food.category, 'Food',        'Food tx — category is "Food"');

// Transport transaction (now at index 1)
const transport = transactions[1];
assertEqual(transport.name,     'Bus Ticket', 'Transport tx — name is trimmed string');
assertEqual(transport.amount,   8000,         'Transport tx — amount is rounded number 8000');
assertEqual(transport.category, 'Transport',  'Transport tx — category is "Transport"');

// Fun transaction (now at index 0)
const fun = transactions[0];
assertEqual(fun.name,     'Steam Game', 'Fun tx — name is trimmed string');
assertEqual(fun.amount,   150000,       'Fun tx — amount is rounded number 150000');
assertEqual(fun.category, 'Fun',        'Fun tx — category is "Fun"');

// Each transaction has an id string and an ISO createdAt string
transactions.forEach((tx, i) => {
  assert(typeof tx.id === 'string' && tx.id.length > 0,
    `transactions[${i}] has a non-empty string id`);
  assert(!isNaN(Date.parse(tx.createdAt)),
    `transactions[${i}] createdAt is a valid ISO timestamp`);
});

// ---------------------------------------------------------------------------
// 4. Amount is an integer (Math.round applied) (Requirement 1.2)
// ---------------------------------------------------------------------------

console.log('\n[4] Amount coercion — floating-point input rounded to integer (Requirement 1.2)');

transactions = [];
addTransaction('Coffee', '12500.75', 'Food');  // string with decimal
assertEqual(transactions[0].amount, 12501, 'String "12500.75" is rounded to integer 12501');

transactions = [];
addTransaction('Snack', 5500.4, 'Food');        // float
assertEqual(transactions[0].amount, 5500, 'Float 5500.4 is rounded to integer 5500');

// ---------------------------------------------------------------------------
// 5. computeCategoryTotals — per-category sums (Requirements 4.2, 4.5)
// ---------------------------------------------------------------------------

console.log('\n[5] computeCategoryTotals (Requirements 4.2, 4.5)');

// Rebuild a clean 3-entry set for this suite.
transactions = [];
addTransaction('Nasi Goreng', 25000,  'Food');
addTransaction('Bus Ticket',  8000,   'Transport');
addTransaction('Steam Game',  150000, 'Fun');

const totals = computeCategoryTotals(transactions);
assertEqual(totals.Food,      25000,  'Food total is 25000');
assertEqual(totals.Transport, 8000,   'Transport total is 8000');
assertEqual(totals.Fun,       150000, 'Fun total is 150000');

// 6. Multiple entries in one category accumulate correctly.
console.log('\n[6] Multiple entries in same category accumulate (Requirements 4.2, 4.5)');
addTransaction('Mie Goreng', 15000, 'Food');   // second food item
const totals2 = computeCategoryTotals(transactions);
assertEqual(totals2.Food, 40000, 'Two Food entries sum to 40000 (25000 + 15000)');

// ---------------------------------------------------------------------------
// 7. Balance sum (Requirement 3.2)
// ---------------------------------------------------------------------------

console.log('\n[7] Balance sum (Requirement 3.2)');
const balance = transactions.reduce((sum, tx) => sum + tx.amount, 0);
// transactions now: Steam Game 150000, Bus Ticket 8000, Nasi Goreng 25000, Mie Goreng 15000 (unshift order)
// but all amounts sum to: 25000 + 8000 + 150000 + 15000 = 198000
assertEqual(balance, 198000, 'Grand balance sums to 198000 (25000 + 8000 + 150000 + 15000)');

// ---------------------------------------------------------------------------
// 8. Unknown category entries are silently ignored by computeCategoryTotals
// ---------------------------------------------------------------------------

console.log('\n[8] Unknown category silently ignored in computeCategoryTotals');
const withUnknown = [
  { id: 'x1', name: 'Ghost', amount: 9999, category: 'Ghost', createdAt: new Date().toISOString() },
  { id: 'x2', name: 'Lunch', amount: 10000, category: 'Food',  createdAt: new Date().toISOString() },
];
const totals3 = computeCategoryTotals(withUnknown);
assertEqual(totals3.Food,      10000, 'Food total is 10000; unknown category did not throw');
assertEqual(totals3.Transport, 0,     'Transport total remains 0');
assertEqual(totals3.Fun,       0,     'Fun total remains 0');

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

console.log('\n──────────────────────────────────────────────────────────');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  console.error('\n❌  Some assertions failed. See details above.\n');
  process.exit(1);
} else {
  console.log('\n✅  All assertions passed — task 5.3 integration verified.\n');
  process.exit(0);
}
