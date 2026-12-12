
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import {
  Wallet,
  Landmark,
  PiggyBank,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Receipt,
  Settings,
  Target,
  AlertTriangle
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from "recharts";

import {
  getFinancialData,
  calculateDashboard,
  buildProjection,
  saveOpeningBalance,
  money,
  today
} from "../financeEngine";

import "./ExpenseTracker.css";
import "./FinancialDashboard.css";

function Stat({ label, value, Icon, color, note }) {
  return (
    <div className="stat-card">
      <Icon size={22} />
      <p>{label}</p>
      <h2 className={color || ""}>
        {value === null
          ? "Not set"
          : money(value)}
      </h2>
      {note && (
        <small className="muted">{note}</small>
      )}
    </div>
  );
}

export default function LiveDashboard() {

  const [month, setMonth] = useState(
    today().slice(0, 7)
  );

  const [showSettings, setShowSettings] =
    useState(false);

  const [openingAmount, setOpeningAmount] =
    useState("");

  const [openingDate, setOpeningDate] =
    useState(today());

  const [forecastMode, setForecastMode] =
    useState("calendar");

  const [error, setError] = useState("");

  const data = useLiveQuery(
    getFinancialData,
    []
  );

  if (!data) {
    return (
      <section className="panel">
        Loading dashboard...
      </section>
    );
  }

  const stats = calculateDashboard(data, month);
  const projection = buildProjection(data);

  const reserveKey = forecastMode === "calendar"
    ? "calendarReserve"
    : "reserve";

  const finalMonth =
    projection[projection.length - 1];

  const progress = stats.savingsTarget > 0
    ? Math.max(
        0,
        Math.min(
          100,
          stats.savedThisMonth /
          stats.savingsTarget * 100
        )
      )
    : 0;

  function editOpening() {
    setOpeningAmount(
      String(data.opening?.amount ?? "")
    );

    setOpeningDate(
      data.opening?.date || today()
    );

    setShowSettings(true);
  }

  async function saveOpening(event) {
    event.preventDefault();
    setError("");

    const amount = Number(openingAmount);

    if (
      openingAmount.trim() === "" ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      setError("Enter a valid opening balance.");
      return;
    }

    if (!openingDate || openingDate > today()) {
      setError("Enter a valid opening date.");
      return;
    }

    try {
      await saveOpeningBalance({
        amount,
        date: openingDate
      });

      setShowSettings(false);

    } catch (err) {
      setError(err.message);
    }
  }

  return (

    <div className="expense-page">

      <div className="expense-heading">
        <div>
          <h2>Financial Dashboard</h2>
          <p className="muted">
            Your complete financial overview
          </p>
        </div>

        <input
          className="finance-input month-input"
          type="month"
          value={month}
          onChange={e => {
            if (e.target.value) {
              setMonth(e.target.value);
            }
          }}
        />
      </div>

      <section className="balance-hero">

        <div className="balance-heading">
          <Landmark size={25} />

          <button
            className="secondary-button"
            onClick={editOpening}
          >
            <Settings size={16} />
            Set Opening Balance
          </button>
        </div>

        <p>Tracked ICICI Bank Balance</p>

        <h1>
          {stats.bankBalance === null
            ? "Not configured"
            : money(stats.bankBalance)}
        </h1>

        <div className="balance-breakdown">

          <div>
            <small>Spendable Balance</small>
            <h3>
              {stats.availableBalance === null
                ? "Not set"
                : money(stats.availableBalance)}
            </h3>
          </div>

          <div>
            <small>Earmarked ICICI Savings</small>
            <h3>
              {money(stats.earmarkedReserve)}
            </h3>
          </div>

        </div>

        <small className="muted">
          Calculated from your recorded transactions.
          Not connected to your bank.
        </small>

      </section>

      {showSettings && (

        <section className="panel">

          <h3>Opening Bank Balance</h3>

          <p className="muted">
            Enter your bank balance at the beginning
            of the selected date, before transactions
            recorded for that date.
          </p>

          <form onSubmit={saveOpening}>

            <div className="form-grid">

              <label>
                Opening Balance (₹)
                <input
                  className="finance-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={openingAmount}
                  onChange={e =>
                    setOpeningAmount(e.target.value)
                  }
                  required
                />
              </label>

              <label>
                Opening Date
                <input
                  className="finance-input"
                  type="date"
                  value={openingDate}
                  max={today()}
                  onChange={e =>
                    setOpeningDate(e.target.value)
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
                Save Opening Balance
              </button>

              <button
                className="secondary-button"
                type="button"
                onClick={() =>
                  setShowSettings(false)
                }
              >
                Cancel
              </button>

            </div>

          </form>

          {error && (
            <p className="form-error">{error}</p>
          )}

        </section>
      )}

      <div className="financial-grid">

        <Stat
          label="Total Savings"
          value={stats.savingsBalance}
          Icon={PiggyBank}
          color="positive"
        />

        <Stat
          label="Outstanding Debt"
          value={stats.payable}
          Icon={HandCoins}
          color="negative"
        />

        <Stat
          label="Money Owed to Me"
          value={stats.receivable}
          Icon={ArrowDownLeft}
          color="positive"
        />

        <Stat
          label="Unpaid Expenses"
          value={stats.unpaid}
          Icon={Receipt}
          color="negative"
        />

      </div>

      <section className="panel">

        <h3>Monthly Cash Flow</h3>

        <div className="financial-grid">

          <Stat
            label="Income Received"
            value={stats.income}
            Icon={Wallet}
            color="positive"
          />

          <Stat
            label="Paid Expenses"
            value={stats.expenses}
            Icon={Receipt}
          />

          <Stat
            label="Total Cash In"
            value={stats.cashIn}
            Icon={ArrowDownLeft}
            color="positive"
          />

          <Stat
            label="Total Cash Out"
            value={stats.cashOut}
            Icon={ArrowUpRight}
            color="negative"
          />

        </div>

        <div className="finance-allocation">
          <strong>Net Cash Flow</strong>
          <h3 className={
            stats.netCashFlow >= 0
              ? "positive"
              : "negative"
          }>
            {money(stats.netCashFlow)}
          </h3>
        </div>

      </section>

      <section className="panel">

        <div className="transaction-heading">
          <h3>Monthly Savings Progress</h3>
          <Target size={22} />
        </div>

        <div className="finance-allocation">
          <span>Actual Net Savings</span>
          <strong>
            {money(stats.savedThisMonth)}
          </strong>
        </div>

        <div className="finance-allocation">
          <span>Monthly Target</span>
          <strong>
            {money(stats.savingsTarget)}
          </strong>
        </div>

        <div className="financial-progress">
          <div style={{ width: `${progress}%` }} />
        </div>

        <p className="muted">
          {Math.round(progress)}% of target achieved
        </p>

      </section>

      <section className="panel">

        <div className="transaction-heading">

          <h3>Financial Projection</h3>

          <select
            className="finance-input"
            value={forecastMode}
            onChange={e =>
              setForecastMode(e.target.value)
            }
          >
            <option value="calendar">
              Receipt Dates
            </option>
            <option value="budget">
              Budget Months
            </option>
          </select>

        </div>

        <p className="muted finance-note">
          December 2026 to May 2027.
          Baseline forecast from planned budgets,
          assuming zero initial funds.
        </p>

        <div className="forecast-chart">

          <ResponsiveContainer
            width="100%"
            height={280}
          >
            <AreaChart data={projection}>

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
              />

              <XAxis
                dataKey="label"
                tick={{ fontSize: 11 }}
              />

              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={v =>
                  `₹${v / 1000}k`
                }
              />

              <Tooltip
                formatter={v => money(v)}
                contentStyle={{
                  background: "#172033",
                  border: "1px solid #334155",
                  color: "#fff"
                }}
              />

              <Legend />

              <Area
                type="monotone"
                dataKey="cumulativeSavings"
                name="Target Savings"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.12}
              />

              <Area
                type="monotone"
                dataKey={reserveKey}
                name="Free Reserves"
                stroke="#60a5fa"
                fill="#60a5fa"
                fillOpacity={0.12}
              />

            </AreaChart>
          </ResponsiveContainer>

        </div>

        <div className="financial-grid">

          <Stat
            label="May Target Savings"
            value={finalMonth.cumulativeSavings}
            Icon={PiggyBank}
            color="positive"
          />

          <Stat
            label="May Free Reserves"
            value={finalMonth[reserveKey]}
            Icon={TrendingUp}
            color={
              finalMonth[reserveKey] >= 0
                ? "positive"
                : "negative"
            }
          />

        </div>

        <div className="forecast-table-wrap">

          <table className="forecast-table">

            <thead>
              <tr>
                <th>Month</th>
                <th>Income</th>
                <th>Outgo</th>
                <th>Save</th>
                <th>Reserve</th>
              </tr>
            </thead>

            <tbody>

              {projection.map(row => (
                <tr key={row.month}>

                  <td>{row.label}</td>

                  <td>
                    {money(
                      forecastMode === "calendar"
                        ? row.receiptIncome
                        : row.income
                    )}
                  </td>

                  <td>{money(row.expenses)}</td>

                  <td>{money(row.savings)}</td>

                  <td className={
                    row[reserveKey] >= 0
                      ? "positive"
                      : "negative"
                  }>
                    {money(row[reserveKey])}
                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

        {projection.some(
          row => row[reserveKey] < 0
        ) && (

          <div className="planner-warning">

            <AlertTriangle size={20} />

            <div>
              <strong>Potential funding gap</strong>
              <p>
                Some months require extra funds,
                reduced spending or delayed savings.
              </p>
            </div>

          </div>
        )}

      </section>

      <section className="panel">

        <h3>Monthly Cash Transactions</h3>

        {stats.events.length === 0 && (
          <div className="empty-state">
            No confirmed cash transactions
            for this month.
          </div>
        )}

        {stats.events.map((event, index) => (

          <div
            className="transaction-row"
            key={`${event.date}-${index}`}
          >

            <div className="transaction-icon">
              {event.amount > 0
                ? <ArrowDownLeft size={20} />
                : <ArrowUpRight size={20} />}
            </div>

            <div className="transaction-details">
              <strong>{event.label}</strong>
              <p>{event.type}</p>
              <small>{event.date}</small>
            </div>

            <div className="transaction-amount">
              <strong className={
                event.amount > 0
                  ? "positive"
                  : "negative"
              }>
                {money(event.amount)}
              </strong>
            </div>

          </div>
        ))}

      </section>

    </div>
  );
}
