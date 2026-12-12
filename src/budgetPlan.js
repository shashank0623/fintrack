
import { db } from "./db";

export const budgetCategories = [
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
  "Miscellaneous",
  "Debt Repayment",
  "Savings"
];

export const recurringBudget = {
  Canteen: 2000,
  Relationship: 2000,
  Gym: 400,
  Creatine: 300,
  Recharge: 399,
  Entertainment: 199,
  Savings: 2000
};

const defaultPlans = {
  "2026-12": {
    Canteen: 4000,
    Miscellaneous: 2000,
    "Debt Repayment": 3800
  },

  "2027-01": {
    ...recurringBudget,
    Relationship: 0,
    Clothes: 5000,
    "Personal Utilities": 2000,
    Birthday: 3000,
    "Debt Repayment": 1000
  },

  "2027-02": {
    ...recurringBudget
  },

  "2027-03": {
    ...recurringBudget,
    Travel: 7000
  },

  "2027-04": {
    ...recurringBudget
  },

  "2027-05": {
    ...recurringBudget
  }
};

export async function loadBudgetPlan() {

  return db.transaction(
    "rw",
    db.budgets,
    db.settings,
    async () => {

      const existing = await db.settings.get(
        "budgetPlanLoaded"
      );

      if (existing?.value) return false;

      const records = await db.budgets.toArray();

      const entries = [];

      for (const [month, plan] of
        Object.entries(defaultPlans)) {

        for (const [category, amount] of
          Object.entries(plan)) {

          const alreadyExists = records.some(
            item =>
              item.month === month &&
              item.category === category
          );

          if (!alreadyExists) {
            entries.push({
              month,
              category,
              amount
            });
          }
        }
      }

      if (entries.length > 0) {
        await db.budgets.bulkAdd(entries);
      }

      await db.settings.put({
        key: "budgetPlanLoaded",
        value: true
      });

      return true;
    }
  );
}

export async function saveCategoryBudget(
  month,
  category,
  amount
) {

  return db.transaction(
    "rw",
    db.budgets,
    async () => {

      const existing = await db.budgets
        .where("month")
        .equals(month)
        .filter(item => item.category === category)
        .toArray();

      if (existing.length > 0) {

        await db.budgets.update(existing[0].id, {
          amount
        });

        const duplicates = existing
          .slice(1)
          .map(item => item.id);

        if (duplicates.length > 0) {
          await db.budgets.bulkDelete(duplicates);
        }

      } else {

        await db.budgets.add({
          month,
          category,
          amount
        });

      }
    }
  );
}

