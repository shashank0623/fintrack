
import { useState } from "react";

import {
  LayoutDashboard,
  Receipt,
  CalendarDays,
  Wallet,
  HandCoins,
  TrendingUp,
  DatabaseBackup,
  Moon,
  Sun
} from "lucide-react";

import "./App.css";

import ExpenseTracker from "./components/ExpenseTracker.jsx";
import IncomeTracker from "./components/IncomeTracker.jsx";
import DebtTracker from "./components/DebtTracker.jsx";
import MonthlyPlanner from "./components/MonthlyPlanner.jsx";
import LiveDashboard from "./components/LiveDashboard.jsx";
import SavingsTracker from "./components/SavingsTracker.jsx";
import DataManagement from "./components/DataManagement.jsx";
import PWAControls from "./components/PWAControls.jsx";

const navigation = [
  {
    name: "Dashboard",
    icon: LayoutDashboard
  },
  {
    name: "Expenses",
    icon: Receipt
  },
  {
    name: "Planner",
    icon: CalendarDays
  },
  {
    name: "Income",
    icon: Wallet
  },
  {
    name: "Debts",
    icon: HandCoins
  },
  {
    name: "Savings",
    icon: TrendingUp
  },
  {
    name: "Data",
    icon: DatabaseBackup
  }
];

function App() {

  const [page, setPage] = useState("Dashboard");
  const [dark, setDark] = useState(true);

  return (

    <div className={`app ${dark ? "dark" : "light"}`}>

      <aside className="sidebar">

        <div className="brand">
          <Wallet size={28} />
          <span>FinTrack</span>
        </div>

        <p className="sidebar-label">
          WORKSPACE
        </p>

        <nav>

          {navigation.map(({ name, icon: Icon }) => (

            <button
              key={name}
              className={`nav-item ${
                page === name ? "active" : ""
              }`}
              onClick={() => setPage(name)}
            >
              <Icon size={20} />
              <span>{name}</span>
            </button>

          ))}

        </nav>

        <div className="sidebar-footer">
          <p>Personal Finance</p>
          <small>Private · Free · Local</small>
        </div>

      </aside>

      <main className="main-content">

        <header className="header">

          <div>
            <p className="muted">
           PERSONAL FINANCE 
            </p>
            <h1>{page}</h1>
          </div>

         
<div className="header-actions">

  <PWAControls />

  <button
    className="icon-button"
    onClick={() => setDark(!dark)}
    aria-label="Toggle theme"
  >
    {dark
      ? <Sun size={21} />
      : <Moon size={21} />}
  </button>

</div>


        </header>

        {page === "Dashboard" ? (

          <LiveDashboard />

        ) : page === "Expenses" ? (

          <ExpenseTracker />

        ) : page === "Income" ? (

          <IncomeTracker />

        ) : page === "Debts" ? (

          <DebtTracker />

        ) : page === "Planner" ? (

          <MonthlyPlanner />

        ) : page === "Savings" ? (

          <SavingsTracker />

        ) : page === "Data" ? (

          <DataManagement />

        ) : (

          <section className="panel placeholder">
            <h2>{page}</h2>
            <p>Coming soon</p>
          </section>

        )}

      </main>

      <nav className="mobile-nav">

        {navigation.map(({ name, icon: Icon }) => (

          <button
            key={name}
            className={page === name ? "active" : ""}
            onClick={() => setPage(name)}
          >
            <Icon size={20} />

            <span>
              {name === "Dashboard" ? "Home" : name}
            </span>

          </button>

        ))}

      </nav>

    </div>
  );
}

export default App;
