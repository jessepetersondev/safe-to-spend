import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { bankAccounts } from "@/lib/schema";

/**
 * GET /api/accounts/list
 * Get all bank accounts for the authenticated user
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

    // Fetch all bank accounts for this user
    const accounts = await db
      .select({
        id: bankAccounts.id,
        accountName: bankAccounts.accountName,
        accountMask: bankAccounts.accountMask,
        accountType: bankAccounts.accountType,
        institutionName: bankAccounts.institutionName,
        isPrimary: bankAccounts.isPrimary,
        isManual: bankAccounts.isManual,
        lastSyncedAt: bankAccounts.lastSyncedAt,
      })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))
      .orderBy(bankAccounts.isPrimary, bankAccounts.createdAt);

    return NextResponse.json({
      accounts,
    });
  } catch (error) {
    console.error("Error in accounts/list:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch accounts",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
