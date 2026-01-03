import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { userPreferences } from "@/lib/schema";

/**
 * POST /api/preferences/update
 * Update user preferences
 * Body: { week_start_day?: string, auto_sync_enabled?: boolean, sync_frequency_hours?: number, ... }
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
    const {
      week_start_day,
      auto_sync_enabled,
      sync_frequency_hours,
      enable_notifications,
      notify_approaching_limit,
      approaching_limit_threshold,
      notify_exceeded_budget,
      notify_daily_summary,
      daily_summary_time,
    } = body;

    // Check if preferences exist for this user
    const existing = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);

    const prefsData: any = {};

    if (week_start_day !== undefined) {
      prefsData.weekStartDay = week_start_day;
    }
    if (auto_sync_enabled !== undefined) {
      prefsData.autoSyncEnabled = auto_sync_enabled;
    }
    if (sync_frequency_hours !== undefined) {
      prefsData.syncFrequencyHours = sync_frequency_hours;
    }
    if (enable_notifications !== undefined) {
      prefsData.enableNotifications = enable_notifications;
    }
    if (notify_approaching_limit !== undefined) {
      prefsData.notifyApproachingLimit = notify_approaching_limit;
    }
    if (approaching_limit_threshold !== undefined) {
      prefsData.approachingLimitThreshold = approaching_limit_threshold;
    }
    if (notify_exceeded_budget !== undefined) {
      prefsData.notifyExceededBudget = notify_exceeded_budget;
    }
    if (notify_daily_summary !== undefined) {
      prefsData.notifyDailySummary = notify_daily_summary;
    }
    if (daily_summary_time !== undefined) {
      prefsData.dailySummaryTime = daily_summary_time;
    }

    prefsData.updatedAt = new Date();

    if (existing.length > 0) {
      // Update existing preferences
      await db
        .update(userPreferences)
        .set(prefsData)
        .where(eq(userPreferences.userId, userId));
    } else {
      // Create new preferences
      await db.insert(userPreferences).values({
        userId,
        ...prefsData,
      } as any);
    }

    return NextResponse.json({
      success: true,
      message: "Preferences updated successfully",
    });
  } catch (error) {
    console.error("Error in update preferences:", error);
    return NextResponse.json(
      {
        error: "Failed to update preferences",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
