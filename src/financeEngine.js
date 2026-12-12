
import { db } from "./db";

export const money = value =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  });

export const round = value =>
  Math.round(value * 100) / 100;

export const sum = (items, fn) =>
  round(items.reduce(
    (total, item) => total + Number(fn(item) || 0),
    0
  ));

export function today() {
  const d = new Date();

  return new Date(
    d.getTime() - d.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}

export const months = [
  "2026-12",
  "2027-01",
  "2027-02",
  "2027-03",
  "2027-04",
  "2027-05"
];

export function monthLabel(month) {
  const [year, number] = month.split("-").map(Number);

  return new Date(year, number - 1, 1)
    .toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric"
    });
}

export function isPaid(expense) {
  return String(expense.status)
    .toLowerCase() === "paid";
}

export function paymentDate(expense) {
  return expense.paidDate ||
    expense.paymentDate ||
    expense.date;
}

export function debtRemaining(debt) {
  return Math.max(
    0,
    round(
      Number(debt.amount) -
      sum(debt.repayments || [], p => p.amount)
    )
  );
}

export async function getFinancialData() {
  const [
    expenses,
    incomes,
    debts,
    budgets,
    opening,
    savings
  ] = await Promise.all([
    db.expenses.toArray(),
    db.income.toArray(),
    db.debts.toArray(),
    db.budgets.toArray(),
    db.settings.get("openingBalance"),
    db.settings.get("savingsRecords")
  ]);

  return {
    expenses,
    incomes,
    debts,
    budgets,
    opening: opening?.value || null,
    savings: savings?.value || []
  };
}

export async function saveOpeningBalance(value) {
  await db.settings.put({
    key: "openingBalance",
    value
  });
}

export async function addSaving(record) {
  await db.transaction(
    "rw",
    db.settings,
    async () => {
      const old = await db.settings.get(
        "savingsRecords"
      );

      const records = old?.value || [];

      const balance = sum(
        records.filter(r =>
          r.destination === record.destination
        ),
        r => r.type === "Deposit"
          ? r.amount
          : -r.amount
      );

      if (
        record.type === "Withdrawal" &&
        record.amount > balance
      ) {
        throw new Error(
          "Withdrawal exceeds recorded savings."
        );
      }

      await db.settings.put({
        key: "savingsRecords",
        value: [
          ...records,
          {
            ...record,
            id: crypto.randomUUID()
          }
        ]
      });
    }
  );
}

export async function deleteSaving(id) {
  await db.transaction(
    "rw",
    db.settings,
    async () => {
      const old = await db.settings.get(
        "savingsRecords"
      );

      const records = (old?.value || [])
        .filter(r => r.id !== id);

      const destinations = [
        ...new Set(records.map(r => r.destination))
      ];

      for (const destination of destinations) {
        const balance = sum(
          records.filter(r =>
            r.destination === destination
          ),
          r => r.type === "Deposit"
            ? r.amount
            : -r.amount
        );

        if (balance < 0) {
          throw new Error(
            "Delete related withdrawals first."
          );
        }
      }

      await db.settings.put({
        key: "savingsRecords",
        value: records
      });
    }
  );
}

export function getSavingsBalance(records) {
  return sum(
    records.filter(r => r.date <= today()),
    r => r.type === "Deposit"
      ? r.amount
      : -r.amount
  );
}

// Convert all confirmed cash movements
// into a common transaction format.

export function buildCashEvents(data) {
  const events = [];

  for (const income of data.incomes) {
    if (income.status !== "Received") continue;

    events.push({
      date: income.receivedDate || income.date,
      label: income.description || income.source,
      type: "Income",
      amount: Number(income.amount)
    });
  }

  for (const expense of data.expenses) {
    if (!isPaid(expense)) continue;

    // Debt repayments and savings transfers
    // belong in their dedicated trackers.

    if ([
      "Debt Repayment",
      "Savings"
    ].includes(expense.category)) continue;

    events.push({
      date: paymentDate(expense),
      label: expense.description || expense.category,
      type: "Expense",
      amount: -Number(expense.amount)
    });
  }

  for (const debt of data.debts) {

    // Existing debts are treated as historical.
    // Only explicitly confirmed new borrowing
    // or lending changes the opening balance.

    if (debt.includePrincipalInCash === true) {
      events.push({
        date: debt.date,
        label: debt.person,
        type: debt.type === "Borrowed"
          ? "Borrowing"
          : "Lending",
        amount: debt.type === "Borrowed"
          ? Number(debt.amount)
          : -Number(debt.amount)
      });
    }

    for (const payment of debt.repayments || []) {
      events.push({
        date: payment.date,
        label: debt.person,
        type: "Debt Repayment",
        amount: debt.type === "Borrowed"
          ? -Number(payment.amount)
          : Number(payment.amount)
      });
    }
  }

  for (const saving of data.savings) {

    // Savings kept inside ICICI are earmarked,
    // not transferred out of the bank.

    if (saving.destination === "ICICI Reserve") {
      continue;
    }

    events.push({
      date: saving.date,
      label: saving.destination,
      type: "Savings Transfer",
      amount: saving.type === "Deposit"
        ? -Number(saving.amount)
        : Number(saving.amount)
    });
  }

  return events
    .filter(e => e.date && Number.isFinite(e.amount))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function calculateDashboard(data, month) {
  const events = buildCashEvents(data);
  const now = today();

  const opening = data.opening;

  const bankBalance = opening
    ? round(
        Number(opening.amount) +
        sum(
          events.filter(e =>
            e.date >= opening.date &&
            e.date <= now
          ),
          e => e.amount
        )
      )
    : null;

  const savingsBalance = getSavingsBalance(
    data.savings
  );

  const earmarkedReserve = getSavingsBalance(
    data.savings.filter(
      s => s.destination === "ICICI Reserve"
    )
  );

  const availableBalance = bankBalance === null
    ? null
    : round(bankBalance - earmarkedReserve);

  const payable = sum(
    data.debts.filter(d => d.type === "Borrowed"),
    debtRemaining
  );

  const receivable = sum(
    data.debts.filter(d => d.type === "Lent"),
    debtRemaining
  );

  const unpaid = sum(
    data.expenses.filter(e =>
      !isPaid(e) && e.date <= now &&
      !["Debt Repayment", "Savings"]
        .includes(e.category)
    ),
    e => e.amount
  );

  const monthEvents = events.filter(e =>
    e.date.startsWith(month) &&
    e.date <= now
  );

  const income = sum(
    monthEvents.filter(e => e.type === "Income"),
    e => e.amount
  );

  const expenses = sum(
    monthEvents.filter(e => e.type === "Expense"),
    e => -e.amount
  );

  const cashIn = sum(
    monthEvents.filter(e => e.amount > 0),
    e => e.amount
  );

  const cashOut = sum(
    monthEvents.filter(e => e.amount < 0),
    e => -e.amount
  );

  const savingsTarget = sum(
    data.budgets.filter(b =>
      b.month === month &&
      b.category === "Savings"
    ),
    b => b.amount
  );

  const savedThisMonth = sum(
    data.savings.filter(s =>
      s.date.startsWith(month) &&
      s.date <= now
    ),
    s => s.type === "Deposit"
      ? s.amount
      : -s.amount
  );

  return {
    bankBalance,
    availableBalance,
    savingsBalance,
    earmarkedReserve,
    payable,
    receivable,
    unpaid,
    income,
    expenses,
    cashIn,
    cashOut,
    netCashFlow: round(cashIn - cashOut),
    savingsTarget,
    savedThisMonth,
    events: monthEvents.reverse()
  };
}

// Baseline forecast from the monthly plan.
// This is not a live bank-balance prediction.

export function buildProjection(data) {
  let reserve = 0;
  let calendarReserve = 0;
  let cumulativeSavings = 0;

  return months.map(month => {
    const plannedIncome = sum(
      data.incomes.filter(i =>
        i.budgetMonth === month
      ),
      i => i.amount
    );

    const receiptIncome = sum(
      data.incomes.filter(i => {
        const date = i.status === "Received"
          ? i.receivedDate || i.date
          : i.date;

        return date?.startsWith(month);
      }),
      i => i.amount
    );

    const expenses = sum(
      data.budgets.filter(b =>
        b.month === month &&
        b.category !== "Savings"
      ),
      b => b.amount
    );

    const savings = sum(
      data.budgets.filter(b =>
        b.month === month &&
        b.category === "Savings"
      ),
      b => b.amount
    );

    reserve = round(
      reserve + plannedIncome - expenses - savings
    );

    calendarReserve = round(
      calendarReserve +
      receiptIncome -
      expenses -
      savings
    );

    cumulativeSavings = round(
      cumulativeSavings + savings
    );

    return {
      month,
      label: monthLabel(month),
      income: plannedIncome,
      receiptIncome,
      expenses,
      savings,
      reserve,
      calendarReserve,
      cumulativeSavings
    };
  });
}
