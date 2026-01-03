"use client";

import Link from "next/link";
import { redirect } from "next/navigation";
import { Wallet, CheckCircle2, Calendar, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth-client";

export default function Home() {
  const { data: session, isPending } = useSession();

  // TODO: Add setup completion check once setup flow is implemented
  // For now, if logged in, redirect to dashboard
  if (!isPending && session) {
    redirect("/dashboard");
  }

  // Landing page for non-authenticated users
  return (
    <main className="flex-1">
      <div className="container mx-auto px-4 py-16 md:py-24">
        <div className="max-w-4xl mx-auto">
          {/* Hero Section */}
          <div className="text-center space-y-6 mb-16">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10">
                <Wallet className="h-8 w-8 text-primary" />
              </div>
            </div>
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
              How much can I{" "}
              <span className="bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                safely spend
              </span>{" "}
              today?
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto">
              Daily budgeting made simple. Track your spending with automatic
              bank sync and know exactly how much you can spend each day.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center mt-8">
              <Button asChild size="lg" className="text-lg px-8">
                <Link href="/register">Get Started</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="text-lg px-8"
              >
                <Link href="/login">Sign In</Link>
              </Button>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20">
            <div className="p-6 border rounded-lg space-y-3">
              <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                <Calendar className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-semibold">7-Day Allocation</h3>
              <p className="text-muted-foreground">
                Divide your balance across the week. See exactly how much you
                have for each day at a glance.
              </p>
            </div>

            <div className="p-6 border rounded-lg space-y-3">
              <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                <CheckCircle2 className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-semibold">Auto Reconciliation</h3>
              <p className="text-muted-foreground">
                Daily automatic reconciliation compares your actual spending
                with your budget. No manual tracking needed.
              </p>
            </div>

            <div className="p-6 border rounded-lg space-y-3">
              <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                <PiggyBank className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-semibold">Smart Savings</h3>
              <p className="text-muted-foreground">
                Leftover money rolls over to the next day or automatically
                moves to savings based on your preferences.
              </p>
            </div>
          </div>

          {/* How It Works */}
          <div className="mt-20 space-y-8">
            <h2 className="text-3xl font-bold text-center">How It Works</h2>
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold flex-shrink-0">
                  1
                </div>
                <div>
                  <h4 className="text-lg font-semibold mb-1">
                    Connect Your Bank
                  </h4>
                  <p className="text-muted-foreground">
                    Securely link your checking account or enter your balance
                    manually. Your data is encrypted and safe.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold flex-shrink-0">
                  2
                </div>
                <div>
                  <h4 className="text-lg font-semibold mb-1">
                    Set Your Weekly Budget
                  </h4>
                  <p className="text-muted-foreground">
                    Allocate your available balance across 7 days. Choose even
                    distribution or customize each day.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold flex-shrink-0">
                  3
                </div>
                <div>
                  <h4 className="text-lg font-semibold mb-1">
                    Track Daily Spending
                  </h4>
                  <p className="text-muted-foreground">
                    See your safe-to-spend amount updated in real-time. Get
                    visual indicators when approaching your daily limit.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold flex-shrink-0">
                  4
                </div>
                <div>
                  <h4 className="text-lg font-semibold mb-1">
                    Automatic Rollover
                  </h4>
                  <p className="text-muted-foreground">
                    Leftover money automatically rolls to tomorrow or savings
                    based on your preferences. No manual work required.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* CTA Section */}
          <div className="mt-20 text-center p-8 border rounded-lg bg-muted/50">
            <h3 className="text-2xl font-bold mb-4">
              Ready to take control of your daily spending?
            </h3>
            <p className="text-muted-foreground mb-6">
              Start tracking your budget in less than 2 minutes.
            </p>
            <Button asChild size="lg" className="text-lg px-8">
              <Link href="/register">Get Started Free</Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
