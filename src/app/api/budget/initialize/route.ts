import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { weeklyBudgets, dailyAllocations, bankAccounts } from "@/lib/schema";

/**
 * POST /api/budget/initialize
 * Initialize the first weekly budget
 * Body: { weekly_amount: number, week_start_day: string, account_id: string }
 */
export async function POST(request: Request) {
  try {
    // Check authentication
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Parse request body
    const body = await request.json();
    const { weekly_amount, week_start_day, account_id } = body;

    if (!weekly_amount || !account_id) {
      return NextResponse.json(
        { error: "weekly_amount and account_id are required" },
        { status: 400 }
      );
    }

    // Verify the account belongs to the user
    const accounts = await db
      .select()
      .from(bankAccounts)
      .where(
        and(eq(bankAccounts.id, account_id), eq(bankAccounts.userId, userId))
      )
      .limit(1);

    if (accounts.length === 0) {
      return NextResponse.json(
        { error: "Bank account not found" },
        { status: 404 }
      );
    }

    // Calculate week start and end dates
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const targetDayOfWeek = week_start_day === "monday" ? 1 : 0;

    // Calculate days to subtract to get to the start of the week
    let daysToSubtract = dayOfWeek - targetDayOfWeek;
    if (daysToSubtract < 0) {
      daysToSubtract += 7;
    }

    const weekStartDate = new Date(today);
    weekStartDate.setDate(today.getDate() - daysToSubtract);
    weekStartDate.setHours(0, 0, 0, 0);

    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setDate(weekStartDate.getDate() + 6);
    weekEndDate.setHours(23, 59, 59, 999);

    // Get current balance snapshot
    const account = accounts[0]!;
    let startingBalance = 0;

    // Try to get the latest balance
    try {
      // This is simplified - in a real implementation, you'd fetch the latest balance snapshot
      startingBalance = parseFloat(account.manualBalance?.toString() || "0");
    } catch (error) {
      console.warn("Could not fetch starting balance:", error);
    }

    // Calculate daily allocation amount
    const dailyAmount = weekly_amount / 7;

    // Create weekly budget
    const insertedBudgets = await db
      .insert(weeklyBudgets)
      .values({
        userId,
        bankAccountId: account_id,
        weekStartDate: weekStartDate.toISOString().split("T")[0]!,
        weekEndDate: weekEndDate.toISOString().split("T")[0]!,
        startingBalance: startingBalance.toString(),
        totalAllocated: weekly_amount.toString(),
        unallocatedAmount: "0",
        isActive: true,
        rolloverPreference: "next_day",
        rolloverSplitPercentage: 50,
        autoRollover: true,
      } as any)
      .returning();

    if (!insertedBudgets || insertedBudgets.length === 0) {
      throw new Error("Failed to create weekly budget");
    }

    const weeklyBudget = insertedBudgets[0]!;

    // Create daily allocations for the week
    const dailyAllocationsToCreate = [];
    for (let i = 0; i < 7; i++) {
      const allocationDate = new Date(weekStartDate);
      allocationDate.setDate(weekStartDate.getDate() + i);

      dailyAllocationsToCreate.push({
        weeklyBudgetId: weeklyBudget.id!,
        allocationDate: allocationDate.toISOString().split("T")[0]!,
        allocatedAmount: dailyAmount.toFixed(2),
        spentAmount: "0",
        rolloverFromPrevious: "0",
        isReconciled: false,
      });
    }

    await db.insert(dailyAllocations).values(dailyAllocationsToCreate as any);

    return NextResponse.json({
      success: true,
      weekly_budget_id: weeklyBudget.id,
      message: "Budget initialized successfully",
    });
  } catch (error) {
    console.error("Error in initialize budget:", error);
    return NextResponse.json(
      {
        error: "Failed to initialize budget",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
