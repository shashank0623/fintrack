
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import {
  PiggyBank,
  Plus,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight
} from "lucide-react";

import { db } from "../db";

import {
  money,
  today,
  sum,
  addSaving,
  deleteSaving,
  getSavingsBalance
} from "../financeEngine";

import "./ExpenseTracker.css";
import "./FinancialDashboard.css";

const destinations = [
  "ICICI Reserve",
  "Fixed Deposit",
  "Recurring Deposit",
  "Gold",
  "Mutual Funds",
  "Other Savings"
];

export default function SavingsTracker() {

  const [amount, setAmount] = useState("");
  const [destination, setDestination] =
    useState("ICICI Reserve");

  const [type, setType] = useState("Deposit");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const setting = useLiveQuery(
    () => db.settings.get("savingsRecords"),
    []
  );

  const records = setting?.value || [];

  const total = getSavingsBalance(records);

  const month = today().slice(0, 7);

  const monthlySavings = sum(
    records.filter(r =>
      r.date.startsWith(month) &&
      r.date <= today()
    ),
    r => r.type === "Deposit"
      ? r.amount
      : -r.amount
  );

  async function save(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid amount.");
      return;
    }

    if (!date || date > today()) {
      setError("Enter a valid transaction date.");
      return;
    }

    try {
      await addSaving({
        amount: Math.round(value * 100) / 100,
        destination,
        type,
        date,
        note
      });

      setAmount("");
      setNote("");
      setMessage("Savings transaction recorded.");

    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    if (!window.confirm(
      "Delete this savings transaction?"
    )) return;

    try {
      await deleteSaving(id);
      setMessage("Transaction deleted.");
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="expense-page">

      <div className="expense-heading">
        <div>
          <h2>Savings Tracker</h2>
          <p className="muted">
            Record your actual savings contributions.
          </p>
        </div>
      </div>

      <div className="financial-grid">

        <div className="stat-card">
          <PiggyBank size={24} />
          <p>Total Net Contributions</p>
          <h2 className="positive">
            {money(total)}
          </h2>
        </div>

        <div className="stat-card">
          <p>Saved This Month</p>
          <h2>{money(monthlySavings)}</h2>
        </div>

      </div>

      <section className="panel">

        <h3>Savings Distribution</h3>

        {destinations.map(name => {

          const balance = getSavingsBalance(
            records.filter(
              r => r.destination === name
            )
          );

          return (
            <div
              className="finance-allocation"
              key={name}
            >
              <span>{name}</span>
              <strong>{money(balance)}</strong>
            </div>
          );
        })}

        <p className="muted finance-note">
          Values represent net contributions,
          not current investment market values.
        </p>

      </section>

      <section className="panel">

        <h3>Record Savings</h3>

        <form onSubmit={save}>

          <div className="form-grid">

            <label>
              Amount (₹)
              <input
                className="finance-input"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={e =>
                  setAmount(e.target.value)
                }
                required
              />
            </label>

            <label>
              Destination
              <select
                className="finance-input"
                value={destination}
                onChange={e =>
                  setDestination(e.target.value)
                }
              >
                {destinations.map(name => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>

            <label>
              Transaction Type
              <select
                className="finance-input"
                value={type}
                onChange={e =>
                  setType(e.target.value)
                }
              >
                <option>Deposit</option>
                <option>Withdrawal</option>
              </select>
            </label>

            <label>
              Date
              <input
                className="finance-input"
                type="date"
                value={date}
                max={today()}
                onChange={e =>
                  setDate(e.target.value)
                }
                required
              />
            </label>

            <label className="full-width">
              Note
              <input
                className="finance-input"
                value={note}
                onChange={e =>
                  setNote(e.target.value)
                }
                placeholder="Monthly savings..."
              />
            </label>

          </div>

          <div className="form-actions">
            <button
              className="primary-button"
              type="submit"
            >
              <Plus size={18} />
              Record Transaction
            </button>
          </div>

        </form>

        {error && (
          <p className="form-error">{error}</p>
        )}

        {message && (
          <p className="success-message">
            {message}
          </p>
        )}

      </section>

      <section className="panel">

        <h3>Savings History</h3>

        {records.length === 0 && (
          <div className="empty-state">
            <PiggyBank size={40} />
            <p>No savings transactions yet.</p>
          </div>
        )}

        {[...records]
          .sort((a, b) =>
            b.date.localeCompare(a.date)
          )
          .map(record => (

            <div
              className="transaction-row"
              key={record.id}
            >

              <div className="transaction-icon">
                {record.type === "Deposit"
                  ? <ArrowDownLeft size={20} />
                  : <ArrowUpRight size={20} />}
              </div>

              <div className="transaction-details">
                <strong>
                  {record.destination}
                </strong>
                <p>{record.type}</p>
                <small>{record.date}</small>
                <p>{record.note}</p>
              </div>

              <div className="transaction-amount">
                <strong className={
                  record.type === "Deposit"
                    ? "positive"
                    : "negative"
                }>
                  {record.type === "Deposit"
                    ? "+" : "-"}
                  {money(record.amount)}
                </strong>
              </div>

              <div className="transaction-actions">
                <button
                  className="delete-button"
                  aria-label="Delete savings record"
                  onClick={() => remove(record.id)}
                >
                  <Trash2 size={17} />
                </button>
              </div>

            </div>
          ))}

      </section>

    </div>
  );
}
