import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { createLinkToken } from "@/lib/plaid";

/**
 * POST /api/plaid/create-link-token
 * Create a Plaid Link token for initializing Plaid Link UI
 */
export async function POST() {
  try {
    // Check authentication
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Create link token
    const linkToken = await createLinkToken(userId);

    return NextResponse.json({
      link_token: linkToken,
    });
  } catch (error) {
    console.error("Error in create-link-token:", error);
    return NextResponse.json(
      {
        error: "Failed to create link token",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
