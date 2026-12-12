
import { db } from "./db";

const APP_NAME = "FinTrack";
const BACKUP_VERSION = 1;

export const TABLE_NAMES = [
  "expenses",
  "income",
  "debts",
  "budgets",
  "settings"
];

const isObject = value =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

const validAmount = value =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value > 0;

const validNonNegative = value =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0;

function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) return false;

  const date = new Date(value + "T00:00:00Z");

  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function validMonth(value) {
  return typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// Read all database tables consistently.

export async function createBackup() {
  const tables = TABLE_NAMES.map(
    name => db.table(name)
  );

  return db.transaction("r", tables, async () => {

    const data = {};

    for (const name of TABLE_NAMES) {
      data[name] = await db.table(name).toArray();
    }

    const counts = {};

    for (const name of TABLE_NAMES) {
      counts[name] = data[name].length;
    }

    return {
      app: APP_NAME,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      counts,
      data
    };
  });
}

// Download a backup to the device.

export function downloadBackup(
  backup,
  prefix = "FinTrack-Backup"
) {
  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-");

  const filename = `${prefix}-${timestamp}.json`;

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}

export async function exportBackup() {
  const backup = await createBackup();

  return downloadBackup(backup);
}

// Validate individual records.

function validateExpense(record) {
  assert(
    validAmount(record.amount),
    "Invalid expense amount."
  );

  assert(
    validDate(record.date),
    "Invalid expense date."
  );

  assert(
    typeof record.category === "string" &&
    record.category.trim(),
    "Invalid expense category."
  );

  assert(
    ["Paid", "Unpaid"].includes(record.status),
    "Invalid expense status."
  );

  if (record.paidDate) {
    assert(
      validDate(record.paidDate) &&
      record.paidDate >= record.date,
      "Invalid expense payment date."
    );
  }
}

function validateIncome(record) {
  assert(
    validAmount(record.amount),
    "Invalid income amount."
  );

  assert(
    validDate(record.date),
    "Invalid income date."
  );

  assert(
    typeof record.source === "string",
    "Invalid income source."
  );

  assert(
    ["Expected", "Received"].includes(record.status),
    "Invalid income status."
  );

  assert(
    validMonth(record.budgetMonth),
    "Invalid income budget month."
  );

  if (record.receivedDate) {
    assert(
      validDate(record.receivedDate),
      "Invalid income receipt date."
    );
  }
}

function validateDebt(record) {
  assert(
    validAmount(record.amount),
    "Invalid debt amount."
  );

  assert(
    typeof record.person === "string" &&
    record.person.trim(),
    "Invalid debt person."
  );

  assert(
    ["Borrowed", "Lent"].includes(record.type),
    "Invalid debt direction."
  );

  assert(
    validDate(record.date),
    "Invalid debt date."
  );

  assert(
    ["Active", "Settled"].includes(record.status),
    "Invalid debt status."
  );

  if (record.dueDate) {
    assert(
      validDate(record.dueDate) &&
      record.dueDate >= record.date,
      "Invalid debt due date."
    );
  }

  if (record.includePrincipalInCash !== undefined) {
    assert(
      typeof record.includePrincipalInCash === "boolean",
      "Invalid debt cash-flow flag."
    );
  }

  const repayments = record.repayments || [];

  assert(
    Array.isArray(repayments),
    "Invalid repayment history."
  );

  let total = 0;
  const ids = new Set();

  for (const payment of repayments) {
    assert(
      isObject(payment) &&
      typeof payment.id === "string" &&
      payment.id.length > 0 &&
      validAmount(payment.amount) &&
      validDate(payment.date) &&
      payment.date >= record.date,
      "Invalid debt repayment."
    );

    assert(
      !ids.has(payment.id),
      "Duplicate repayment ID."
    );

    ids.add(payment.id);
    total += Math.round(payment.amount * 100);
  }

  const principal = Math.round(record.amount * 100);

  assert(
    total <= principal,
    "Repayments exceed debt principal."
  );

  assert(
    record.status === (
      total === principal ? "Settled" : "Active"
    ),
    "Debt status does not match repayment history."
  );
}

function validateBudget(record) {
  assert(
    validMonth(record.month),
    "Invalid budget month."
  );

  assert(
    validNonNegative(record.amount),
    "Invalid budget amount."
  );

  assert(
    typeof record.category === "string" &&
    record.category.trim(),
    "Invalid budget category."
  );
}

function validateSettings(record) {
  if (record.key === "openingBalance") {
    assert(
      isObject(record.value) &&
      validNonNegative(record.value.amount) &&
      validDate(record.value.date),
      "Invalid opening bank balance."
    );
  }

  if (record.key === "savingsRecords") {
    assert(
      Array.isArray(record.value),
      "Invalid savings records."
    );

    const ids = new Set();
    const balances = new Map();

    for (const saving of record.value) {
      assert(
        isObject(saving) &&
        typeof saving.id === "string" &&
        saving.id.length > 0 &&
        validAmount(saving.amount) &&
        validDate(saving.date) &&
        ["Deposit", "Withdrawal"].includes(saving.type) &&
        typeof saving.destination === "string" &&
        saving.destination.trim(),
        "Invalid savings transaction."
      );

      assert(
        !ids.has(saving.id),
        "Duplicate savings transaction."
      );

      ids.add(saving.id);

      const amount = Math.round(saving.amount * 100);

      const change = saving.type === "Deposit"
        ? amount
        : -amount;

      balances.set(
        saving.destination,
        (balances.get(saving.destination) || 0) + change
      );
    }

    for (const balance of balances.values()) {
      assert(
        balance >= 0,
        "Savings withdrawals exceed contributions."
      );
    }
  }

  if (
    ["incomePlanLoaded", "budgetPlanLoaded"]
      .includes(record.key)
  ) {
    assert(
      typeof record.value === "boolean",
      "Invalid plan-loading setting."
    );
  }
}

const validators = {
  expenses: validateExpense,
  income: validateIncome,
  debts: validateDebt,
  budgets: validateBudget,
  settings: validateSettings
};

// Validate the complete backup structure.

export function validateBackup(backup) {
  assert(
    isObject(backup),
    "Invalid JSON backup."
  );

  assert(
    backup.app === APP_NAME,
    "This is not a FinTrack backup."
  );

  assert(
    backup.version === BACKUP_VERSION,
    "Unsupported backup version."
  );

  assert(
    typeof backup.exportedAt === "string" &&
    Number.isFinite(Date.parse(backup.exportedAt)),
    "Invalid backup creation date."
  );

  assert(
    isObject(backup.data),
    "Backup data is missing."
  );

  assert(
    Object.keys(backup.data).length === TABLE_NAMES.length,
    "Unexpected or missing database tables."
  );

  for (const name of TABLE_NAMES) {
    const records = backup.data[name];

    assert(
      Array.isArray(records),
      `Missing or invalid table: ${name}`
    );

    const keys = new Set();

    for (const record of records) {
      assert(
        isObject(record),
        `Invalid record in ${name}.`
      );

      const key = name === "settings"
        ? record.key
        : record.id;

      if (name === "settings") {
        assert(
          typeof key === "string" && key.length > 0,
          "Invalid settings key."
        );
      } else {
        assert(
          Number.isSafeInteger(key) && key > 0,
          `Invalid record ID in ${name}.`
        );
      }

      assert(
        !keys.has(key),
        `Duplicate record in ${name}.`
      );

      keys.add(key);

      validators[name](record);
    }
  }

  const budgetKeys = new Set();

  for (const budget of backup.data.budgets) {
    const key = JSON.stringify([
      budget.month,
      budget.category
    ]);

    assert(
      !budgetKeys.has(key),
      "Duplicate monthly category budget."
    );

    budgetKeys.add(key);
  }

  const counts = {};

  for (const name of TABLE_NAMES) {
    counts[name] = backup.data[name].length;
  }

  return {
    ...backup,
    counts
  };
}

// Read and validate a selected JSON file.

export async function readBackupFile(file) {
  assert(file, "No backup file selected.");

  assert(
    file.size <= 20 * 1024 * 1024,
    "Backup file exceeds the 20 MB limit."
  );

  let parsed;

  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error(
      "The selected file is not valid JSON."
    );
  }

  return validateBackup(parsed);
}

// Replace the database atomically.
// If any operation fails, Dexie rolls back
// the entire restore transaction.

export async function restoreBackup(backup) {
  const validated = validateBackup(backup);

  const tables = TABLE_NAMES.map(
    name => db.table(name)
  );

  await db.transaction("rw", tables, async () => {

    for (const name of TABLE_NAMES) {
      await db.table(name).clear();
    }

    for (const name of TABLE_NAMES) {
      const records = validated.data[name];

      if (records.length > 0) {
        await db.table(name).bulkAdd(records);
      }
    }

  });

  return validated.counts;
}
