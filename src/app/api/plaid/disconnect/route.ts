import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import { removeItem } from "@/lib/plaid";
import { bankAccounts, plaidItems } from "@/lib/schema";

/**
 * POST /api/plaid/disconnect
 * Disconnect a bank account and remove Plaid item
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

    // Get the bank account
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

    const bankAccount = accounts[0]!;

    // Check if this is a manual account
    if (bankAccount.isManual) {
      // For manual accounts, just delete the record
      await db
        .delete(bankAccounts)
        .where(eq(bankAccounts.id, account_id));

      return NextResponse.json({
        success: true,
        message: "Manual account deleted",
      });
    }

    // For Plaid accounts, we need to remove the item from Plaid
    if (!bankAccount.plaidAccessToken || !bankAccount.plaidItemId) {
      return NextResponse.json(
        { error: "No Plaid connection found for this account" },
        { status: 400 }
      );
    }

    try {
      // Decrypt the access token
      const accessToken = decrypt(bankAccount.plaidAccessToken);

      // Remove the item from Plaid
      await removeItem(accessToken);

      console.warn(`Removed Plaid item: ${bankAccount.plaidItemId}`);
    } catch (error) {
      console.error("Error removing Plaid item:", error);
      // Continue with database cleanup even if Plaid removal fails
    }

    // Delete the plaid_items record (this will cascade delete bank_accounts)
    if (bankAccount.plaidItemId) {
      await db
        .delete(plaidItems)
        .where(
          and(
            eq(plaidItems.plaidItemId, bankAccount.plaidItemId),
            eq(plaidItems.userId, userId)
          )
        );
    } else {
      // If no plaid_items record exists, delete bank_accounts directly
      await db
        .delete(bankAccounts)
        .where(eq(bankAccounts.id, account_id));
    }

    return NextResponse.json({
      success: true,
      message: "Bank account disconnected successfully",
    });
  } catch (error) {
    console.error("Error in disconnect:", error);
    return NextResponse.json(
      {
        error: "Failed to disconnect account",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
