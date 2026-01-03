import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import { syncTransactions } from "@/lib/plaid";
import { bankAccounts, plaidItems, transactions } from "@/lib/schema";

/**
 * POST /api/plaid/sync-transactions
 * Sync transactions for a specific account or all accounts
 * Body: { account_id?: string, item_id?: string } (optional)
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
    const body = await request.json().catch(() => ({}));
    const { account_id, item_id } = body;

    let itemsToSync: any[] = [];

    if (item_id) {
      // Sync specific Plaid item
      const items = await db
        .select()
        .from(plaidItems)
        .where(
          and(eq(plaidItems.plaidItemId, item_id), eq(plaidItems.userId, userId))
        )
        .limit(1);

      if (items.length === 0) {
        return NextResponse.json(
          { error: "Plaid item not found" },
          { status: 404 }
        );
      }

      itemsToSync = items;
    } else if (account_id) {
      // Sync specific bank account's item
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

      const account = accounts[0]!;

      if (!account.plaidItemId) {
        return NextResponse.json(
          { error: "Account is not connected to Plaid" },
          { status: 400 }
        );
      }

      const items = await db
        .select()
        .from(plaidItems)
        .where(
          and(
            eq(plaidItems.plaidItemId, account.plaidItemId),
            eq(plaidItems.userId, userId)
          )
        )
        .limit(1);

      if (items.length === 0) {
        return NextResponse.json(
          { error: "Plaid item not found" },
          { status: 404 }
        );
      }

      itemsToSync = items;
    } else {
      // Sync all user's Plaid items
      itemsToSync = await db
        .select()
        .from(plaidItems)
        .where(
          and(
            eq(plaidItems.userId, userId),
            eq(plaidItems.status, "active")
          )
        );
    }

    if (itemsToSync.length === 0) {
      return NextResponse.json(
        { error: "No active Plaid connections found" },
        { status: 404 }
      );
    }

    const syncResults = {
      itemsSynced: 0,
      transactionsAdded: 0,
      transactionsModified: 0,
      transactionsRemoved: 0,
    };

    // Sync transactions for each item
    for (const item of itemsToSync) {
      try {
        const accessToken = decrypt(item.plaidAccessToken);

        let hasMore = true;
        let cursor: string | undefined;

        // Fetch all transactions using pagination
        while (hasMore) {
          const syncResult = await syncTransactions(accessToken, cursor);

          // Process added transactions
          for (const txn of syncResult.added) {
            // Get the bank account for this transaction
            const bankAccountsForTxn = await db
              .select()
              .from(bankAccounts)
              .where(
                and(
                  eq(bankAccounts.plaidAccountId, txn.account_id),
                  eq(bankAccounts.userId, userId)
                )
              )
              .limit(1);

            if (bankAccountsForTxn.length === 0) {
              console.warn(
                `Bank account not found for transaction ${txn.transaction_id}`
              );
              continue;
            }

            const bankAccount = bankAccountsForTxn[0]!;

            // Insert or update transaction
            await db
              .insert(transactions)
              .values({
                userId,
                bankAccountId: bankAccount.id,
                plaidTransactionId: txn.transaction_id,
                plaidAccountId: txn.account_id,
                amount: txn.amount.toString(),
                isoCurrencyCode: txn.iso_currency_code || "USD",
                category: txn.personal_finance_category?.primary || null,
                categoryId: txn.category_id || null,
                subcategory: txn.personal_finance_category?.detailed || null,
                merchantName: txn.merchant_name || null,
                name: txn.name,
                pending: txn.pending,
                transactionDate: txn.date,
                authorizedDate: txn.authorized_date || null,
                paymentChannel: txn.payment_channel || null,
                transactionType: txn.transaction_type || null,
                logoUrl: txn.logo_url || null,
                website: txn.website || null,
              } as any)
              .onConflictDoUpdate({
                target: transactions.plaidTransactionId,
                set: {
                  amount: txn.amount.toString(),
                  merchantName: txn.merchant_name || null,
                  name: txn.name,
                  pending: txn.pending,
                  transactionDate: txn.date,
                  authorizedDate: txn.authorized_date || null,
                  updatedAt: new Date(),
                },
              });

            syncResults.transactionsAdded++;
          }

          // Process modified transactions
          for (const txn of syncResult.modified) {
            await db
              .update(transactions)
              .set({
                amount: txn.amount.toString(),
                merchantName: txn.merchant_name || null,
                name: txn.name,
                pending: txn.pending,
                transactionDate: txn.date,
                authorizedDate: txn.authorized_date || null,
                updatedAt: new Date(),
              })
              .where(eq(transactions.plaidTransactionId, txn.transaction_id));

            syncResults.transactionsModified++;
          }

          // Process removed transactions
          for (const txn of syncResult.removed) {
            await db
              .delete(transactions)
              .where(eq(transactions.plaidTransactionId, txn.transaction_id));

            syncResults.transactionsRemoved++;
          }

          cursor = syncResult.nextCursor;
          hasMore = syncResult.hasMore;
        }

        // Update last successful update timestamp
        await db
          .update(plaidItems)
          .set({
            lastSuccessfulUpdate: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(plaidItems.id, item.id));

        syncResults.itemsSynced++;
      } catch (error) {
        console.error(`Error syncing transactions for item ${item.id}:`, error);
        // Continue with other items even if one fails
      }
    }

    return NextResponse.json({
      success: true,
      ...syncResults,
    });
  } catch (error) {
    console.error("Error in sync-transactions:", error);
    return NextResponse.json(
      {
        error: "Failed to sync transactions",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
