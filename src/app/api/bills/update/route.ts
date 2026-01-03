import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { bills } from "@/lib/schema";

/**
 * PATCH /api/bills/update
 * Update a bill
 * Body: { id: string, name?: string, amount?: number, dueDay?: number, frequency?: string, category?: string, notes?: string, isActive?: boolean }
 */
export async function PATCH(request: Request) {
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
    const { id, name, amount, dueDay, frequency, category, notes, isActive } =
      body;

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    // Verify the bill belongs to the user
    const existingBills = await db
      .select()
      .from(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, userId)))
      .limit(1);

    if (existingBills.length === 0) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    // Build update object
    const updates: any = {
      updatedAt: new Date(),
    };

    if (name !== undefined) updates.name = name;
    if (amount !== undefined) updates.amount = amount.toString();
    if (dueDay !== undefined) {
      if (dueDay < 1 || dueDay > 31) {
        return NextResponse.json(
          { error: "dueDay must be between 1 and 31" },
          { status: 400 }
        );
      }
      updates.dueDay = dueDay;
    }
    if (frequency !== undefined) updates.frequency = frequency;
    if (category !== undefined) updates.category = category;
    if (notes !== undefined) updates.notes = notes;
    if (isActive !== undefined) updates.isActive = isActive;

    // Update bill
    const updatedBills = await db
      .update(bills)
      .set(updates)
      .where(and(eq(bills.id, id), eq(bills.userId, userId)))
      .returning();

    return NextResponse.json({
      success: true,
      bill: updatedBills[0],
    });
  } catch (error) {
    console.error("Error updating bill:", error);
    return NextResponse.json(
      {
        error: "Failed to update bill",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
