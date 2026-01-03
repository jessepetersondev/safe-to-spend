import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { bills } from "@/lib/schema";

/**
 * POST /api/bills/create
 * Create a new bill
 * Body: { name: string, amount: number, dueDay: number, frequency?: string, category?: string, notes?: string }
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
    const { name, amount, dueDay, frequency, category, notes } = body;

    // Validate required fields
    if (!name || !amount || !dueDay) {
      return NextResponse.json(
        { error: "name, amount, and dueDay are required" },
        { status: 400 }
      );
    }

    // Validate dueDay is between 1 and 31
    if (dueDay < 1 || dueDay > 31) {
      return NextResponse.json(
        { error: "dueDay must be between 1 and 31" },
        { status: 400 }
      );
    }

    // Create bill
    const newBills = await db
      .insert(bills)
      .values({
        userId,
        name,
        amount: amount.toString(),
        dueDay,
        frequency: frequency || "monthly",
        category: category || null,
        notes: notes || null,
        isActive: true,
      } as any)
      .returning();

    return NextResponse.json({
      success: true,
      bill: newBills[0],
    });
  } catch (error) {
    console.error("Error creating bill:", error);
    return NextResponse.json(
      {
        error: "Failed to create bill",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
