import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import { getBalance, syncTransactions } from "@/lib/plaid";
import { bankAccounts, plaidItems, balanceSnapshots, userPreferences, transactions } from "@/lib/schema";

/**
 * GET /api/cron/auto-sync
 * Automatically sync balances and transactions for all active accounts
 * This endpoint should be called by a cron job (e.g., Vercel Cron)
 *
 * Security: Protect this endpoint with a secret token in production
 */
export async function GET(request: Request) {
  try {
    // Verify authorization (optional but recommended)
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const syncResults = {
      accountsSynced: 0,
      balancesUpdated: 0,
      transactionsSynced: 0,
      errors: [] as string[],
    };

    // Get all active Plaid items
    const activeItems = await db
      .select({
        item: plaidItems,
        userPref: userPreferences,
      })
      .from(plaidItems)
      .leftJoin(userPreferences, eq(plaidItems.userId, userPreferences.userId))
      .where(eq(plaidItems.status, "active"));

    for (const { item, userPref } of activeItems) {
      try {
        // Check if user has auto-sync enabled (default to true)
        const autoSyncEnabled = userPref?.autoSyncEnabled ?? true;

        if (!autoSyncEnabled) {
          continue;
        }

        // Check sync frequency (default to 6 hours)
        const syncFrequencyHours = userPref?.syncFrequencyHours ?? 6;
        const lastSync = item.lastSuccessfulUpdate;

        if (lastSync) {
          const hoursSinceLastSync =
            (Date.now() - new Date(lastSync).getTime()) / (1000 * 60 * 60);

          if (hoursSinceLastSync < syncFrequencyHours) {
            continue; // Skip if synced recently
          }
        }

        const accessToken = decrypt(item.plaidAccessToken);

        // Get all bank accounts for this item
        const accounts = await db
          .select()
          .from(bankAccounts)
          .where(eq(bankAccounts.plaidItemId, item.plaidItemId));

        // Sync balance for each account
        for (const account of accounts) {
          if (account.isManual || !account.plaidAccountId) {
            continue;
          }

          try {
            const balance = await getBalance(accessToken, account.plaidAccountId);

            // Update last synced time
            await db
              .update(bankAccounts)
              .set({
                lastSyncedAt: new Date(),
                updatedAt: new Date(),
              })
              .where(eq(bankAccounts.id, account.id));

            // Create balance snapshot
            const today = new Date().toISOString().split("T")[0];

            await db
              .insert(balanceSnapshots)
              .values({
                bankAccountId: account.id,
                balance: balance.current.toString(),
                availableBalance: balance.available?.toString() || null,
                snapshotDate: today,
                syncSource: "plaid_auto",
              } as any)
              .onConflictDoUpdate({
                target: [
                  balanceSnapshots.bankAccountId,
                  balanceSnapshots.snapshotDate,
                  balanceSnapshots.syncSource,
                ],
                set: {
                  balance: balance.current.toString(),
                  availableBalance: balance.available?.toString() || null,
                  snapshotTime: new Date(),
                },
              });

            syncResults.balancesUpdated++;
          } catch (error) {
            console.error(`Error syncing balance for account ${account.id}:`, error);
            syncResults.errors.push(
              `Balance sync failed for account ${account.accountName}`
            );
          }
        }

        // Sync transactions
        try {
          let hasMore = true;
          let cursor: string | undefined;
          let transactionsCount = 0;

          while (hasMore) {
            const syncResult = await syncTransactions(accessToken, cursor);

            // Process added transactions
            for (const txn of syncResult.added) {
              const bankAccountsForTxn = await db
                .select()
                .from(bankAccounts)
                .where(
                  and(
                    eq(bankAccounts.plaidAccountId, txn.account_id),
                    eq(bankAccounts.plaidItemId, item.plaidItemId)
                  )
                )
                .limit(1);

              if (bankAccountsForTxn.length === 0) {
                continue;
              }

              const bankAccount = bankAccountsForTxn[0]!;

              await db
                .insert(transactions)
                .values({
                  userId: item.userId,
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

              transactionsCount++;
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

              transactionsCount++;
            }

            // Process removed transactions
            for (const txn of syncResult.removed) {
              await db
                .delete(transactions)
                .where(eq(transactions.plaidTransactionId, txn.transaction_id));

              transactionsCount++;
            }

            cursor = syncResult.nextCursor;
            hasMore = syncResult.hasMore;
          }

          syncResults.transactionsSynced += transactionsCount;
        } catch (error) {
          console.error(`Error syncing transactions for item ${item.id}:`, error);
          syncResults.errors.push(
            `Transaction sync failed for item ${item.institutionName}`
          );
        }

        // Update last successful update
        await db
          .update(plaidItems)
          .set({
            lastSuccessfulUpdate: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(plaidItems.id, item.id));

        syncResults.accountsSynced++;
      } catch (error) {
        console.error(`Error syncing item ${item.id}:`, error);
        syncResults.errors.push(
          `Sync failed for ${item.institutionName || "unknown institution"}`
        );
      }
    }

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...syncResults,
    });
  } catch (error) {
    console.error("Error in auto-sync cron:", error);
    return NextResponse.json(
      {
        error: "Failed to run auto-sync",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
