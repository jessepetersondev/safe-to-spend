import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { bankAccounts } from "@/lib/schema";

/**
 * POST /api/accounts/set-primary
 * Set a bank account as the primary account
 * Body: { account_id: string }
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
    const { account_id } = body;

    if (!account_id) {
      return NextResponse.json(
        { error: "account_id is required" },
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

    // Set all user's accounts to non-primary
    await db
      .update(bankAccounts)
      .set({
        isPrimary: false,
        updatedAt: new Date(),
      })
      .where(eq(bankAccounts.userId, userId));

    // Set the specified account as primary
    await db
      .update(bankAccounts)
      .set({
        isPrimary: true,
        updatedAt: new Date(),
      })
      .where(eq(bankAccounts.id, account_id));

    return NextResponse.json({
      success: true,
      message: "Primary account updated successfully",
    });
  } catch (error) {
    console.error("Error in set-primary:", error);
    return NextResponse.json(
      {
        error: "Failed to set primary account",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
