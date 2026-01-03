import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and, desc } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { bills } from "@/lib/schema";

/**
 * GET /api/bills/list
 * List all bills for the authenticated user
 * Query params: ?active_only=true
 */
export async function GET(request: Request) {
  try {
    // Check authentication
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("active_only") === "true";

    // Build query
    let query = db
      .select()
      .from(bills)
      .where(eq(bills.userId, userId))
      .orderBy(desc(bills.dueDay));

    // Filter by active status if requested
    if (activeOnly) {
      query = db
        .select()
        .from(bills)
        .where(and(eq(bills.userId, userId), eq(bills.isActive, true)))
        .orderBy(desc(bills.dueDay));
    }

    const userBills = await query;

    // Format bills for response
    const formattedBills = userBills.map((bill) => ({
      id: bill.id,
      name: bill.name,
      amount: parseFloat(bill.amount),
      dueDay: bill.dueDay,
      frequency: bill.frequency,
      isActive: bill.isActive,
      category: bill.category,
      notes: bill.notes,
      createdAt: bill.createdAt,
      updatedAt: bill.updatedAt,
    }));

    return NextResponse.json({
      success: true,
      bills: formattedBills,
      count: formattedBills.length,
    });
  } catch (error) {
    console.error("Error listing bills:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch bills",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
