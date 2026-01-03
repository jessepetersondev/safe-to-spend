import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { plaidItems } from "@/lib/schema";

/**
 * POST /api/plaid/webhook
 * Handle Plaid webhook notifications
 *
 * Common webhook types:
 * - ITEM_LOGIN_REQUIRED: User needs to re-authenticate
 * - ITEM_ERROR: Connection error
 * - TRANSACTIONS_SYNC_UPDATED: New transactions available
 * - ITEM_UPDATED: Item successfully updated
 */
export async function POST(request: Request) {
  try {
    // Parse webhook payload
    const body = await request.json();

    const { webhook_type, webhook_code, item_id, error } = body;

    console.warn("Plaid webhook received:", {
      type: webhook_type,
      code: webhook_code,
      item_id,
    });

    // Find the plaid item in database
    const items = await db
      .select()
      .from(plaidItems)
      .where(eq(plaidItems.plaidItemId, item_id))
      .limit(1);

    if (items.length === 0) {
      console.warn(`Plaid item not found: ${item_id}`);
      return NextResponse.json({ received: true });
    }

    const plaidItem = items[0]!;

    // Handle different webhook types
    switch (webhook_type) {
      case "ITEM":
        await handleItemWebhook(plaidItem.id, webhook_code, error);
        break;

      case "TRANSACTIONS":
        await handleTransactionsWebhook(plaidItem.id, webhook_code);
        break;

      default:
        console.warn(`Unhandled webhook type: ${webhook_type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Error processing webhook:", error);
    // Return 200 to acknowledge receipt even if processing failed
    // This prevents Plaid from retrying unnecessarily
    return NextResponse.json({ received: true, error: "Processing failed" });
  }
}

/**
 * Handle ITEM webhook types
 */
async function handleItemWebhook(
  plaidItemId: string,
  webhookCode: string,
  error: any
) {
  switch (webhookCode) {
    case "ERROR":
      // Item has an error (e.g., login required)
      await db
        .update(plaidItems)
        .set({
          status: "error",
          errorCode: error?.error_code || null,
          errorMessage: error?.error_message || null,
          updatedAt: new Date(),
        })
        .where(eq(plaidItems.id, plaidItemId));

      console.warn(`Item ${plaidItemId} has error:`, error);
      // TODO: Notify user via email/notification
      break;

    case "PENDING_EXPIRATION":
      // Access token will expire soon - user needs to re-authenticate
      console.warn(`Item ${plaidItemId} pending expiration`);
      // TODO: Notify user to reconnect
      break;

    case "LOGIN_REPAIRED":
      // Item successfully reconnected
      await db
        .update(plaidItems)
        .set({
          status: "active",
          errorCode: null,
          errorMessage: null,
          lastSuccessfulUpdate: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(plaidItems.id, plaidItemId));

      console.warn(`Item ${plaidItemId} login repaired`);
      break;

    case "WEBHOOK_UPDATE_ACKNOWLEDGED":
      // Webhook URL was updated
      console.warn(`Webhook update acknowledged for item ${plaidItemId}`);
      break;

    default:
      console.warn(`Unhandled ITEM webhook code: ${webhookCode}`);
  }
}

/**
 * Handle TRANSACTIONS webhook types
 */
async function handleTransactionsWebhook(
  plaidItemId: string,
  webhookCode: string
) {
  switch (webhookCode) {
    case "SYNC_UPDATES_AVAILABLE":
      // New transactions are available - trigger sync
      console.warn(`Sync updates available for item ${plaidItemId}`);

      try {
        // Trigger transaction sync for this item
        // Note: We're calling the sync endpoint internally
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
        await fetch(`${baseUrl}/api/plaid/sync-transactions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ item_id: plaidItemId }),
        });

        console.warn(`Successfully triggered sync for item ${plaidItemId}`);
      } catch (error) {
        console.error(`Failed to sync transactions for item ${plaidItemId}:`, error);
      }
      break;

    case "TRANSACTIONS_REMOVED":
      // Historical transactions were removed
      console.warn(`Transactions removed for item ${plaidItemId}`);
      // The sync endpoint will handle removed transactions automatically
      break;

    default:
      console.warn(`Unhandled TRANSACTIONS webhook code: ${webhookCode}`);
  }
}
