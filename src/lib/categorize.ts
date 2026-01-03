/**
 * Transaction categorization utilities
 * Maps Plaid categories to simplified spending categories
 */

export type SpendingCategory =
  | "FOOD_AND_DRINK"
  | "SHOPPING"
  | "TRANSPORTATION"
  | "ENTERTAINMENT"
  | "BILLS_AND_UTILITIES"
  | "HEALTHCARE"
  | "TRAVEL"
  | "INCOME"
  | "TRANSFER"
  | "OTHER";

export interface CategorizedTransaction {
  category: SpendingCategory;
  isIncome: boolean;
  isTransfer: boolean;
  shouldCount: boolean; // Whether this should count towards spending
}

/**
 * Categorize a transaction based on Plaid category data
 * @param plaidCategory - Primary category from Plaid
 * @param amount - Transaction amount (negative = expense, positive = income)
 * @param name - Transaction name/description
 */
export function categorizeTransaction(
  plaidCategory: string | null,
  amount: number,
  name: string
): CategorizedTransaction {
  const isPositive = amount > 0;
  const lowerName = name.toLowerCase();

  // Check for transfers (don't count as spending)
  if (
    plaidCategory?.includes("TRANSFER") ||
    lowerName.includes("transfer") ||
    lowerName.includes("payment from") ||
    lowerName.includes("payment to")
  ) {
    return {
      category: "TRANSFER",
      isIncome: false,
      isTransfer: true,
      shouldCount: false,
    };
  }

  // Check for income (positive amounts)
  if (
    isPositive ||
    plaidCategory?.includes("INCOME") ||
    lowerName.includes("deposit") ||
    lowerName.includes("payroll") ||
    lowerName.includes("salary")
  ) {
    return {
      category: "INCOME",
      isIncome: true,
      isTransfer: false,
      shouldCount: false,
    };
  }

  // Map Plaid categories to simplified categories
  let category: SpendingCategory = "OTHER";

  if (plaidCategory) {
    const upperCategory = plaidCategory.toUpperCase();

    if (
      upperCategory.includes("FOOD") ||
      upperCategory.includes("RESTAURANT") ||
      upperCategory.includes("GROCERY")
    ) {
      category = "FOOD_AND_DRINK";
    } else if (
      upperCategory.includes("SHOP") ||
      upperCategory.includes("RETAIL") ||
      upperCategory.includes("MERCHANDISE")
    ) {
      category = "SHOPPING";
    } else if (
      upperCategory.includes("TRANSPORTATION") ||
      upperCategory.includes("GAS") ||
      upperCategory.includes("PARKING") ||
      upperCategory.includes("TAXI") ||
      upperCategory.includes("RIDESHARE")
    ) {
      category = "TRANSPORTATION";
    } else if (
      upperCategory.includes("ENTERTAINMENT") ||
      upperCategory.includes("RECREATION")
    ) {
      category = "ENTERTAINMENT";
    } else if (
      upperCategory.includes("BILL") ||
      upperCategory.includes("UTILITIES") ||
      upperCategory.includes("RENT") ||
      upperCategory.includes("MORTGAGE") ||
      upperCategory.includes("INSURANCE")
    ) {
      category = "BILLS_AND_UTILITIES";
    } else if (
      upperCategory.includes("HEALTH") ||
      upperCategory.includes("MEDICAL")
    ) {
      category = "HEALTHCARE";
    } else if (
      upperCategory.includes("TRAVEL") ||
      upperCategory.includes("HOTEL") ||
      upperCategory.includes("AIRLINE")
    ) {
      category = "TRAVEL";
    }
  }

  return {
    category,
    isIncome: false,
    isTransfer: false,
    shouldCount: true, // Count as spending
  };
}

/**
 * Get a human-readable label for a spending category
 */
export function getCategoryLabel(category: SpendingCategory): string {
  const labels: Record<SpendingCategory, string> = {
    FOOD_AND_DRINK: "Food & Drink",
    SHOPPING: "Shopping",
    TRANSPORTATION: "Transportation",
    ENTERTAINMENT: "Entertainment",
    BILLS_AND_UTILITIES: "Bills & Utilities",
    HEALTHCARE: "Healthcare",
    TRAVEL: "Travel",
    INCOME: "Income",
    TRANSFER: "Transfer",
    OTHER: "Other",
  };

  return labels[category];
}

/**
 * Get an emoji icon for a spending category
 */
export function getCategoryIcon(category: SpendingCategory): string {
  const icons: Record<SpendingCategory, string> = {
    FOOD_AND_DRINK: "🍔",
    SHOPPING: "🛍️",
    TRANSPORTATION: "🚗",
    ENTERTAINMENT: "🎬",
    BILLS_AND_UTILITIES: "💡",
    HEALTHCARE: "⚕️",
    TRAVEL: "✈️",
    INCOME: "💰",
    TRANSFER: "↔️",
    OTHER: "📌",
  };

  return icons[category];
}
