import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  uuid,
  decimal,
  date,
  integer,
  time,
  unique,
} from "drizzle-orm/pg-core";

// IMPORTANT! ID fields should ALWAYS use UUID types, EXCEPT the BetterAuth tables.


export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text("image"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("user_email_idx").on(table.email)]
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("session_user_id_idx").on(table.userId),
    index("session_token_idx").on(table.token),
  ]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    index("account_provider_account_idx").on(table.providerId, table.accountId),
  ]
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

// Safe-to-Spend Tables (All use UUID for IDs)

export const bankAccounts = pgTable(
  "bank_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    plaidAccessToken: text("plaid_access_token"), // Encrypted
    plaidItemId: text("plaid_item_id"),
    plaidAccountId: text("plaid_account_id"),
    accountName: text("account_name").notNull(),
    accountType: text("account_type"), // "checking" or "savings"
    accountMask: text("account_mask"), // Last 4 digits
    institutionName: text("institution_name"),
    isPrimary: boolean("is_primary").default(false).notNull(),
    isManual: boolean("is_manual").default(false).notNull(),
    manualBalance: decimal("manual_balance", { precision: 12, scale: 2 }),
    lastSyncedAt: timestamp("last_synced_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("bank_accounts_user_id_idx").on(table.userId),
    index("bank_accounts_plaid_item_id_idx").on(table.plaidItemId),
    index("bank_accounts_primary_idx").on(table.isPrimary, table.userId),
    unique("bank_accounts_plaid_item_id_unique").on(table.plaidItemId),
  ]
);

export const balanceSnapshots = pgTable(
  "balance_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bankAccountId: uuid("bank_account_id")
      .notNull()
      .references(() => bankAccounts.id, { onDelete: "cascade" }),
    balance: decimal("balance", { precision: 12, scale: 2 }).notNull(),
    availableBalance: decimal("available_balance", { precision: 12, scale: 2 }),
    snapshotDate: date("snapshot_date").notNull(),
    snapshotTime: timestamp("snapshot_time").defaultNow().notNull(),
    syncSource: text("sync_source").notNull(), // "plaid", "manual", "reconciliation"
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("balance_snapshots_account_date_idx").on(
      table.bankAccountId,
      table.snapshotDate
    ),
    index("balance_snapshots_date_idx").on(table.snapshotDate),
    unique("balance_snapshots_unique").on(
      table.bankAccountId,
      table.snapshotDate,
      table.syncSource
    ),
  ]
);

export const weeklyBudgets = pgTable(
  "weekly_budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bankAccountId: uuid("bank_account_id")
      .notNull()
      .references(() => bankAccounts.id, { onDelete: "cascade" }),
    weekStartDate: date("week_start_date").notNull(),
    weekEndDate: date("week_end_date").notNull(),
    startingBalance: decimal("starting_balance", { precision: 12, scale: 2 })
      .notNull(),
    totalAllocated: decimal("total_allocated", { precision: 12, scale: 2 })
      .notNull(),
    unallocatedAmount: decimal("unallocated_amount", {
      precision: 12,
      scale: 2,
    }).default("0"),
    isActive: boolean("is_active").default(true).notNull(),
    rolloverPreference: text("rollover_preference").notNull(), // "next_day", "distribute", "savings", "split"
    rolloverSplitPercentage: integer("rollover_split_percentage").default(50),
    autoRollover: boolean("auto_rollover").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("weekly_budgets_user_week_idx").on(table.userId, table.weekStartDate),
    index("weekly_budgets_active_idx").on(table.isActive, table.userId),
    unique("weekly_budgets_user_week_unique").on(
      table.userId,
      table.weekStartDate
    ),
  ]
);

export const dailyAllocations = pgTable(
  "daily_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weeklyBudgetId: uuid("weekly_budget_id")
      .notNull()
      .references(() => weeklyBudgets.id, { onDelete: "cascade" }),
    allocationDate: date("allocation_date").notNull(),
    allocatedAmount: decimal("allocated_amount", { precision: 12, scale: 2 })
      .notNull(),
    spentAmount: decimal("spent_amount", { precision: 12, scale: 2 }).default(
      "0"
    ),
    rolloverFromPrevious: decimal("rollover_from_previous", {
      precision: 12,
      scale: 2,
    }).default("0"),
    isReconciled: boolean("is_reconciled").default(false).notNull(),
    reconciledAt: timestamp("reconciled_at"),
    actualBalanceEod: decimal("actual_balance_eod", {
      precision: 12,
      scale: 2,
    }),
    expectedBalanceEod: decimal("expected_balance_eod", {
      precision: 12,
      scale: 2,
    }),
    variance: decimal("variance", { precision: 12, scale: 2 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("daily_allocations_budget_date_idx").on(
      table.weeklyBudgetId,
      table.allocationDate
    ),
    index("daily_allocations_date_idx").on(table.allocationDate),
    index("daily_allocations_reconciled_idx").on(
      table.isReconciled,
      table.allocationDate
    ),
    unique("daily_allocations_budget_date_unique").on(
      table.weeklyBudgetId,
      table.allocationDate
    ),
  ]
);

export const savingsBucket = pgTable(
  "savings_bucket",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    currentBalance: decimal("current_balance", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    totalDeposited: decimal("total_deposited", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    totalWithdrawn: decimal("total_withdrawn", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [unique("savings_bucket_user_unique").on(table.userId)]
);

export const savingsTransactions = pgTable(
  "savings_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    savingsBucketId: uuid("savings_bucket_id")
      .notNull()
      .references(() => savingsBucket.id, { onDelete: "cascade" }),
    transactionType: text("transaction_type").notNull(), // "deposit" or "withdrawal"
    amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
    source: text("source").notNull(), // "rollover", "manual", "allocation_adjustment"
    dailyAllocationId: uuid("daily_allocation_id").references(
      () => dailyAllocations.id,
      { onDelete: "set null" }
    ),
    description: text("description"),
    transactionDate: timestamp("transaction_date").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("savings_transactions_bucket_date_idx").on(
      table.savingsBucketId,
      table.transactionDate
    ),
    index("savings_transactions_allocation_idx").on(table.dailyAllocationId),
  ]
);

export const userPreferences = pgTable(
  "user_preferences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    weekStartDay: text("week_start_day").default("monday").notNull(), // "monday" or "sunday"
    autoSyncEnabled: boolean("auto_sync_enabled").default(true).notNull(),
    syncFrequencyHours: integer("sync_frequency_hours").default(6).notNull(),
    enableNotifications: boolean("enable_notifications")
      .default(true)
      .notNull(),
    notifyApproachingLimit: boolean("notify_approaching_limit")
      .default(true)
      .notNull(),
    approachingLimitThreshold: integer("approaching_limit_threshold")
      .default(80)
      .notNull(),
    notifyExceededBudget: boolean("notify_exceeded_budget")
      .default(true)
      .notNull(),
    notifyDailySummary: boolean("notify_daily_summary")
      .default(true)
      .notNull(),
    dailySummaryTime: time("daily_summary_time").default("20:00:00"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [unique("user_preferences_user_unique").on(table.userId)]
);

export const plaidItems = pgTable(
  "plaid_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    plaidItemId: text("plaid_item_id").notNull(),
    plaidAccessToken: text("plaid_access_token").notNull(), // Encrypted
    institutionId: text("institution_id"),
    institutionName: text("institution_name"),
    status: text("status").default("active").notNull(), // "active", "error", "disconnected"
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    lastSuccessfulUpdate: timestamp("last_successful_update"),
    webhookUrl: text("webhook_url"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("plaid_items_user_idx").on(table.userId),
    index("plaid_items_item_id_idx").on(table.plaidItemId),
    index("plaid_items_status_idx").on(table.status),
    unique("plaid_items_item_id_unique").on(table.plaidItemId),
  ]
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bankAccountId: uuid("bank_account_id")
      .notNull()
      .references(() => bankAccounts.id, { onDelete: "cascade" }),
    plaidTransactionId: text("plaid_transaction_id").notNull(),
    plaidAccountId: text("plaid_account_id").notNull(),
    amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
    isoCurrencyCode: text("iso_currency_code").default("USD").notNull(),
    category: text("category"), // Plaid category
    categoryId: text("category_id"), // Plaid category ID
    subcategory: text("subcategory"),
    merchantName: text("merchant_name"),
    name: text("name").notNull(), // Transaction description
    pending: boolean("pending").default(false).notNull(),
    transactionDate: date("transaction_date").notNull(),
    authorizedDate: date("authorized_date"),
    paymentChannel: text("payment_channel"), // "online", "in store", "other"
    transactionType: text("transaction_type"), // "place", "digital", "special", "unresolved"
    logoUrl: text("logo_url"),
    website: text("website"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("transactions_user_idx").on(table.userId),
    index("transactions_account_idx").on(table.bankAccountId),
    index("transactions_date_idx").on(table.transactionDate),
    index("transactions_pending_idx").on(table.pending),
    unique("transactions_plaid_id_unique").on(table.plaidTransactionId),
  ]
);

/**
 * Bills table - tracks recurring bills for safe-to-spend calculations
 */
export const bills = pgTable(
  "bills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(), // e.g., "RENT", "Electric Bill"
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // Bill amount
    dueDay: integer("due_day").notNull(), // Day of month (1-31)
    frequency: text("frequency").default("monthly").notNull(), // 'monthly', 'weekly', 'biweekly'
    isActive: boolean("is_active").default(true).notNull(),
    category: text("category"), // Optional categorization (utilities, rent, insurance, etc.)
    notes: text("notes"), // Optional notes
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("bills_user_idx").on(table.userId),
    index("bills_active_idx").on(table.isActive, table.userId),
    index("bills_due_day_idx").on(table.dueDay),
  ]
);
