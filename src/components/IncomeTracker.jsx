
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import {
  Wallet, Clock, CheckCircle, Plus,
  Pencil, Trash2, ArrowDownLeft,
  CalendarDays, X
} from "lucide-react";

import { db } from "../db";
import { loadIncomePlan } from "../incomePlan";
import "./ExpenseTracker.css";

const sources = [
  "Allowance",
  "Grant",
  "Family",
  "Internship",
  "Freelancing",
  "Scholarship",
  "Other"
];

const money = value =>
  "₹" + Number(value).toLocaleString("en-IN");

function today() {
  const d = new Date();
  return new Date(
    d.getTime() - d.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}

function emptyForm() {
  return {
    amount: "",
    source: "Allowance",
    description: "",
    date: today(),
    budgetMonth: today().slice(0, 7),
    status: "Expected",
    receivedDate: ""
  };
}

export default function IncomeTracker() {

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [month, setMonth] = useState(
    today().slice(0, 7)
  );
  const [filter, setFilter] = useState("All");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const incomes = useLiveQuery(
    () => db.income.toArray(),
    [],
    []
  );

  const planLoaded = useLiveQuery(
    () => db.settings.get("incomePlanLoaded"),
    []
  );

  const monthlyIncome = incomes.filter(
    item => item.budgetMonth === month
  );

  const total = monthlyIncome.reduce(
    (sum, item) => sum + item.amount, 0
  );

  const received = monthlyIncome
    .filter(item => item.status === "Received")
    .reduce((sum, item) => sum + item.amount, 0);

  const pending = total - received;

  const visibleIncome = monthlyIncome
    .filter(item =>
      filter === "All" || item.status === filter
    )
    .sort((a, b) =>
      a.date.localeCompare(b.date)
    );

  function updateField(event) {

    const { name, value } = event.target;

    setForm(previous => ({
      ...previous,
      [name]: value
    }));
  }

  async function saveIncome(event) {

    event.preventDefault();
    setError("");
    setMessage("");

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid income amount.");
      return;
    }

    const income = {
      ...form,
      amount: Math.round(amount * 100) / 100,
      receivedDate:
        form.status === "Received"
          ? form.receivedDate || today()
          : ""
    };

    try {

      if (editingId !== null) {
        await db.income.update(editingId, income);
        setMessage("Income updated successfully.");
      } else {
        await db.income.add(income);
        setMessage("Income added successfully.");
      }

      setMonth(income.budgetMonth);
      setForm(emptyForm());
      setEditingId(null);
      setFilter("All");

    } catch (err) {
      setError(err.message);
    }
  }

  async function importPlan() {

    setError("");
    setMessage("");

    try {

      const loaded = await loadIncomePlan();

      if (loaded) {
        setMessage("Your income plan has been loaded.");
        setMonth("2026-12");
      } else {
        setMessage("Income plan is already loaded.");
      }

    } catch (err) {
      setError(err.message);
    }
  }

  async function markReceived(id) {

    try {

      await db.income.update(id, {
        status: "Received",
        receivedDate: today()
      });

      setMessage("Income marked as received.");

    } catch (err) {
      setError(err.message);
    }
  }

  function editIncome(item) {

    setEditingId(item.id);

    setForm({
      amount: item.amount,
      source: item.source,
      description: item.description || "",
      date: item.date,
      budgetMonth: item.budgetMonth,
      status: item.status,
      receivedDate: item.receivedDate || ""
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  async function deleteIncome(id) {

    if (!window.confirm("Delete this income entry?")) {
      return;
    }

    try {

      await db.income.delete(id);

      if (editingId === id) {
        setEditingId(null);
        setForm(emptyForm());
      }

    } catch (err) {
      setError(err.message);
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
  }

  return (

    <div className="expense-page">

      <div className="expense-heading">

        <div>
          <h2>Income Tracker</h2>
          <p className="muted">
            Track expected and received money.
          </p>
        </div>

        <input
          type="month"
          className="finance-input month-input"
          value={month}
          onChange={e => setMonth(e.target.value)}
        />

      </div>

      {!planLoaded?.value && (

        <section className="panel">

          <h3>Load Your Financial Plan</h3>

          <p className="muted">
            Import your planned grants, monthly
            allowances and March trip contribution.
          </p>

          <div className="form-actions">

            <button
              className="primary-button"
              onClick={importPlan}
            >
              <CalendarDays size={18} />
              Load December–May Plan
            </button>

          </div>

        </section>

      )}

      <div className="expense-summary">

        <div className="stat-card">
          <Wallet size={22} />
          <p>Total Planned Income</p>
          <h2>{money(total)}</h2>
        </div>

        <div className="stat-card">
          <ArrowDownLeft size={22} />
          <p>Received</p>
          <h2 className="positive">
            {money(received)}
          </h2>
        </div>

        <div className="stat-card">
          <Clock size={22} />
          <p>Pending</p>
          <h2 className="pending">
            {money(pending)}
          </h2>
        </div>

      </div>

      <section className="panel">

        <h3>
          {editingId !== null
            ? "Edit Income"
            : "Add Income"}
        </h3>

        <form onSubmit={saveIncome}>

          <div className="form-grid">

            <label>
              Amount (₹)

              <input
                className="finance-input amount-input"
                type="number"
                name="amount"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={form.amount}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Income Source

              <select
                className="finance-input"
                name="source"
                value={form.source}
                onChange={updateField}
              >
                {sources.map(source => (
                  <option key={source}>
                    {source}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Expected Receipt Date

              <input
                className="finance-input"
                type="date"
                name="date"
                value={form.date}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Budget Month

              <input
                className="finance-input"
                type="month"
                name="budgetMonth"
                value={form.budgetMonth}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Status

              <select
                className="finance-input"
                name="status"
                value={form.status}
                onChange={updateField}
              >
                <option>Expected</option>
                <option>Received</option>
              </select>
            </label>

            {form.status === "Received" && (

              <label>
                Actual Receipt Date

                <input
                  className="finance-input"
                  type="date"
                  name="receivedDate"
                  value={form.receivedDate}
                  onChange={updateField}
                />
              </label>

            )}

            <label className="full-width">
              Description

              <input
                className="finance-input"
                type="text"
                name="description"
                placeholder="Monthly allowance, grant..."
                value={form.description}
                onChange={updateField}
              />
            </label>

          </div>

          <div className="form-actions">

            <button
              type="submit"
              className="primary-button"
            >
              <Plus size={18} />

              {editingId !== null
                ? "Save Changes"
                : "Add Income"}

            </button>

            {editingId !== null && (

              <button
                type="button"
                className="secondary-button"
                onClick={cancelEdit}
              >
                <X size={18} /> Cancel
              </button>

            )}

          </div>

        </form>

        {message && (
          <p className="success-message">
            {message}
          </p>
        )}

        {error && (
          <p className="form-error">{error}</p>
        )}

      </section>

      <section className="panel">

        <div className="transaction-heading">

          <h3>Income ({visibleIncome.length})</h3>

          <select
            className="finance-input filter-input"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option>All</option>
            <option>Expected</option>
            <option>Received</option>
          </select>

        </div>

        {visibleIncome.length === 0 ? (

          <div className="empty-state">
            <Wallet size={40} />
            <h3>No income records</h3>
            <p>Add income or select another month.</p>
          </div>

        ) : (

          visibleIncome.map(item => (

            <div
              className="transaction-row"
              key={item.id}
            >

              <div className="transaction-icon">
                <ArrowDownLeft size={21} />
              </div>

              <div className="transaction-details">

                <strong>{item.source}</strong>

                <p>{item.description}</p>

                <small>Expected: {item.date}</small>

                {item.receivedDate && (
                  <p>Received: {item.receivedDate}</p>
                )}

              </div>

              <div className="transaction-amount">

                <strong className="positive">
                  {money(item.amount)}
                </strong>

                <span className={
                  item.status === "Received"
                    ? "status-paid"
                    : "status-unpaid"
                }>
                  {item.status}
                </span>

              </div>

              <div className="transaction-actions">

                {item.status === "Expected" && (

                  <button
                    title="Mark as received"
                    aria-label="Mark as received"
                    onClick={() =>
                      markReceived(item.id)
                    }
                  >
                    <CheckCircle size={18} />
                  </button>

                )}

                <button
                  title="Edit income"
                  aria-label="Edit income"
                  onClick={() => editIncome(item)}
                >
                  <Pencil size={17} />
                </button>

                <button
                  title="Delete income"
                  aria-label="Delete income"
                  className="delete-button"
                  onClick={() =>
                    deleteIncome(item.id)
                  }
                >
                  <Trash2 size={17} />
                </button>

              </div>

            </div>

          ))

        )}

      </section>

    </div>
  );
}

