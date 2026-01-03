import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, and, desc } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { transactions, bankAccounts } from "@/lib/schema";

/**
 * GET /api/transactions/list
 * List transactions for the authenticated user
 * Query params: ?account_id=xxx&limit=50&offset=0
 */
export async function GET(request: Request) {
  try {
    // Check authentication
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get("account_id");
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Build query
    let query = db
      .select({
        transaction: transactions,
        bankAccount: bankAccounts,
      })
      .from(transactions)
      .leftJoin(bankAccounts, eq(transactions.bankAccountId, bankAccounts.id))
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(limit)
      .offset(offset);

    // If account_id is specified, filter by it
    if (accountId) {
      query = db
        .select({
          transaction: transactions,
          bankAccount: bankAccounts,
        })
        .from(transactions)
        .leftJoin(bankAccounts, eq(transactions.bankAccountId, bankAccounts.id))
        .where(
          and(eq(transactions.userId, userId), eq(transactions.bankAccountId, accountId))
        )
        .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
        .limit(limit)
        .offset(offset);
    }

    const results = await query;

    // Format transactions for response
    const formattedTransactions = results.map(({ transaction, bankAccount }) => ({
      id: transaction.id,
      amount: parseFloat(transaction.amount),
      name: transaction.name,
      merchantName: transaction.merchantName,
      category: transaction.category,
      subcategory: transaction.subcategory,
      pending: transaction.pending,
      transactionDate: transaction.transactionDate,
      authorizedDate: transaction.authorizedDate,
      paymentChannel: transaction.paymentChannel,
      logoUrl: transaction.logoUrl,
      website: transaction.website,
      accountName: bankAccount?.accountName || null,
      institutionName: bankAccount?.institutionName || null,
    }));

    return NextResponse.json({
      success: true,
      transactions: formattedTransactions,
      count: formattedTransactions.length,
    });
  } catch (error) {
    console.error("Error in list transactions:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch transactions",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
