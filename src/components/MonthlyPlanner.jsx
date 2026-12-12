
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import {
  Wallet,
  Target,
  CalendarDays,
  Pencil,
  Check,
  X,
  Plus,
  Trash2,
  TrendingUp,
  AlertTriangle,
  Copy
} from "lucide-react";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer
} from "recharts";

import { db } from "../db";

import {
  budgetCategories,
  recurringBudget,
  loadBudgetPlan,
  saveCategoryBudget
} from "../budgetPlan";

import "./ExpenseTracker.css";
import "./MonthlyPlanner.css";

const COLORS = [
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#ef4444",
  "#84cc16"
];

const money = value =>
  "₹" + Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });

const round = value =>
  Math.round(value * 100) / 100;

function currentMonth() {
  const d = new Date();

  return new Date(
    d.getTime() - d.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 7);
}

function previousMonth(month) {

  const [year, number] = month
    .split("-")
    .map(Number);

  const date = new Date(year, number - 2, 1);

  return (
    date.getFullYear() +
    "-" +
    String(date.getMonth() + 1).padStart(2, "0")
  );
}

export default function MonthlyPlanner() {

  const [month, setMonth] = useState(currentMonth);

  const [category, setCategory] = useState("Canteen");
  const [amount, setAmount] = useState("");

  const [editing, setEditing] = useState(null);
  const [editAmount, setEditAmount] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const data = useLiveQuery(async () => {

    const [budgets, expenses, incomes, debts, setting] =
      await Promise.all([
        db.budgets.toArray(),
        db.expenses.toArray(),
        db.income.toArray(),
        db.debts.toArray(),
        db.settings.get("budgetPlanLoaded")
      ]);

    return {
      budgets,
      expenses,
      incomes,
      debts,
      setting
    };

  }, []);

  const budgets = data?.budgets || [];
  const expenses = data?.expenses || [];
  const incomes = data?.incomes || [];
  const debts = data?.debts || [];

  const monthBudgets = budgets.filter(
    item => item.month === month
  );

  const monthExpenses = expenses.filter(
    item => item.date?.startsWith(month)
  );

  const monthIncome = incomes.filter(
    item => item.budgetMonth === month
  );

  const plannedIncome = round(
    monthIncome.reduce(
      (sum, item) => sum + item.amount, 0
    )
  );

  const receivedIncome = round(
    monthIncome
      .filter(item => item.status === "Received")
      .reduce(
        (sum, item) => sum + item.amount, 0
      )
  );

  const actualDebtPayments = round(
    debts
      .filter(debt => debt.type === "Borrowed")
      .reduce((sum, debt) => {

        const payments = (debt.repayments || [])
          .filter(payment =>
            payment.date?.startsWith(month)
          );

        return sum + payments.reduce(
          (total, payment) =>
            total + payment.amount,
          0
        );

      }, 0)
  );

  const actualByCategory = {};

  monthExpenses.forEach(item => {

    actualByCategory[item.category] =
      (actualByCategory[item.category] || 0)
      + item.amount;

  });

  actualByCategory["Debt Repayment"] =
    actualDebtPayments;

  const savingsTarget = round(
    monthBudgets
      .filter(item => item.category === "Savings")
      .reduce((sum, item) => sum + item.amount, 0)
  );

  const plannedExpenses = round(
    monthBudgets
      .filter(item => item.category !== "Savings")
      .reduce((sum, item) => sum + item.amount, 0)
  );

  const actualExpenses = round(
    monthExpenses.reduce(
      (sum, item) => sum + item.amount, 0
    )
  );

  const actualOutgo = round(
    actualExpenses + actualDebtPayments
  );

  const plannedBuffer = round(
    plannedIncome -
    plannedExpenses -
    savingsTarget
  );

  const categories = [...new Set([
    ...monthBudgets.map(item => item.category),
    ...Object.keys(actualByCategory)
      .filter(key => actualByCategory[key] > 0)
  ])].filter(item => item !== "Savings");

  const rows = categories.map(name => {

    const planned = round(
      monthBudgets
        .filter(item => item.category === name)
        .reduce(
          (sum, item) => sum + item.amount, 0
        )
    );

    const actual = round(
      actualByCategory[name] || 0
    );

    return {
      name,
      planned,
      actual,
      remaining: round(planned - actual)
    };

  });

  const overBudget = rows.filter(
    row => row.actual > row.planned
  );

  const chartData = monthBudgets
    .filter(item => item.amount > 0)
    .map(item => ({
      name: item.category,
      value: item.amount
    }));

  if (plannedBuffer > 0) {

    chartData.push({
      name: "Unallocated",
      value: plannedBuffer
    });

  }

  function clearMessages() {
    setError("");
    setMessage("");
  }

  async function importPlan() {

    clearMessages();

    try {

      const loaded = await loadBudgetPlan();

      setMessage(
        loaded
          ? "Financial plan loaded successfully."
          : "Financial plan is already loaded."
      );

      if (loaded) setMonth("2027-01");

    } catch (err) {
      setError(err.message);
    }
  }

  async function addBudget(event) {

    event.preventDefault();
    clearMessages();

    const value = round(Number(amount));

    if (
      amount.trim() === "" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      setError("Enter a valid budget amount.");
      return;
    }

    try {

      await saveCategoryBudget(
        month,
        category,
        value
      );

      setAmount("");
      setMessage("Budget saved successfully.");

    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(name, value) {
    clearMessages();
    setEditing(name);
    setEditAmount(String(value));
  }

  async function saveEdit() {

    clearMessages();

    const value = round(Number(editAmount));

    if (
      editAmount.trim() === "" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      setError("Enter a valid budget amount.");
      return;
    }

    try {

      await saveCategoryBudget(
        month,
        editing,
        value
      );

      setEditing(null);
      setMessage("Budget updated.");

    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteBudget(name) {

    if (!window.confirm(
      `Remove the ${name} budget for this month?`
    )) return;

    clearMessages();

    try {

      await db.budgets
        .where("month")
        .equals(month)
        .filter(item => item.category === name)
        .delete();

      setEditing(null);
      setMessage("Budget removed.");

    } catch (err) {
      setError(err.message);
    }
  }

  async function applyRecurringBudget() {

    if (!window.confirm(
      "Apply recurring budgets? Existing recurring " +
      "category amounts will be replaced."
    )) return;

    clearMessages();

    try {

      await db.transaction(
        "rw",
        db.budgets,
        async () => {

          for (const [name, value] of
            Object.entries(recurringBudget)) {

            await saveCategoryBudget(
              month,
              name,
              value
            );

          }
        }
      );

      setMessage("Recurring budget applied.");

    } catch (err) {
      setError(err.message);
    }
  }

  async function copyPreviousBudget() {

    clearMessages();

    const previous = previousMonth(month);

    const source = budgets.filter(
      item => item.month === previous
    );

    if (source.length === 0) {
      setError("Previous month has no budget.");
      return;
    }

    if (!window.confirm(
      "Copy all previous month budgets, including " +
      "one-time expenses? Matching categories " +
      "will be replaced."
    )) return;

    try {

      await db.transaction(
        "rw",
        db.budgets,
        async () => {

          for (const item of source) {

            await saveCategoryBudget(
              month,
              item.category,
              item.amount
            );

          }
        }
      );

      setMessage("Previous month budget copied.");

    } catch (err) {
      setError(err.message);
    }
  }

  function renderBudgetEditor(name) {

    return (
      <div className="budget-inline-editor">

        <input
          className="finance-input"
          type="number"
          min="0"
          step="0.01"
          value={editAmount}
          onChange={e =>
            setEditAmount(e.target.value)
          }
        />

        <button
          className="secondary-button"
          onClick={saveEdit}
          aria-label="Save budget"
        >
          <Check size={17} />
        </button>

        <button
          className="secondary-button"
          onClick={() => setEditing(null)}
          aria-label="Cancel edit"
        >
          <X size={17} />
        </button>

      </div>
    );
  }

  if (!data) {
    return (
      <section className="panel">
        Loading financial planner...
      </section>
    );
  }

  return (

    <div className="expense-page">

      <div className="expense-heading">

        <div>
          <h2>Monthly Planner</h2>
          <p className="muted">
            Plan your money before spending it.
          </p>
        </div>

        <input
          className="finance-input month-input"
          type="month"
          value={month}
          onChange={e => {
            if (!e.target.value) return;
            setMonth(e.target.value);
            setEditing(null);
            clearMessages();
          }}
        />

      </div>

      {!data.setting?.value && (

        <section className="panel">

          <h3>Load Your Financial Plan</h3>

          <p className="muted">
            Import your December to May budgets,
            savings targets and March trip.
          </p>

          <div className="form-actions">

            <button
              className="primary-button"
              onClick={importPlan}
            >
              <CalendarDays size={18} />
              Load Financial Plan
            </button>

          </div>

        </section>

      )}

      <div className="planner-summary">

        <div className="stat-card">
          <Wallet size={22} />
          <p>Planned Income</p>
          <h2 className="positive">
            {money(plannedIncome)}
          </h2>
          <small className="muted">
            Received: {money(receivedIncome)}
          </small>
        </div>

        <div className="stat-card">
          <CalendarDays size={22} />
          <p>Expense Budget</p>
          <h2>{money(plannedExpenses)}</h2>
          <small className="muted">
            Includes planned debt repayments
          </small>
        </div>

        <div className="stat-card">
          <Target size={22} />
          <p>Savings Target</p>
          <h2 className="savings-color">
            {money(savingsTarget)}
          </h2>
        </div>

        <div className="stat-card">
          <TrendingUp size={22} />
          <p>Planned Buffer</p>
          <h2 className={
            plannedBuffer >= 0
              ? "positive"
              : "negative"
          }>
            {money(plannedBuffer)}
          </h2>
          <small className="muted">
            Before previous month reserves
          </small>
        </div>

      </div>

      {plannedBuffer < 0 && (

        <div className="planner-warning">
          <AlertTriangle size={20} />
          <div>
            <strong>
              Carry-forward funding required
            </strong>
            <p>
              Your plan exceeds this month's income
              by {money(Math.abs(plannedBuffer))}.
              Previous reserves may cover this.
            </p>
          </div>
        </div>

      )}

      <section className="panel">

        <h3>Monthly Allocation</h3>

        {chartData.length > 0 ? (

          <div className="planner-chart">

            <div className="planner-chart-area">

              <ResponsiveContainer
                width="100%"
                height={260}
              >

                <PieChart>

                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={65}
                    outerRadius={100}
                    paddingAngle={2}
                  >

                    {chartData.map((item, index) => (
                      <Cell
                        key={item.name}
                        fill={
                          COLORS[index % COLORS.length]
                        }
                      />
                    ))}

                  </Pie>

                  <Tooltip
                    formatter={value => money(value)}
                    contentStyle={{
                      background: "var(--bg)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      color: "var(--text)"
                    }}
                  />

                </PieChart>

              </ResponsiveContainer>

            </div>

            <div className="planner-legend">

              {chartData.map((item, index) => (

                <div
                  className="planner-legend-row"
                  key={item.name}
                >

                  <span
                    className="legend-dot"
                    style={{
                      background:
                        COLORS[index % COLORS.length]
                    }}
                  />

                  <span>{item.name}</span>

                  <strong>{money(item.value)}</strong>

                </div>

              ))}

            </div>

          </div>

        ) : (

          <div className="empty-state">
            No planned allocations yet.
          </div>

        )}

      </section>

      <section className="panel">

        <h3>Add or Update Budget</h3>

        <form onSubmit={addBudget}>

          <div className="form-grid">

            <label>
              Category

              <select
                className="finance-input"
                value={category}
                onChange={e =>
                  setCategory(e.target.value)
                }
              >

                {budgetCategories.map(name => (
                  <option key={name}>{name}</option>
                ))}

              </select>

            </label>

            <label>
              Monthly Budget (₹)

              <input
                className="finance-input"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                placeholder="Enter amount"
                onChange={e =>
                  setAmount(e.target.value)
                }
                required
              />

            </label>

          </div>

          <div className="form-actions">

            <button
              className="primary-button"
              type="submit"
            >
              <Plus size={18} />
              Save Budget
            </button>

          </div>

        </form>

        <div className="planner-tools">

          <button
            className="secondary-button"
            onClick={applyRecurringBudget}
          >
            <CalendarDays size={16} />
            Apply Regular Budget
          </button>

          <button
            className="secondary-button"
            onClick={copyPreviousBudget}
          >
            <Copy size={16} />
            Copy Previous Month
          </button>

        </div>

        {message && (
          <p className="success-message">
            {message}
          </p>
        )}

        {error && (
          <p className="form-error">
            {error}
          </p>
        )}

      </section>

      <section className="panel">

        <div className="transaction-heading">
          <h3>Planned vs Actual</h3>
          <span className="muted">
            {rows.length} categories
          </span>
        </div>

        <div className="planner-total">

          <div>
            <p className="muted">Actual Outgo</p>
            <h2>{money(actualOutgo)}</h2>
          </div>

          <div>
            <p className="muted">Budget Remaining</p>
            <h2 className={
              plannedExpenses - actualOutgo >= 0
                ? "positive"
                : "negative"
            }>
              {money(plannedExpenses - actualOutgo)}
            </h2>
          </div>

        </div>

        {overBudget.length > 0 && (

          <p className="form-error">
            {overBudget.length} categories
            are over budget.
          </p>

        )}

        {rows.length === 0 && (

          <div className="empty-state">
            No category budgets or expenses yet.
          </div>

        )}

        {rows.map(row => {

          const percentage = row.planned > 0
            ? row.actual / row.planned * 100
            : row.actual > 0 ? 100 : 0;

          const color =
            row.actual > row.planned
              ? "#ef4444"
              : percentage >= 80
                ? "#f59e0b"
                : "#10b981";

          return (

            <div
              className="budget-row"
              key={row.name}
            >

              <div className="budget-row-heading">

                <strong>{row.name}</strong>

                <div className="transaction-actions">

                  <button
                    aria-label="Edit budget"
                    onClick={() =>
                      startEdit(row.name, row.planned)
                    }
                  >
                    <Pencil size={15} />
                  </button>

                  <button
                    className="delete-button"
                    aria-label="Delete budget"
                    onClick={() =>
                      deleteBudget(row.name)
                    }
                  >
                    <Trash2 size={15} />
                  </button>

                </div>

              </div>

              <div className="budget-values">

                <span>
                  Used: {money(row.actual)}
                </span>

                <span>
                  Budget: {money(row.planned)}
                </span>

              </div>

              <div className="budget-progress">

                <div
                  style={{
                    width:
                      `${Math.min(100, percentage)}%`,
                    background: color
                  }}
                />

              </div>

              <div className="budget-values">

                <span className={
                  row.remaining >= 0
                    ? "positive"
                    : "negative"
                }>
                  {row.remaining >= 0
                    ? `${money(row.remaining)} left`
                    : `${money(-row.remaining)} over`}
                </span>

                <span>
                  {row.planned > 0
                    ? `${Math.round(percentage)}% used`
                    : "No budget allocated"}
                </span>

              </div>

              {editing === row.name &&
                renderBudgetEditor(row.name)}

            </div>

          );
        })}

      </section>

      <section className="panel">

        <div className="transaction-heading">

          <h3>Monthly Savings Target</h3>

          <button
            className="secondary-button"
            onClick={() =>
              startEdit("Savings", savingsTarget)
            }
          >
            <Pencil size={16} /> Edit
          </button>

        </div>

        <div className="savings-target-value">
          <Target size={30} />
          <h2>{money(savingsTarget)}</h2>
        </div>

        <p className="muted">
          This is your planned savings allocation,
          not a confirmed investment or deposit.
        </p>

        {editing === "Savings" &&
          renderBudgetEditor("Savings")}

      </section>

    </div>
  );
}
