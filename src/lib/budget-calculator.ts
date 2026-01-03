import { eq, and, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { bills, bankAccounts, balanceSnapshots, weeklyBudgets } from "@/lib/schema";

/**
 * Calculate safe-to-spend amount for a user
 * This is the core budget calculation logic
 */
export interface SafeToSpendCalculation {
  safeToSpend: number; // Amount safe to spend today
  currentBalance: number; // Current account balance
  totalBills: number; // Total bills for the month
  dailyBillObligation: number; // Daily amount needed for bills
  daysRemaining: number; // Days remaining in current week/month
  dailyAllowance: number; // Daily allowance from budget
  breakdown: {
    availablePerDay: number; // Current balance / days remaining
    billsPerDay: number; // Total bills / days in month
    netPerDay: number; // Available per day - bills per day
  };
}

/**
 * Get the latest balance for a user's primary account
 */
async function getLatestBalance(userId: string): Promise<number> {
  // Get primary account
  const primaryAccounts = await db
    .select()
    .from(bankAccounts)
    .where(and(eq(bankAccounts.userId, userId), eq(bankAccounts.isPrimary, true)))
    .limit(1);

  if (primaryAccounts.length === 0) {
    return 0;
  }

  const account = primaryAccounts[0]!;

  // Try to get the latest balance snapshot
  const snapshots = await db
    .select()
    .from(balanceSnapshots)
    .where(eq(balanceSnapshots.bankAccountId, account.id))
    .orderBy(desc(balanceSnapshots.snapshotTime))
    .limit(1);

  if (snapshots.length > 0) {
    return parseFloat(snapshots[0]!.balance);
  }

  // Fallback to manual balance if no snapshots
  if (account.manualBalance) {
    return parseFloat(account.manualBalance.toString());
  }

  return 0;
}

/**
 * Calculate total monthly bills for a user
 */
async function getTotalMonthlyBills(userId: string): Promise<number> {
  const userBills = await db
    .select()
    .from(bills)
    .where(and(eq(bills.userId, userId), eq(bills.isActive, true)));

  let total = 0;

  for (const bill of userBills) {
    const amount = parseFloat(bill.amount);

    // Adjust based on frequency
    if (bill.frequency === "weekly") {
      // Weekly bills: multiply by ~4.33 to get monthly equivalent
      total += amount * 4.33;
    } else if (bill.frequency === "biweekly") {
      // Biweekly bills: multiply by ~2.17 to get monthly equivalent
      total += amount * 2.17;
    } else {
      // Monthly bills
      total += amount;
    }
  }

  return total;
}

/**
 * Get active weekly budget for user
 */
async function getActiveWeeklyBudget(userId: string) {
  const budgets = await db
    .select()
    .from(weeklyBudgets)
    .where(and(eq(weeklyBudgets.userId, userId), eq(weeklyBudgets.isActive, true)))
    .limit(1);

  return budgets.length > 0 ? budgets[0] : null;
}

/**
 * Calculate safe-to-spend amount
 */
export async function calculateSafeToSpend(
  userId: string
): Promise<SafeToSpendCalculation> {
  // Get current balance
  const currentBalance = await getLatestBalance(userId);

  // Get total monthly bills
  const totalBills = await getTotalMonthlyBills(userId);

  // Get active weekly budget
  const weeklyBudget = await getActiveWeeklyBudget(userId);

  // Calculate days in current month
  const now = new Date();
  const daysInMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0
  ).getDate();

  // Calculate days remaining in the month
  const dayOfMonth = now.getDate();
  const daysRemainingInMonth = daysInMonth - dayOfMonth + 1;

  // Calculate daily bill obligation
  const dailyBillObligation = totalBills / daysInMonth;

  // Determine days remaining for calculation
  let daysRemaining = daysRemainingInMonth;

  // If user has a weekly budget, use days remaining in the week instead
  if (weeklyBudget) {
    const weekStart = new Date(weeklyBudget.weekStartDate);
    const weekEnd = new Date(weeklyBudget.weekEndDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (today >= weekStart && today <= weekEnd) {
      const daysDiff = Math.ceil(
        (weekEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      daysRemaining = daysDiff + 1; // +1 to include today
    }
  }

  // Calculate daily allowance
  const dailyAllowance = weeklyBudget
    ? parseFloat(weeklyBudget.totalAllocated) / 7
    : currentBalance / daysRemaining;

  // Calculate available per day
  const availablePerDay = currentBalance / daysRemaining;

  // Calculate safe to spend
  // This is: daily allowance - daily bill obligation
  const safeToSpend = dailyAllowance - dailyBillObligation;

  return {
    safeToSpend: Math.max(0, safeToSpend), // Don't show negative as "safe"
    currentBalance,
    totalBills,
    dailyBillObligation,
    daysRemaining,
    dailyAllowance,
    breakdown: {
      availablePerDay,
      billsPerDay: dailyBillObligation,
      netPerDay: safeToSpend,
    },
  };
}

/**
 * Get detailed bill breakdown
 */
export async function getBillBreakdown(userId: string) {
  const userBills = await db
    .select()
    .from(bills)
    .where(and(eq(bills.userId, userId), eq(bills.isActive, true)))
    .orderBy(desc(bills.dueDay));

  const now = new Date();
  const daysInMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0
  ).getDate();

  return userBills.map((bill) => {
    const amount = parseFloat(bill.amount);
    let dailyAmount = 0;

    if (bill.frequency === "weekly") {
      dailyAmount = amount / 7;
    } else if (bill.frequency === "biweekly") {
      dailyAmount = amount / 14;
    } else {
      dailyAmount = amount / daysInMonth;
    }

    return {
      id: bill.id,
      name: bill.name,
      amount,
      dueDay: bill.dueDay,
      frequency: bill.frequency,
      dailyAmount,
      category: bill.category,
    };
  });
}
