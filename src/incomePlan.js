
import { db } from "./db";

const plannedIncome = [
  {
    source: "Grant",
    description: "December grant",
    amount: 20000,
    date: "2026-12-31",
    budgetMonth: "2026-12",
    status: "Expected"
  },
  {
    source: "Family",
    description: "Relatives visit",
    amount: 3000,
    date: "2026-12-31",
    budgetMonth: "2026-12",
    status: "Expected"
  }
];

const months = [
  ["2027-01", "January", "2027-02-05"],
  ["2027-02", "February", "2027-03-05"],
  ["2027-03", "March", "2027-04-05"],
  ["2027-04", "April", "2027-05-05"],
  ["2027-05", "May", "2027-06-05"]
];

months.forEach(([month, name, secondDate]) => {

  plannedIncome.push({
    source: "Allowance",
    description: `${name} - First instalment`,
    amount: 4000,
    date: `${month}-08`,
    budgetMonth: month,
    status: "Expected"
  });

  plannedIncome.push({
    source: "Allowance",
    description: `${name} - Second instalment`,
    amount: 4000,
    date: secondDate,
    budgetMonth: month,
    status: "Expected"
  });

});

plannedIncome.push({
  source: "Family",
  description: "March trip contribution",
  amount: 2500,
  date: "2027-03-19",
  budgetMonth: "2027-03",
  status: "Expected"
});

export async function loadIncomePlan() {

  return db.transaction(
    "rw",
    db.income,
    db.settings,
    async () => {

      const existing = await db.settings.get(
        "incomePlanLoaded"
      );

      if (existing?.value) {
        return false;
      }

      await db.income.bulkAdd(plannedIncome);

      await db.settings.put({
        key: "incomePlanLoaded",
        value: true
      });

      return true;
    }
  );
}
