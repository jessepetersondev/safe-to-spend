"use client";

import { useState, useEffect } from "react";
import { redirect, useRouter } from "next/navigation";
import {
  Wallet,
  Settings,
  CheckCircle2,
  Calendar,
  Loader2,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { toast } from "sonner";
import { PlaidLinkButton } from "@/components/bank/plaid-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSession } from "@/lib/auth-client";

interface BankAccount {
  id: string;
  accountName: string;
  accountMask: string | null;
  accountType: string | null;
  institutionName: string | null;
  isPrimary: boolean;
}

export default function SetupPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [currentStep, setCurrentStep] = useState(1);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [selectedPrimaryAccount, setSelectedPrimaryAccount] = useState<string>("");
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Weekly budget settings
  const [weeklyBudget, setWeeklyBudget] = useState<string>("");
  const [weekStartDay, setWeekStartDay] = useState<string>("monday");

  // Preferences
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [syncFrequencyHours, setSyncFrequencyHours] = useState<string>("6");

  // Redirect to login if not authenticated
  if (!isPending && !session) {
    redirect("/login");
  }

  // Fetch accounts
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

      // Auto-select primary if it exists
      const primary = (data.accounts || []).find((acc: BankAccount) => acc.isPrimary);
      if (primary) {
        setSelectedPrimaryAccount(primary.id);
      }
    } catch (error) {
      console.error("Error fetching accounts:", error);
    } finally {
      setIsLoadingAccounts(false);
    }
  };

  const handlePlaidSuccess = () => {
    fetchAccounts();
    toast.success("Bank account connected! Proceed to the next step.");
  };

  const handleSetPrimary = async (accountId: string) => {
    try {
      const response = await fetch("/api/accounts/set-primary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ account_id: accountId }),
      });

      if (!response.ok) {
        throw new Error("Failed to set primary account");
      }

      setSelectedPrimaryAccount(accountId);
      await fetchAccounts();
    } catch (error) {
      console.error("Error setting primary account:", error);
      toast.error("Failed to set primary account");
    }
  };

  const handleFinishSetup = async () => {
    setIsSaving(true);
    try {
      // Save weekly budget
      if (weeklyBudget) {
        const response = await fetch("/api/budget/initialize", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            weekly_amount: parseFloat(weeklyBudget),
            week_start_day: weekStartDay,
            account_id: selectedPrimaryAccount,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to initialize budget");
        }
      }

      // Save preferences
      const prefsResponse = await fetch("/api/preferences/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          week_start_day: weekStartDay,
          auto_sync_enabled: autoSyncEnabled,
          sync_frequency_hours: parseInt(syncFrequencyHours),
        }),
      });

      if (!prefsResponse.ok) {
        throw new Error("Failed to save preferences");
      }

      toast.success("Setup complete! Redirecting to dashboard...");
      setTimeout(() => {
        router.push("/dashboard");
      }, 1000);
    } catch (error) {
      console.error("Error finishing setup:", error);
      toast.error("Failed to complete setup");
    } finally {
      setIsSaving(false);
    }
  };

  const canProceedFromStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return accounts.length > 0;
      case 2:
        return !!selectedPrimaryAccount;
      case 3:
        return !!weeklyBudget && parseFloat(weeklyBudget) > 0;
      default:
        return true;
    }
  };

  const steps = [
    { number: 1, title: "Connect Bank Account", icon: Wallet },
    { number: 2, title: "Select Primary Account", icon: CheckCircle2 },
    { number: 3, title: "Set Weekly Budget", icon: Calendar },
    { number: 4, title: "Configure Preferences", icon: Settings },
  ];

  if (isPending || isLoadingAccounts) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold mb-2">Welcome to Safe-to-Spend</h1>
          <p className="text-muted-foreground">
            Let's set up your account in 4 simple steps
          </p>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex justify-between items-center">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStep === step.number;
              const isCompleted = currentStep > step.number;

              return (
                <div key={step.number} className="flex items-center flex-1">
                  <div className="flex flex-col items-center flex-1">
                    <div
                      className={`
                        flex items-center justify-center w-12 h-12 rounded-full mb-2
                        ${
                          isCompleted
                            ? "bg-primary text-primary-foreground"
                            : isActive
                              ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                              : "bg-muted text-muted-foreground"
                        }
                      `}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-6 w-6" />
                      ) : (
                        <Icon className="h-6 w-6" />
                      )}
                    </div>
                    <p className="text-sm font-medium text-center hidden sm:block">
                      {step.title}
                    </p>
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={`h-1 flex-1 mx-2 ${
                        isCompleted ? "bg-primary" : "bg-muted"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Content */}
        <Card className="p-8">
          {/* Step 1: Connect Bank Account */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold mb-2">Connect Your Bank Account</h2>
                <p className="text-muted-foreground">
                  Connect your bank account securely through Plaid to start tracking your
                  spending.
                </p>
              </div>

              <div className="space-y-4">
                <PlaidLinkButton onSuccess={handlePlaidSuccess} size="lg">
                  <Wallet className="mr-2 h-4 w-4" />
                  Connect Bank Account
                </PlaidLinkButton>

                {accounts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Connected Accounts:</p>
                    {accounts.map((account) => (
                      <div
                        key={account.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div>
                          <p className="font-medium">{account.institutionName}</p>
                          <p className="text-sm text-muted-foreground">
                            {account.accountName}
                            {account.accountMask && ` •••• ${account.accountMask}`}
                          </p>
                        </div>
                        {account.isPrimary && <Badge>Primary</Badge>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Select Primary Account */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold mb-2">Select Primary Account</h2>
                <p className="text-muted-foreground">
                  Choose which account you want to use for tracking your daily spending
                  budget.
                </p>
              </div>

              <div className="space-y-3">
                {accounts.map((account) => (
                  <div
                    key={account.id}
                    className={`
                      p-4 border rounded-lg cursor-pointer transition-colors
                      ${
                        selectedPrimaryAccount === account.id
                          ? "border-primary bg-primary/5"
                          : "hover:border-muted-foreground"
                      }
                    `}
                    onClick={() => handleSetPrimary(account.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{account.institutionName}</p>
                        <p className="text-sm text-muted-foreground">
                          {account.accountName}
                          {account.accountMask && ` •••• ${account.accountMask}`}
                        </p>
                      </div>
                      {selectedPrimaryAccount === account.id && (
                        <CheckCircle2 className="h-5 w-5 text-primary" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Set Weekly Budget */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold mb-2">Set Your Weekly Budget</h2>
                <p className="text-muted-foreground">
                  How much do you want to spend each week? This will be divided into daily
                  allocations.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="weeklyBudget">Weekly Budget Amount</Label>
                  <Input
                    id="weeklyBudget"
                    type="number"
                    placeholder="500.00"
                    value={weeklyBudget}
                    onChange={(e) => setWeeklyBudget(e.target.value)}
                    className="text-lg"
                    min="0"
                    step="0.01"
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    This will be divided into 7 daily allocations
                  </p>
                </div>

                <div>
                  <Label htmlFor="weekStartDay">Week Starts On</Label>
                  <Select value={weekStartDay} onValueChange={setWeekStartDay}>
                    <SelectTrigger id="weekStartDay">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monday">Monday</SelectItem>
                      <SelectItem value="sunday">Sunday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Configure Preferences */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold mb-2">Configure Preferences</h2>
                <p className="text-muted-foreground">
                  Customize how often your account syncs and other settings.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <p className="font-medium">Automatic Sync</p>
                    <p className="text-sm text-muted-foreground">
                      Automatically sync your balance and transactions
                    </p>
                  </div>
                  <Button
                    variant={autoSyncEnabled ? "default" : "outline"}
                    onClick={() => setAutoSyncEnabled(!autoSyncEnabled)}
                  >
                    {autoSyncEnabled ? "Enabled" : "Disabled"}
                  </Button>
                </div>

                {autoSyncEnabled && (
                  <div>
                    <Label htmlFor="syncFrequency">Sync Frequency (hours)</Label>
                    <Select
                      value={syncFrequencyHours}
                      onValueChange={setSyncFrequencyHours}
                    >
                      <SelectTrigger id="syncFrequency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">Every hour</SelectItem>
                        <SelectItem value="3">Every 3 hours</SelectItem>
                        <SelectItem value="6">Every 6 hours (recommended)</SelectItem>
                        <SelectItem value="12">Every 12 hours</SelectItem>
                        <SelectItem value="24">Once per day</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8 pt-6 border-t">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(currentStep - 1)}
              disabled={currentStep === 1}
            >
              <ChevronLeft className="h-4 w-4 mr-2" />
              Back
            </Button>

            {currentStep < 4 ? (
              <Button
                onClick={() => setCurrentStep(currentStep + 1)}
                disabled={!canProceedFromStep(currentStep)}
              >
                Next
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            ) : (
              <Button onClick={handleFinishSetup} disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Complete Setup"
                )}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
