
import { useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import {
  Database,
  Download,
  Upload,
  FileJson,
  ShieldCheck,
  AlertTriangle,
  CheckCircle,
  HardDrive,
  X
} from "lucide-react";

import {
  createBackup,
  downloadBackup,
  exportBackup,
  readBackupFile,
  restoreBackup
} from "../backupManager";

import "./ExpenseTracker.css";
import "./DataManagement.css";

const labels = {
  expenses: "Expenses",
  income: "Income Records",
  debts: "Debt Records",
  budgets: "Monthly Budgets",
  settings: "Settings"
};

export default function DataManagement() {

  const [backup, setBackup] = useState(null);
  const [filename, setFilename] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const [safetySaved, setSafetySaved] =
    useState(false);

  const fileInput = useRef(null);

  const current = useLiveQuery(
    createBackup,
    []
  );

  const counts = current?.counts || {};

  const savingsCount =
    current?.data.settings.find(
      item => item.key === "savingsRecords"
    )?.value?.length || 0;

  const repaymentCount =
    current?.data.debts.reduce(
      (total, debt) =>
        total + (debt.repayments || []).length,
      0
    ) || 0;

  function clearMessages() {
    setError("");
    setMessage("");
  }

  async function handleExport() {
    clearMessages();
    setBusy(true);

    try {
      const name = await exportBackup();

      setMessage(
        `Backup download requested: ${name}`
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(event) {
    clearMessages();

    setBackup(null);
    setFilename("");
    setConfirmation("");
    setSafetySaved(false);

    const file = event.target.files?.[0];

    if (!file) return;

    setBusy(true);

    try {
      const validated = await readBackupFile(file);

      setBackup(validated);
      setFilename(file.name);

      setMessage(
        "Backup validated successfully. Review before restoring."
      );

    } catch (err) {
      setError(err.message);

      if (fileInput.current) {
        fileInput.current.value = "";
      }

    } finally {
      setBusy(false);
    }
  }

  function cancelImport() {
    setBackup(null);
    setFilename("");
    setConfirmation("");
    setSafetySaved(false);

    clearMessages();

    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  async function downloadSafetyCopy() {
    clearMessages();
    setBusy(true);

    try {
      const snapshot = await createBackup();

      downloadBackup(
        snapshot,
        "FinTrack-Before-Restore"
      );

      setMessage(
        "Safety backup download requested. " +
        "Verify that the file is saved before continuing."
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore() {
    if (
      !backup ||
      confirmation !== "RESTORE" ||
      !safetySaved ||
      busy
    ) return;

    const confirmed = window.confirm(
      "Replace all current FinTrack records " +
      "with the selected backup? " +
      "This includes your opening balance and savings."
    );

    if (!confirmed) return;

    clearMessages();
    setBusy(true);

    try {
      await restoreBackup(backup);

      cancelImport();

      setMessage(
        "Backup restored successfully. " +
        "All financial pages now use the restored records."
      );

    } catch (err) {
      setError(
        "Restore failed. Existing data was not " +
        "partially replaced. " + err.message
      );

    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="expense-page">

      <div className="expense-heading">
        <div>
          <h2>Data Management</h2>
          <p className="muted">
            Manage and protect your financial records.
          </p>
        </div>
      </div>

      <section className="panel data-privacy">

        <ShieldCheck size={28} />

        <div>
          <h3>Local and Private</h3>
          <p>
            Your data is stored in this browser.
            FinTrack does not require an account
            or upload records to a server.
          </p>
        </div>

      </section>

      <section className="panel">

        <div className="data-section-heading">
          <Database size={22} />
          <h3>Database Overview</h3>
        </div>

        {!current ? (
          <p className="muted">Loading database...</p>
        ) : (
          <div className="data-record-grid">

            {Object.entries(labels).map(
              ([key, label]) => (
                <div
                  className="data-record-card"
                  key={key}
                >
                  <small>{label}</small>
                  <strong>{counts[key] || 0}</strong>
                </div>
              )
            )}

            <div className="data-record-card">
              <small>Savings Transactions</small>
              <strong>{savingsCount}</strong>
            </div>

            <div className="data-record-card">
              <small>Debt Repayments</small>
              <strong>{repaymentCount}</strong>
            </div>

          </div>
        )}

      </section>

      <section className="panel">

        <div className="data-section-heading">
          <Download size={22} />
          <h3>Export Backup</h3>
        </div>

        <p className="muted data-description">
          Download a complete JSON backup containing
          your expenses, income, debts, budgets,
          savings and financial settings.
        </p>

        <button
          className="primary-button"
          onClick={handleExport}
          disabled={busy}
        >
          <Download size={18} />
          Export Financial Data
        </button>

        <p className="data-note">
          Recommended before major updates or
          transferring records to another device.
        </p>

      </section>

      <section className="panel">

        <div className="data-section-heading">
          <Upload size={22} />
          <h3>Restore Backup</h3>
        </div>

        <p className="muted data-description">
          Select a previously exported FinTrack JSON
          file to restore your financial records.
        </p>

        <label className="backup-upload">

          <FileJson size={36} />

          <strong>
            {filename || "Choose a JSON backup"}
          </strong>

          <small>
            FinTrack JSON files · Maximum 20 MB
          </small>

          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            onChange={handleFile}
            disabled={busy}
          />

        </label>

        {backup && (

          <div className="backup-preview">

            <div className="data-section-heading positive">
              <CheckCircle size={20} />
              <strong>Valid Backup</strong>
            </div>

            <p className="muted">
              Created: {
                new Date(backup.exportedAt)
                  .toLocaleString("en-IN")
              }
            </p>

            <div className="backup-comparison-wrap">

              <table className="backup-comparison">

                <thead>
                  <tr>
                    <th>Records</th>
                    <th>Current</th>
                    <th>Backup</th>
                  </tr>
                </thead>

                <tbody>

                  {Object.entries(labels).map(
                    ([key, label]) => (
                      <tr key={key}>
                        <td>{label}</td>
                        <td>{counts[key] || 0}</td>
                        <td>{backup.counts[key]}</td>
                      </tr>
                    )
                  )}

                </tbody>

              </table>

            </div>

            <div className="backup-warning">

              <AlertTriangle size={22} />

              <div>
                <strong>
                  Restoration replaces existing data
                </strong>

                <p>
                  Download and verify a safety backup
                  before proceeding. Records will not
                  be merged.
                </p>
              </div>

            </div>

            <button
              className="secondary-button"
              onClick={downloadSafetyCopy}
              disabled={busy}
            >
              <HardDrive size={18} />
              Download Safety Backup
            </button>

            <label className="backup-confirmation">

              <input
                type="checkbox"
                checked={safetySaved}
                onChange={e =>
                  setSafetySaved(e.target.checked)
                }
                disabled={busy}
              />

              <span>
                I have verified that my safety
                backup file is saved.
              </span>

            </label>

            <label className="backup-confirmation-input">

              Type RESTORE to confirm

              <input
                className="finance-input"
                value={confirmation}
                onChange={e =>
                  setConfirmation(e.target.value)
                }
                placeholder="RESTORE"
                autoComplete="off"
                disabled={busy}
              />

            </label>

            <div className="form-actions">

              <button
                className="danger-action"
                disabled={
                  busy ||
                  !safetySaved ||
                  confirmation !== "RESTORE"
                }
                onClick={handleRestore}
              >
                <Upload size={18} />
                Restore All Records
              </button>

              <button
                className="secondary-button"
                onClick={cancelImport}
                disabled={busy}
              >
                <X size={18} />
                Cancel
              </button>

            </div>

          </div>
        )}

      </section>

      {busy && (
        <p className="muted" role="status">
          Processing financial data...
        </p>
      )}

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

        <h3>Important Information</h3>

        <div className="data-information">

          <p>
            Your laptop and phone maintain separate
            local databases.
          </p>

          <p>
            Export from one device and restore on
            another to transfer your financial records.
          </p>

          <p>
            Backup files are not encrypted.
            Keep them somewhere private.
          </p>

          <p>
            Clearing browser site data may permanently
            remove your local financial records.
          </p>

        </div>

      </section>

    </div>
  );
}
