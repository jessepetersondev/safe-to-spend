import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { encrypt } from "@/lib/encryption";
import { exchangePublicToken, getAccounts, getBalance, getInstitution } from "@/lib/plaid";
import {
  plaidItems,
  bankAccounts,
  balanceSnapshots,
} from "@/lib/schema";

/**
 * POST /api/plaid/exchange-public-token
 * Exchange public token for access token and store bank account info
 * Body: { public_token: string, metadata: { institution: { name, institution_id }, accounts: [] } }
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
    const { public_token, metadata } = body;

    if (!public_token) {
      return NextResponse.json(
        { error: "public_token is required" },
        { status: 400 }
      );
    }

    // Exchange public token for access token
    const { accessToken, itemId } = await exchangePublicToken(public_token);

    // Encrypt the access token before storing
    const encryptedAccessToken = encrypt(accessToken);

    // Get institution details
    let institutionName = metadata?.institution?.name || "Unknown Bank";
    const institutionId = metadata?.institution?.institution_id;

    if (institutionId) {
      try {
        const institution = await getInstitution(institutionId);
        institutionName = institution.name;
      } catch (error) {
        console.warn("Could not fetch institution details:", error);
      }
    }

    // Create plaid_items record
    await db
      .insert(plaidItems)
      .values({
        userId,
        plaidItemId: itemId,
        plaidAccessToken: encryptedAccessToken,
        institutionId: institutionId || null,
        institutionName,
        status: "active",
      })
      .returning();

    // Get accounts from Plaid
    const accounts = await getAccounts(accessToken);

    // Create bank_accounts records for each account
    const createdAccounts = [];

    for (const account of accounts) {
      // Get initial balance
      let currentBalance = account.balances.current || 0;
      let availableBalance = account.balances.available || null;

      try {
        const balance = await getBalance(accessToken, account.account_id);
        currentBalance = balance.current;
        availableBalance = balance.available;
      } catch (error) {
        console.warn("Could not fetch balance for account:", account.account_id);
      }

      // Determine if this should be the primary account
      // Set first checking account as primary
      const isPrimaryAccount = createdAccounts.length === 0 && account.subtype === "checking";

      const [newBankAccount] = await db
        .insert(bankAccounts)
        .values({
          userId,
          plaidAccessToken: encryptedAccessToken,
          plaidItemId: itemId,
          plaidAccountId: account.account_id,
          accountName: account.name,
          accountType: account.type,
          accountMask: account.mask || null,
          institutionName,
          isPrimary: isPrimaryAccount,
          isManual: false,
          lastSyncedAt: new Date(),
        })
        .returning() as any;

      // Create initial balance snapshot
      await db.insert(balanceSnapshots).values({
        bankAccountId: newBankAccount.id,
        balance: currentBalance.toString(),
        availableBalance: availableBalance?.toString() || null,
        snapshotDate: new Date().toISOString().split("T")[0], // YYYY-MM-DD
        syncSource: "plaid",
      } as any);

      createdAccounts.push({
        id: newBankAccount.id,
        name: newBankAccount.accountName,
        mask: newBankAccount.accountMask,
        type: account.type,
        isPrimary: newBankAccount.isPrimary,
        balance: currentBalance,
      });
    }

    return NextResponse.json({
      success: true,
      item_id: itemId,
      accounts: createdAccounts,
    });
  } catch (error) {
    console.error("Error in exchange-public-token:", error);
    return NextResponse.json(
      {
        error: "Failed to exchange public token",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
