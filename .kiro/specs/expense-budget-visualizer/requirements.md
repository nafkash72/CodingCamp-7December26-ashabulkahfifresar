# Requirements Document

## Introduction

The **Expense & Budget Visualizer** is a client-side web application that allows users to record daily expenses, categorise them, and understand their spending patterns through an interactive visual chart. All data is persisted in the browser's LocalStorage so no backend or account is required. The application is delivered as a single HTML page and must run in any modern browser without installation.

## Glossary

| Term | Definition |
|---|---|
| **System** | The Expense & Budget Visualizer web application |
| **Transaction** | A single expense entry composed of an Item Name, an Amount, and a Category |
| **Category** | One of three predefined spending labels: Food, Transport, or Fun |
| **Item Name** | A short text label describing what was purchased (max 60 characters) |
| **Amount** | A positive numeric value representing the cost of a Transaction in the local currency (Rp) |
| **Transaction List** | The scrollable UI panel that displays all recorded Transactions |
| **Balance** | The running total of all Transaction Amounts currently stored |
| **Pie Chart** | A doughnut-style chart visualising the proportional spend across each Category |
| **LocalStorage** | The browser's client-side key-value storage API used to persist Transaction data |
| **Input Form** | The UI panel containing the fields and submit button for adding a new Transaction |

---

## Requirements

### Requirement 1: Input Form

**User Story:** As a user, I want to fill in a simple form with an item name, amount, and category so that I can quickly record a new expense without navigating away from the page.

#### Acceptance Criteria

1.1 THE System SHALL provide an Input Form containing exactly three fields: Item Name (text), Amount (numeric), and Category (selector with options Food, Transport, and Fun).

1.2 WHEN the user submits the Input Form with all fields filled and valid, THE System SHALL create a new Transaction and add it to the Transaction List.

1.3 WHEN the user submits the Input Form with one or more fields empty, THE System SHALL display an inline validation error message adjacent to each empty field and SHALL NOT create a Transaction.

1.4 WHEN the user submits the Input Form with an Amount that is not a positive number, THE System SHALL display an inline validation error message on the Amount field and SHALL NOT create a Transaction.

1.5 WHEN the user submits the Input Form successfully, THE System SHALL reset all Input Form fields to their default empty state.

1.6 WHEN the user modifies a field that previously showed a validation error, THE System SHALL clear that field's error message.

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see all my recorded expenses in a scrollable list so that I can review what I have spent money on and remove entries that were added by mistake.

#### Acceptance Criteria

2.1 THE System SHALL display all recorded Transactions in the Transaction List, ordered with the most recently added Transaction at the top.

2.2 THE System SHALL show, for each Transaction in the Transaction List: the Item Name, the Amount formatted in local currency, and the Category.

2.3 WHILE the Transaction List contains more items than the visible area can display, THE System SHALL make the Transaction List independently scrollable without affecting the rest of the page layout.

2.4 WHEN the user clicks the delete control on a Transaction, THE System SHALL remove that Transaction from the Transaction List and from LocalStorage.

2.5 WHEN no Transactions exist, THE System SHALL display an empty-state message within the Transaction List area indicating that no transactions have been added yet.

---

### Requirement 3: Total Balance

**User Story:** As a user, I want to see my total spending displayed prominently so that I always know how much I have spent in aggregate.

#### Acceptance Criteria

3.1 THE System SHALL display the Balance, computed as the sum of all Transaction Amounts, in a visually prominent location at the top of the page.

3.2 WHEN a new Transaction is added, THE System SHALL update the displayed Balance immediately without requiring a page reload.

3.3 WHEN a Transaction is deleted, THE System SHALL update the displayed Balance immediately to reflect the removal.

3.4 WHEN no Transactions exist, THE System SHALL display a Balance of zero.

---

### Requirement 4: Visual Pie Chart

**User Story:** As a user, I want to see a pie chart of my spending by category so that I can understand at a glance where most of my money is going.

#### Acceptance Criteria

4.1 THE System SHALL render a Pie Chart that visualises the total Amount spent per Category as a proportional segment.

4.2 WHEN a Transaction is added or deleted, THE System SHALL update the Pie Chart immediately to reflect the new Category totals.

4.3 WHEN no Transactions exist, THE System SHALL hide or replace the Pie Chart with a placeholder message indicating there is no data to display.

4.4 THE System SHALL render the Pie Chart using a third-party charting library (Chart.js or equivalent) loaded via CDN, with no server-side build step required.

4.5 THE System SHALL display a legend alongside the Pie Chart that identifies each Category by name, colour, total Amount, and percentage of overall spending.

---

### Requirement 5: Data Persistence

**User Story:** As a user, I want my expense data to survive page refreshes so that I do not need to re-enter transactions every time I open the app.

#### Acceptance Criteria

5.1 WHEN a Transaction is created, THE System SHALL write the full Transaction data to LocalStorage immediately.

5.2 WHEN a Transaction is deleted, THE System SHALL remove it from LocalStorage immediately.

5.3 WHEN the System initialises (page load), THE System SHALL read all previously saved Transactions from LocalStorage and render them in the Transaction List and Pie Chart before the user interacts.

5.4 IF LocalStorage data is corrupt or unreadable, THE System SHALL recover gracefully by initialising with an empty Transaction list and SHALL NOT throw an unhandled error.

---

### Requirement 6: Technology and Structural Constraints

**User Story:** As a developer, I want the project to follow a simple, constraint-based file structure so that the codebase remains clean, maintainable, and easy to open in any browser without a build step.

#### Acceptance Criteria

6.1 THE System SHALL be implemented using only HTML, CSS, and vanilla JavaScript with no JavaScript framework dependencies.

6.2 THE System SHALL contain exactly one CSS file located at `css/style.css`.

6.3 THE System SHALL contain exactly one JavaScript file located at `js/app.js`.

6.4 THE System SHALL function as a standalone web page that can be opened directly from the filesystem (`file://` protocol) or served from a static HTTP host without any build tooling.

6.5 THE System SHALL operate correctly in the current stable versions of Chrome, Firefox, Edge, and Safari.

---

### Requirement 7: Visual Design and Responsiveness

**User Story:** As a user, I want the interface to be visually clean and usable on both desktop and mobile screens so that I can track expenses from any device.

#### Acceptance Criteria

7.1 THE System SHALL apply a consistent visual theme with clear typographic hierarchy and sufficient colour contrast for readability.

7.2 THE System SHALL use responsive layout techniques so that all UI sections remain usable on viewport widths from 360 px to 1440 px.

7.3 THE System SHALL assign a distinct colour to each Category (Food, Transport, Fun) and use those colours consistently in both the Transaction List and the Pie Chart.
