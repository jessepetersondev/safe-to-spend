"use client";

import { useState, useEffect } from "react";
import { redirect } from "next/navigation";
import {
  Wallet,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PlaidLinkButton } from "@/components/bank/plaid-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useSession } from "@/lib/auth-client";

interface BankAccount {
  id: string;
  accountName: string;
  accountMask: string | null;
  accountType: string | null;
  institutionName: string | null;
  isPrimary: boolean;
  isManual: boolean;
  lastSyncedAt: string | null;
}

export default function AccountsPage() {
  const { data: session, isPending } = useSession();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null);
  const [disconnectingAccountId, setDisconnectingAccountId] = useState<string | null>(null);

  // Redirect to login if not authenticated
  if (!isPending && !session) {
    redirect("/login");
  }

  // Fetch accounts on mount
  useEffect(() => {
    if (session) {
      fetchAccounts();
    }
  }, [session]);

  const fetchAccounts = async () => {
    setIsLoadingAccounts(true);
    try {
      const response = await fetch("/api/accounts/list");
      if (!response.ok) {
        throw new Error("Failed to fetch accounts");
      }
      const data = await response.json();
      setAccounts(data.accounts || []);
    } catch (error) {
      console.error("Error fetching accounts:", error);
      toast.error("Failed to load accounts");
    } finally {
      setIsLoadingAccounts(false);
    }
  };

  const handlePlaidSuccess = () => {
    // Refresh the accounts list
    fetchAccounts();
  };

  const handleSyncBalance = async (accountId: string) => {
    setSyncingAccountId(accountId);
    try {
      const response = await fetch("/api/plaid/sync-balance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ account_id: accountId }),
      });

      if (!response.ok) {
        throw new Error("Failed to sync balance");
      }

      toast.success("Balance synced successfully");
      fetchAccounts(); // Refresh to show updated sync time
    } catch (error) {
      console.error("Error syncing balance:", error);
      toast.error("Failed to sync balance");
    } finally {
      setSyncingAccountId(null);
    }
  };

  const handleDisconnect = async (accountId: string) => {
    if (!confirm("Are you sure you want to disconnect this account?")) {
      return;
    }

    setDisconnectingAccountId(accountId);
    try {
      const response = await fetch("/api/plaid/disconnect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ account_id: accountId }),
      });

      if (!response.ok) {
        throw new Error("Failed to disconnect account");
      }

      toast.success("Account disconnected successfully");
      fetchAccounts(); // Refresh the list
    } catch (error) {
      console.error("Error disconnecting account:", error);
      toast.error("Failed to disconnect account");
    } finally {
      setDisconnectingAccountId(null);
    }
  };

  if (isPending || isLoadingAccounts) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Bank Accounts</h1>
          <p className="text-muted-foreground">
            Connect your bank accounts to automatically track your spending
          </p>
        </div>

        {/* Connect New Account Button */}
        <div className="mb-8">
          <PlaidLinkButton onSuccess={handlePlaidSuccess} size="lg">
            <Wallet className="mr-2 h-4 w-4" />
            Connect New Account
          </PlaidLinkButton>
        </div>

        {/* Accounts List */}
        <div className="space-y-4">
          {accounts.length === 0 ? (
            <Card className="p-12 text-center">
              <Wallet className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No accounts connected</h3>
              <p className="text-muted-foreground mb-4">
                Connect your first bank account to start tracking your budget
              </p>
            </Card>
          ) : (
            accounts.map((account) => (
              <Card key={account.id} className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="text-lg font-semibold">
                        {account.institutionName || "Bank Account"}
                      </h3>
                      {account.isPrimary && (
                        <Badge variant="default">Primary</Badge>
                      )}
                      {account.isManual && (
                        <Badge variant="secondary">Manual</Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground mb-1">
                      {account.accountName}
                      {account.accountMask && ` •••• ${account.accountMask}`}
                    </p>
                    {account.lastSyncedAt && !account.isManual && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Last synced:{" "}
                        {new Date(account.lastSyncedAt).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {!account.isManual && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSyncBalance(account.id)}
                        disabled={syncingAccountId === account.id}
                      >
                        {syncingAccountId === account.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDisconnect(account.id)}
                      disabled={disconnectingAccountId === account.id}
                    >
                      {disconnectingAccountId === account.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Help Text */}
        <div className="mt-8 p-4 border rounded-lg bg-muted/50">
          <h4 className="font-medium mb-2 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            About Bank Connections
          </h4>
          <p className="text-sm text-muted-foreground">
            Your bank credentials are never stored on our servers. We use Plaid,
            a secure third-party service, to connect to your bank. All data is
            encrypted and your privacy is our priority.
          </p>
        </div>
      </div>
    </div>
  );
}
