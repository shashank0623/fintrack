
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  HandCoins, ArrowUpRight, ArrowDownLeft,
  Plus, Pencil, Trash2, CheckCircle,
  Wallet, History, X
} from "lucide-react";

import { db } from "../db";
import "./ExpenseTracker.css";

const money = value =>
  "₹" + Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });

const round = value =>
  Math.round(value * 100) / 100;

function today() {
  const d = new Date();
  return new Date(
    d.getTime() - d.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}

function emptyForm() {
  return {
    person: "",
    amount: "",
    type: "Borrowed",
    date: today(),
    dueDate: "",
    description: "",
    includePrincipalInCash: false
  };
}

function repaid(debt) {
  return round(
    (debt.repayments || []).reduce(
      (sum, payment) => sum + payment.amount, 0
    )
  );
}

function remaining(debt) {
  return Math.max(
    0, round(debt.amount - repaid(debt))
  );
}

export default function DebtTracker() {

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState("Active");
  const [direction, setDirection] = useState("All");

  const [paymentId, setPaymentId] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(today());
  const [paymentNote, setPaymentNote] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const debts = useLiveQuery(
    () => db.debts.toArray(),
    [],
    []
  );

  const owed = round(debts
    .filter(d => d.type === "Borrowed")
    .reduce((sum, d) => sum + remaining(d), 0));

  const receivable = round(debts
    .filter(d => d.type === "Lent")
    .reduce((sum, d) => sum + remaining(d), 0));

  const activeCount = debts.filter(
    d => remaining(d) > 0
  ).length;

  const visibleDebts = debts
    .filter(d =>
      filter === "All" ||
      (filter === "Active" && remaining(d) > 0) ||
      (filter === "Settled" && remaining(d) === 0)
    )
    .filter(d =>
      direction === "All" || d.type === direction
    )
    .sort((a, b) => b.id - a.id);

  function updateField(event) {

  const {
    name,
    value,
    type,
    checked
  } = event.target;

  setForm(previous => ({
    ...previous,
    [name]: type === "checkbox"
      ? checked
      : value
  }));

}

  function resetForm() {
    setForm(emptyForm());
    setEditingId(null);
  }

  async function saveDebt(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const amount = round(Number(form.amount));
    if (!form.date || form.date > today()) {
  setError("Enter a valid debt transaction date.");
  return;
}

if (
  form.dueDate &&
  form.dueDate < form.date
) {
  setError("Due date cannot be before debt date.");
  return;
}

    if (
      !form.person.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError("Enter a name and valid amount.");
      return;
    }

    try {
      await db.transaction("rw", db.debts, async () => {

        const old = editingId !== null
          ? await db.debts.get(editingId)
          : null;

        if (editingId !== null && !old) {
          throw new Error("Debt record not found.");
        }

        const payments = old?.repayments || [];
        const paid = repaid({ repayments: payments });

        if (amount < paid) {
          throw new Error(
            "Amount cannot be less than repayments."
          );
        }

        if (
          old && payments.length > 0 &&
          old.type !== form.type
        ) {
          throw new Error(
            "Cannot change debt direction after repayments."
          );
        }

        if (payments.some(p => p.date < form.date)) {
          throw new Error(
            "Debt date cannot be after a repayment."
          );
        }

        const record = {
          ...form,
          person: form.person.trim(),
          amount,
          repayments: payments,
          status: amount === paid ? "Settled" : "Active"
        };

        if (old) {
          await db.debts.update(editingId, record);
        } else {
          await db.debts.add(record);
        }
      });

      setMessage("Debt saved successfully.");
      setFilter("All");
      setDirection("All");
      resetForm();

    } catch (err) {
      setError(err.message);
    }
  }

 
function editDebt(debt) {
  setEditingId(debt.id);

  setForm({
    person: debt.person,
    amount: debt.amount,
    type: debt.type,
    date: debt.date,
    dueDate: debt.dueDate || "",
    description: debt.description || "",
    includePrincipalInCash:
      debt.includePrincipalInCash === true
  });

  setError("");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


  async function deleteDebt(id) {
    if (!window.confirm(
      "Delete this debt and its repayment history?"
    )) return;

    try {
      await db.debts.delete(id);

      if (editingId === id) resetForm();
      if (paymentId === id) setPaymentId(null);

      setMessage("Debt deleted.");
    } catch (err) {
      setError(err.message);
    }
  }

  function openPayment(debt, full = false) {
    setError("");
    setPaymentId(debt.id);
    setPaymentAmount(
      full ? String(remaining(debt)) : ""
    );
    setPaymentDate(today());
    setPaymentNote("");
  }

  async function savePayment(event, id) {
    event.preventDefault();
    setError("");
    setMessage("");

    const amount = round(Number(paymentAmount));

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid repayment amount.");
      return;
    }

    try {
      await db.transaction("rw", db.debts, async () => {

        const debt = await db.debts.get(id);

        if (!debt) {
          throw new Error("Debt not found.");
        }

        if (amount > remaining(debt)) {
          throw new Error(
            "Repayment exceeds outstanding balance."
          );
        }

        if (
          paymentDate < debt.date ||
          paymentDate > today()
        ) {
          throw new Error("Invalid repayment date.");
        }

        const payments = [
          ...(debt.repayments || []),
          {
            id: crypto.randomUUID(),
            amount,
            date: paymentDate,
            note: paymentNote
          }
        ];

        const updated = {
          ...debt,
          repayments: payments
        };

        await db.debts.update(id, {
          repayments: payments,
          status: remaining(updated) === 0
            ? "Settled"
            : "Active"
        });
      });

      setPaymentId(null);
      setPaymentAmount("");
      setMessage("Repayment recorded successfully.");

    } catch (err) {
      setError(err.message);
    }
  }

  async function undoPayment(debtId, repaymentId) {
    if (!window.confirm(
      "Remove this repayment and restore the balance?"
    )) return;

    try {
      await db.transaction("rw", db.debts, async () => {
        const debt = await db.debts.get(debtId);

        if (!debt) {
          throw new Error("Debt not found.");
        }

        const payments = (debt.repayments || [])
          .filter(p => p.id !== repaymentId);

        const updated = {
          ...debt,
          repayments: payments
        };

        await db.debts.update(debtId, {
          repayments: payments,
          status: remaining(updated) === 0
            ? "Settled"
            : "Active"
        });
      });

      setMessage("Repayment removed.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="expense-page">

      <div className="expense-heading">
        <div>
          <h2>Debt Tracker</h2>
          <p className="muted">
            Manage borrowing, lending and repayments.
          </p>
        </div>
        <span className="muted">
          {activeCount} active debts
        </span>
      </div>

      <div className="expense-summary">

        <div className="stat-card">
          <ArrowUpRight size={22} />
          <p>I Owe</p>
          <h2 className="negative">{money(owed)}</h2>
        </div>

        <div className="stat-card">
          <ArrowDownLeft size={22} />
          <p>Owed to Me</p>
          <h2 className="positive">{money(receivable)}</h2>
        </div>

        <div className="stat-card">
          <Wallet size={22} />
          <p>Net Position</p>
          <h2 className={
            receivable - owed >= 0
              ? "positive"
              : "negative"
          }>
            {money(receivable - owed)}
          </h2>
        </div>

      </div>

      <section className="panel">

        <h3>
          {editingId !== null ? "Edit Debt" : "Add Debt"}
        </h3>

        <form onSubmit={saveDebt}>

          <div className="form-grid">

            <label>
              Person's Name
              <input
                className="finance-input"
                name="person"
                placeholder="Enter name"
                value={form.person}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Amount (₹)
              <input
                className="finance-input"
                type="number"
                name="amount"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Debt Type
              <select
                className="finance-input"
                name="type"
                value={form.type}
                onChange={updateField}
              >
                <option value="Borrowed">
                  I owe someone
                </option>
                <option value="Lent">
                  Someone owes me
                </option>
              </select>
            </label>

            <label>
              Debt Date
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
              Due Date (optional)
              <input
                className="finance-input"
                type="date"
                name="dueDate"
                min={form.date}
                value={form.dueDate}
                onChange={updateField}
              />
            </label>

            <label>
              Description
              <input
                className="finance-input"
                name="description"
                placeholder="Reason for debt"
                value={form.description}
                onChange={updateField}
              />
            </label>

<label
  className="full-width"
  style={{
    display: "flex",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px",
    border: "1px solid var(--border)",
    borderRadius: "10px"
  }}
>
  <input
    type="checkbox"
    name="includePrincipalInCash"
    checked={form.includePrincipalInCash}
    onChange={updateField}
    style={{
      accentColor: "#10b981",
      marginTop: "4px"
    }}
  />

  <span>
    <strong>
      Include principal in bank cash flow
    </strong>

    <small
      className="muted"
      style={{
        display: "block",
        marginTop: "6px",
        lineHeight: "1.6"
      }}
    >
      {form.type === "Borrowed"
        ? "Select if money was received into your bank account."
        : "Select if money was transferred out of your bank account."}

      {" "}Leave unchecked for historical debts
      or transactions already recorded elsewhere.
    </small>
  </span>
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
                : "Add Debt"}
            </button>

            {editingId !== null && (
              <button
                type="button"
                className="secondary-button"
                onClick={resetForm}
              >
                <X size={18} /> Cancel
              </button>
            )}

          </div>
        </form>

      </section>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="success-message" role="status">
          {message}
        </p>
      )}

      <section className="panel">

        <h3>Debt Records ({visibleDebts.length})</h3>

        <div className="debt-filters">

          <select
            className="finance-input"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option>Active</option>
            <option>Settled</option>
            <option>All</option>
          </select>

          <select
            className="finance-input"
            value={direction}
            onChange={e => setDirection(e.target.value)}
          >
            <option value="All">All Types</option>
            <option value="Borrowed">I Owe</option>
            <option value="Lent">Owed to Me</option>
          </select>

        </div>

        {visibleDebts.length === 0 && (
          <div className="empty-state">
            <HandCoins size={40} />
            <h3>No debt records</h3>
            <p>Add a debt or change the filters.</p>
          </div>
        )}

        {visibleDebts.map(debt => {

          const balance = remaining(debt);
          const paid = repaid(debt);
          const progress = Math.min(
            100, paid / debt.amount * 100
          );

          return (
            <div className="debt-card" key={debt.id}>

              <div className="debt-top">

                <div className="transaction-icon">
                  {debt.person[0].toUpperCase()}
                </div>

                <div className="transaction-details">
                  <strong>{debt.person}</strong>
                  <p>
                    {debt.type === "Borrowed"
                      ? "I owe"
                      : "Owed to me"}
                  </p>
                  <small>{debt.description}</small>
                  
<p>Recorded: {debt.date}</p>

<p className="muted">
  {debt.includePrincipalInCash === true
    ? "Principal included in cash flow"
    : "Principal excluded from cash flow"}
</p>

{debt.dueDate && (
  <p>Due: {debt.dueDate}</p>
)}

                </div>

                <div className="transaction-amount">
                  <strong className={
                    debt.type === "Borrowed"
                      ? "negative"
                      : "positive"
                  }>
                    {money(balance)}
                  </strong>
                  <span className={
                    balance === 0
                      ? "status-paid"
                      : "status-unpaid"
                  }>
                    {balance === 0 ? "Settled" : "Active"}
                  </span>
                </div>

              </div>

              <div className="debt-progress-label">
                <span>Repaid: {money(paid)}</span>
                <span>Total: {money(debt.amount)}</span>
              </div>

              <div className="debt-progress">
                <div style={{ width: `${progress}%` }} />
              </div>

              <div className="debt-buttons">

                {balance > 0 && (
                  <>
                    <button
                      className="primary-button"
                      onClick={() => openPayment(debt)}
                    >
                      <Plus size={16} /> Repayment
                    </button>

                    <button
                      className="secondary-button"
                      onClick={() => openPayment(debt, true)}
                    >
                      <CheckCircle size={16} /> Settle
                    </button>
                  </>
                )}

                <div className="transaction-actions">
                  <button
                    aria-label="Edit debt"
                    onClick={() => editDebt(debt)}
                  >
                    <Pencil size={17} />
                  </button>

                  <button
                    aria-label="Delete debt"
                    className="delete-button"
                    onClick={() => deleteDebt(debt.id)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>

              </div>

              {paymentId === debt.id && (

                <form
                  className="repayment-form"
                  onSubmit={e => savePayment(e, debt.id)}
                >

                  <h3>Record Repayment</h3>

                  <p className="muted">
                    Outstanding: {money(balance)}
                  </p>

                  <div className="form-grid">

                    <label>
                      Amount (₹)
                      <input
                        className="finance-input"
                        type="number"
                        min="0.01"
                        max={balance}
                        step="0.01"
                        value={paymentAmount}
                        onChange={e =>
                          setPaymentAmount(e.target.value)
                        }
                        required
                      />
                    </label>

                    <label>
                      Payment Date
                      <input
                        className="finance-input"
                        type="date"
                        min={debt.date}
                        max={today()}
                        value={paymentDate}
                        onChange={e =>
                          setPaymentDate(e.target.value)
                        }
                        required
                      />
                    </label>

                    <label className="full-width">
                      Note (optional)
                      <input
                        className="finance-input"
                        value={paymentNote}
                        placeholder="UPI, bank transfer..."
                        onChange={e =>
                          setPaymentNote(e.target.value)
                        }
                      />
                    </label>

                  </div>

                  {error && (
                    <p className="form-error">{error}</p>
                  )}

                  <div className="form-actions">

                    <button
                      className="primary-button"
                      type="submit"
                    >
                      Confirm Payment
                    </button>

                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => setPaymentId(null)}
                    >
                      Cancel
                    </button>

                  </div>

                </form>

              )}

              {(debt.repayments || []).length > 0 && (

                <details className="repayment-history">

                  <summary>
                    <History size={15} />
                    Repayment History
                    ({debt.repayments.length})
                  </summary>

                  {debt.repayments.map(payment => (

                    <div
                      className="repayment-row"
                      key={payment.id}
                    >

                      <div>
                        <strong>{money(payment.amount)}</strong>
                        <p className="muted">
                          {payment.date} {payment.note}
                        </p>
                      </div>

                      <button
                        className="secondary-button"
                        aria-label="Undo repayment"
                        onClick={() =>
                          undoPayment(debt.id, payment.id)
                        }
                      >
                        <Trash2 size={15} />
                      </button>

                    </div>

                  ))}

                </details>

              )}

            </div>
          );
        })}

      </section>

    </div>
  );
}
