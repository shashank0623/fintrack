
import Dexie from "dexie";

export const db = new Dexie("FinTrackDB");

db.version(1).stores({
  expenses: "++id, date, category, status, amount",
  income: "++id, date, source, status",
  debts: "++id, person, type, status",
  budgets: "++id, month, category",
  settings: "key"
});
