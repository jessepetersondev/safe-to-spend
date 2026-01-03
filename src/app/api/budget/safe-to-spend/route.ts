import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  calculateSafeToSpend,
  getBillBreakdown,
} from "@/lib/budget-calculator";

/**
 * GET /api/budget/safe-to-spend
 * Calculate safe-to-spend amount for the authenticated user
 */
export async function GET() {
  try {
    // Check authentication
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Calculate safe-to-spend
    const calculation = await calculateSafeToSpend(userId);

    // Get bill breakdown
    const billBreakdown = await getBillBreakdown(userId);

    return NextResponse.json({
      success: true,
      ...calculation,
      bills: billBreakdown,
    });
  } catch (error) {
    console.error("Error calculating safe-to-spend:", error);
    return NextResponse.json(
      {
        error: "Failed to calculate safe-to-spend",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
