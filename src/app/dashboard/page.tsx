"use client";

import { useState, useEffect } from "react";
import { redirect, useRouter } from "next/navigation";
import {
  Wallet,
  Loader2,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { getCategoryIcon, getCategoryLabel, categorizeTransaction } from "@/lib/categorize";

interface Transaction {
  id: string;
  amount: number;
  name: string;
  merchantName: string | null;
  category: string | null;
  subcategory: string | null;
  pending: boolean;
  transactionDate: string;
  authorizedDate: string | null;
  logoUrl: string | null;
  accountName: string | null;
  institutionName: string | null;
}

interface SafeToSpendData {
  safeToSpend: number;
  currentBalance: number;
  totalBills: number;
  dailyBillObligation: number;
  daysRemaining: number;
  dailyAllowance: number;
  breakdown: {
    availablePerDay: number;
    billsPerDay: number;
    netPerDay: number;
  };
  bills: Array<{
    id: string;
    name: string;
    amount: number;
    dueDay: number;
    frequency: string;
    dailyAmount: number;
    category: string | null;
  }>;
}

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [safeToSpend, setSafeToSpend] = useState<SafeToSpendData | null>(null);
  const [isLoadingSafeToSpend, setIsLoadingSafeToSpend] = useState(true);

  // Redirect to login if not authenticated
  if (!isPending && !session) {
    redirect("/login");
  }

  // Fetch safe-to-spend calculation
  const fetchSafeToSpend = async () => {
    setIsLoadingSafeToSpend(true);
    try {
      const response = await fetch("/api/budget/safe-to-spend");
      if (!response.ok) {
        console.warn("Failed to fetch safe-to-spend:", response.status);
        setSafeToSpend(null);
        return;
      }
      const data = await response.json();
      setSafeToSpend(data);
    } catch (error) {
      console.error("Error fetching safe-to-spend:", error);
      setSafeToSpend(null);
    } finally {
      setIsLoadingSafeToSpend(false);
    }
  };

  // Fetch transactions and safe-to-spend on mount
  useEffect(() => {
    if (session) {
      fetchTransactions();
      fetchSafeToSpend();
    }
  }, [session]);

  const fetchTransactions = async () => {
    setIsLoadingTransactions(true);
    try {
      const response = await fetch("/api/transactions/list?limit=10");
      if (!response.ok) {
        // Don't throw errors in development - just show empty state
        // This handles cases where DB migrations haven't been run yet
        console.warn("Failed to fetch transactions:", response.status, response.statusText);
        setTransactions([]);
        return;
      }
      const data = await response.json();
      setTransactions(data.transactions || []);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      // Set empty array so we show the empty state instead of error
      setTransactions([]);
    } finally {
      setIsLoadingTransactions(false);
    }
  };

  const handleSyncTransactions = async () => {
    setIsSyncing(true);
    try {
      const response = await fetch("/api/plaid/sync-transactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Failed to sync transactions");
      }

      await fetchTransactions();
    } catch (error) {
      console.error("Error syncing transactions:", error);
    } finally {
      setIsSyncing(false);
    }
  };

  if (isPending) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-6 py-8">
        <div className="max-w-7xl mx-auto">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-sm text-gray-500 mt-1">
              Welcome back, {session?.user.name || "there"}
            </p>
          </div>

          {/* Main Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Safe to Spend Card */}
            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
              {isLoadingSafeToSpend ? (
                <div className="flex flex-col items-center justify-center h-48">
                  <Loader2 className="h-8 w-8 animate-spin text-gray-400 mb-3" />
                  <p className="text-sm text-gray-500">Calculating...</p>
                </div>
              ) : safeToSpend ? (
                <>
                  <div className="text-sm text-gray-500 mb-2">Safe to Spend</div>
                  <div
                    className={`text-5xl font-bold mb-4 ${
                      safeToSpend.safeToSpend < 0
                        ? "text-red-500"
                        : "bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent"
                    }`}
                  >
                    ${Math.abs(safeToSpend.safeToSpend).toFixed(2)}
                  </div>
                  <div className="text-sm text-gray-500 mb-6">
                    {safeToSpend.safeToSpend < 0
                      ? "Over budget today"
                      : "Available to spend today"}
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Current Balance</span>
                      <span className="font-semibold text-gray-900">
                        ${safeToSpend.currentBalance.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Daily Allowance</span>
                      <span className="font-semibold text-gray-900">
                        ${safeToSpend.dailyAllowance.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Daily Bills</span>
                      <span className="font-semibold text-red-500">
                        -${safeToSpend.dailyBillObligation.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <Wallet className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <div className="text-4xl font-bold text-gray-900 mb-2">$0.00</div>
                  <p className="text-sm text-gray-500 mb-6">
                    Complete setup to start tracking
                  </p>
                  <button
                    onClick={() => router.push("/setup")}
                    className="px-6 py-2.5 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-lg font-medium hover:shadow-lg transition-shadow"
                  >
                    Complete Setup
                  </button>
                </div>
              )}
            </div>

            {/* Monthly Progress Card */}
            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
              <div className="text-sm text-gray-500 mb-2">This Month</div>
              {safeToSpend && (
                <>
                  <div className="text-5xl font-bold bg-gradient-to-r from-teal-400 to-cyan-500 bg-clip-text text-transparent mb-4">
                    +${safeToSpend.currentBalance.toFixed(0)}
                  </div>
                  <div className="text-sm text-gray-500 mb-6">
                    {safeToSpend.daysRemaining} days remaining
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Total Bills</span>
                      <span className="font-semibold text-gray-900">
                        ${safeToSpend.totalBills.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Per Day</span>
                      <span className="font-semibold text-gray-900">
                        ${safeToSpend.breakdown.availablePerDay.toFixed(2)}
                      </span>
                    </div>
                    {safeToSpend.bills.length === 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-100">
                        <p className="text-sm text-gray-500 text-center">
                          Add bills to track spending
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Weekly Calendar */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-6">This Week</h3>
            <div className="grid grid-cols-7 gap-3">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div
                  key={day}
                  className="text-center p-3 rounded-xl hover:bg-gray-50 transition-colors"
                >
                  <p className="text-xs text-gray-500 mb-2">{day}</p>
                  <p className="text-sm font-semibold text-gray-900">$0</p>
                  <div className="mt-2 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-pink-500 to-purple-600 rounded-full"
                      style={{ width: "0%" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900">Recent Transactions</h3>
              <div className="flex gap-2">
                <button
                  onClick={handleSyncTransactions}
                  disabled={isSyncing}
                  className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                >
                  {isSyncing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={() => router.push("/accounts")}
                  className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1"
                >
                  View All
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isLoadingTransactions ? (
              <div className="flex justify-center items-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
              </div>
            ) : transactions.length === 0 ? (
              <div className="text-center py-12">
                <Wallet className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                <h3 className="text-base font-semibold text-gray-900 mb-2">
                  No transactions yet
                </h3>
                <p className="text-sm text-gray-500 mb-6">
                  Connect a bank account to start tracking your spending
                </p>
                <button
                  onClick={() => router.push("/accounts")}
                  className="px-6 py-2.5 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-lg font-medium hover:shadow-lg transition-shadow"
                >
                  Connect Bank Account
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                {transactions.map((txn) => {
                  const categorized = categorizeTransaction(
                    txn.category,
                    txn.amount,
                    txn.name
                  );
                  const isIncome = txn.amount > 0;

                  return (
                    <div
                      key={txn.id}
                      className="flex items-center justify-between p-4 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-4 flex-1">
                        <div className="text-2xl">
                          {getCategoryIcon(categorized.category)}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">
                            {txn.merchantName || txn.name}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-xs text-gray-500">
                              {new Date(txn.transactionDate).toLocaleDateString()}
                            </p>
                            {txn.accountName && (
                              <>
                                <span className="text-gray-400">•</span>
                                <p className="text-xs text-gray-500">
                                  {txn.accountName}
                                </p>
                              </>
                            )}
                            {txn.category && (
                              <>
                                <span className="text-gray-400">•</span>
                                <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded">
                                  {getCategoryLabel(categorized.category)}
                                </span>
                              </>
                            )}
                            {txn.pending && (
                              <span className="text-xs px-2 py-0.5 border border-gray-200 text-gray-600 rounded">
                                Pending
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-base font-semibold ${
                            isIncome
                              ? "text-teal-500"
                              : "text-gray-900"
                          }`}
                        >
                          {isIncome ? "+" : "-"}$
                          {Math.abs(txn.amount).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Savings Bucket */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Savings Bucket</h3>
            <div className="text-4xl font-bold bg-gradient-to-r from-teal-400 to-cyan-500 bg-clip-text text-transparent mb-1">
              $0.00
            </div>
            <p className="text-sm text-gray-500">Total saved this month</p>
          </div>
        </div>
      </div>
    </div>
  );
}
