import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import { getBalance } from "@/lib/plaid";
import { bankAccounts, balanceSnapshots } from "@/lib/schema";

/**
 * POST /api/plaid/sync-balance
 * Manually trigger a balance sync for a specific account or all accounts
 * Body: { account_id?: string } (optional - if not provided, syncs primary account)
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

    // Get the bank account to sync
    let bankAccount;

    if (account_id) {
      // Get specific account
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

      bankAccount = accounts[0]!;
    } else {
      // Get primary account
      const accounts = await db
        .select()
        .from(bankAccounts)
        .where(
          and(eq(bankAccounts.isPrimary, true), eq(bankAccounts.userId, userId))
        )
        .limit(1);

      if (accounts.length === 0) {
        return NextResponse.json(
          { error: "No primary bank account found" },
          { status: 404 }
        );
      }

      bankAccount = accounts[0]!;
    }

    // Check if this is a manual account
    if (bankAccount.isManual) {
      return NextResponse.json(
        {
          error: "Cannot sync manual account",
          message: "Manual accounts must be updated manually",
        },
        { status: 400 }
      );
    }

    // Decrypt the access token
    if (!bankAccount.plaidAccessToken) {
      return NextResponse.json(
        { error: "No Plaid access token found for this account" },
        { status: 400 }
      );
    }

    const accessToken = decrypt(bankAccount.plaidAccessToken);

    // Fetch current balance from Plaid
    const balance = await getBalance(
      accessToken,
      bankAccount.plaidAccountId || undefined
    );

    // Update last synced time
    await db
      .update(bankAccounts)
      .set({
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(bankAccounts.id, bankAccount.id));

    // Create balance snapshot
    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD

    await db.insert(balanceSnapshots).values({
      bankAccountId: bankAccount.id,
      balance: balance.current.toString(),
      availableBalance: balance.available?.toString() || null,
      snapshotDate: today,
      syncSource: "plaid",
    } as any);

    return NextResponse.json({
      success: true,
      account_id: bankAccount.id,
      balance: balance.current,
      available_balance: balance.available,
      synced_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error in sync-balance:", error);
    return NextResponse.json(
      {
        error: "Failed to sync balance",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
