import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { bills } from "@/lib/schema";

/**
 * DELETE /api/bills/delete
 * Delete a bill
 * Body: { id: string }
 */
export async function DELETE(request: Request) {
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
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    // Verify the bill belongs to the user before deleting
    const existingBills = await db
      .select()
      .from(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, userId)))
      .limit(1);

    if (existingBills.length === 0) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    // Delete bill
    await db
      .delete(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, userId)));

    return NextResponse.json({
      success: true,
      message: "Bill deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting bill:", error);
    return NextResponse.json(
      {
        error: "Failed to delete bill",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
