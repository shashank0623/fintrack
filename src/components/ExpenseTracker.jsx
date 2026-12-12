
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Plus, Trash2, Pencil, CheckCircle,
  Receipt, Wallet, Clock, X
} from "lucide-react";

import { db } from "../db";
import "./ExpenseTracker.css";

const categories = [
  "Canteen",
  "Relationship",
  "Gym",
  "Creatine",
  "Recharge",
  "Entertainment",
  "Clothes",
  "Personal Utilities",
  "Travel",
  "Birthday",
  "Gifts",
  "Miscellaneous"
];

const money = (value) =>
  "₹" + Number(value).toLocaleString("en-IN");

function today() {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset)
    .toISOString().slice(0, 10);
}

function emptyForm() {
  return {
    amount: "",
    category: "Canteen",
    description: "",
    date: today(),
    status: "Paid",
    paidDate: today()
  };
}

export default function ExpenseTracker() {

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [month, setMonth] = useState(today().slice(0, 7));
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");

  const expenses = useLiveQuery(
    () => db.expenses.toArray(),
    [],
    []
  );

  const monthlyExpenses = expenses.filter(
    e => e.date.startsWith(month)
  );

  const visibleExpenses = monthlyExpenses
    .filter(e => filter === "All" || e.category === filter)
    .sort((a, b) =>
      b.date.localeCompare(a.date) || b.id - a.id
    );

  const total = monthlyExpenses.reduce(
    (sum, e) => sum + e.amount, 0
  );

  const paid = monthlyExpenses
    .filter(e => e.status === "Paid")
    .reduce((sum, e) => sum + e.amount, 0);

  const unpaid = total - paid;


function updateField(event) {
  const { name, value } = event.target;

  setForm(previous => {
    const next = {
      ...previous,
      [name]: value
    };

    if (name === "status") {

      if (value === "Unpaid") {
        next.paidDate = "";
      }

      if (value === "Paid") {
        next.paidDate = previous.paidDate || today();
      }

    }

    if (
      name === "date" &&
      next.status === "Paid"
    ) {

      if (
        !editingId &&
        previous.paidDate === previous.date
      ) {
        next.paidDate = value;
      }

      if (
        !next.paidDate ||
        next.paidDate < value
      ) {
        next.paidDate = value;
      }

    }

    return next;
  });
}


 
async function saveExpense(event) {
  event.preventDefault();
  setError("");

  const amount =
    Math.round(Number(form.amount) * 100) / 100;

  if (!Number.isFinite(amount) || amount <= 0) {
    setError("Please enter a valid amount.");
    return;
  }

  if (!form.date) {
    setError("Select an expense date.");
    return;
  }

  if (form.status === "Paid") {

    if (!form.paidDate) {
      setError("Select the actual payment date.");
      return;
    }

    if (form.paidDate < form.date) {
      setError(
        "Payment date cannot be before expense date."
      );
      return;
    }

    if (form.paidDate > today()) {
      setError("Payment date cannot be in the future.");
      return;
    }

  }

  const expense = {
    ...form,
    amount,
    paidDate: form.status === "Paid"
      ? form.paidDate
      : ""
  };

  try {

    if (editingId !== null) {
      await db.expenses.update(editingId, expense);
    } else {
      await db.expenses.add(expense);
    }

    setMonth(expense.date.slice(0, 7));
    setFilter("All");
    setForm(emptyForm());
    setEditingId(null);

  } catch (err) {
    setError(
      "Could not save expense: " + err.message
    );
  }
}

     
  function editExpense(expense) {
    setEditingId(expense.id);

   
function editExpense(expense) {

  setEditingId(expense.id);

  setForm({
    amount: expense.amount,
    category: expense.category,
    description: expense.description || "",
    date: expense.date,
    status: expense.status,

    paidDate: expense.status === "Paid"
      ? expense.paidDate || expense.date
      : ""
  });

  setError("");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteExpense(id) {
    if (!window.confirm("Delete this expense?")) return;

    try {
      await db.expenses.delete(id);

      if (editingId === id) {
        setEditingId(null);
        setForm(emptyForm());
      }
    } catch (err) {
      setError(err.message);
    }
  }


async function markPaid(id) {

  setError("");

  try {

    await db.transaction(
      "rw",
      db.expenses,
      async () => {

        const expense = await db.expenses.get(id);

        if (!expense) {
          throw new Error("Expense not found.");
        }

        if (expense.status === "Paid") {
          return;
        }

        if (expense.date > today()) {
          throw new Error(
            "Cannot pay a future expense using today's date."
          );
        }

        await db.expenses.update(id, {
          status: "Paid",
          paidDate: today()
        });

      }
    );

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
          <h2>Expense Tracker</h2>
          <p className="muted">
            Track every rupee you spend.
          </p>
        </div>

        <input
          type="month"
          className="finance-input month-input"
          value={month}
          onChange={e => setMonth(e.target.value)}
        />
      </div>

      <div className="expense-summary">

        <div className="stat-card">
          <Receipt size={22} />
          <p>Total Expenses</p>
          <h2>{money(total)}</h2>
        </div>

        <div className="stat-card">
          <Wallet size={22} />
          <p>Paid</p>
          <h2 className="positive">{money(paid)}</h2>
        </div>

        <div className="stat-card">
          <Clock size={22} />
          <p>Unpaid Bills</p>
          <h2 className="pending">{money(unpaid)}</h2>
        </div>

      </div>

      <section className="panel expense-form-panel">

        <h3>
          {editingId !== null ? "Edit Expense" : "Add Expense"}
        </h3>

        <form onSubmit={saveExpense}>

          <div className="form-grid">

            <label>
              Amount (₹)
              <input
                className="finance-input amount-input"
                type="number"
                name="amount"
                placeholder="0.00"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Category
              <select
                className="finance-input"
                name="category"
                value={form.category}
                onChange={updateField}
              >
                {categories.map(category => (
                  <option key={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Date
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
              Payment Status
              <select
                className="finance-input"
                name="status"
                value={form.status}
                onChange={updateField}
              >
                <option>Paid</option>
                <option>Unpaid</option>
              </select>
            </label>

{form.status === "Paid" && (

  <label>
    Actual Payment Date

    <input
      className="finance-input"
      type="date"
      name="paidDate"
      min={form.date}
      max={today()}
      value={form.paidDate}
      onChange={updateField}
      required
    />

  </label>

)}

            <label className="full-width">
              Description (optional)
              <input
                className="finance-input"
                type="text"
                name="description"
                placeholder="Eggs, train ticket, dinner..."
                value={form.description}
                onChange={updateField}
              />
            </label>

          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="form-actions">

            <button className="primary-button" type="submit">
              {editingId !== null
                ? <CheckCircle size={18} />
                : <Plus size={18} />}

              {editingId !== null
                ? "Save Changes"
                : "Add Expense"}
            </button>

            {editingId !== null && (
              <button
                className="secondary-button"
                type="button"
                onClick={cancelEdit}
              >
                <X size={18} /> Cancel
              </button>
            )}

          </div>
        </form>

      </section>

      <section className="panel">

        <div className="transaction-heading">
          <h3>Transactions ({visibleExpenses.length})</h3>

          <select
            className="finance-input filter-input"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option value="All">All Categories</option>

            {categories.map(category => (
              <option key={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        {visibleExpenses.length === 0 ? (
          <div className="empty-state">
            <Receipt size={40} />
            <h3>No expenses recorded</h3>
            <p>Add your first expense above.</p>
          </div>
        ) : (
          visibleExpenses.map(expense => (
            <div className="transaction-row" key={expense.id}>

              <div className="transaction-icon">
                <Receipt size={21} />
              </div>

              <div className="transaction-details">
                <strong>{expense.category}</strong>
                <p>{expense.description || "Expense"}</p>
              <small>
  Incurred: {expense.date}
</small>

{expense.status === "Paid" && (
  <p className="muted">
    Paid: {expense.paidDate || expense.date}
    {!expense.paidDate && " (assumed)"}
  </p>
)}
              </div>

              <div className="transaction-amount">
                <strong>{money(expense.amount)}</strong>

                <span className={
                  expense.status === "Paid"
                    ? "status-paid"
                    : "status-unpaid"
                }>
                  {expense.status}
                </span>
              </div>

              <div className="transaction-actions">

                {expense.status === "Unpaid" && (
                  <button
                    title="Mark as paid"
                    aria-label="Mark as paid"
                    onClick={() => markPaid(expense.id)}
                  >
                    <CheckCircle size={18} />
                  </button>
                )}

                <button
                  title="Edit"
                  aria-label="Edit expense"
                  onClick={() => editExpense(expense)}
                >
                  <Pencil size={17} />
                </button>

                <button
                  title="Delete"
                  aria-label="Delete expense"
                  className="delete-button"
                  onClick={() => deleteExpense(expense.id)}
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
