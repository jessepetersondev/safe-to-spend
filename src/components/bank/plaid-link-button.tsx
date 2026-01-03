"use client";

import { useState, useCallback } from "react";
import { Loader2 } from "lucide-react";
import {
  usePlaidLink,
  type PlaidLinkOnSuccess,
  type PlaidLinkOptions,
} from "react-plaid-link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface PlaidLinkButtonProps {
  onSuccess?: (accounts: any[]) => void;
  onError?: (error: any) => void;
  children?: React.ReactNode;
  variant?: "default" | "outline" | "secondary" | "ghost" | "link" | "destructive";
  size?: "default" | "sm" | "lg" | "icon";
}

export function PlaidLinkButton({
  onSuccess,
  onError,
  children = "Connect Bank Account",
  variant = "default",
  size = "default",
}: PlaidLinkButtonProps) {
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch link token from API
  const fetchLinkToken = async () => {
    console.log("[PlaidLinkButton] Fetching link token...");
    setIsLoading(true);
    try {
      const response = await fetch("/api/plaid/create-link-token", {
        method: "POST",
      });

      console.log("[PlaidLinkButton] Response status:", response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("[PlaidLinkButton] Error response:", errorData);
        const errorMessage = errorData.message || "Failed to create link token";
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log("[PlaidLinkButton] Link token received successfully");
      setLinkToken(data.link_token);
      setIsLoading(false);
    } catch (error) {
      console.error("[PlaidLinkButton] Error fetching link token:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to initialize bank connection";

      // Show more helpful error message
      if (errorMessage.includes("PLAID_CLIENT_ID")) {
        toast.error("Plaid credentials not configured. Please check your environment variables.");
      } else if (errorMessage.includes("PLAID_SECRET")) {
        toast.error("Plaid secret not configured. Please check your environment variables.");
      } else if (errorMessage.includes("DATABASE_ENCRYPTION_KEY")) {
        toast.error("Database encryption key not configured. Please restart your dev server.");
      } else {
        toast.error(errorMessage);
      }
      setIsLoading(false);
    }
  };

  // Handle successful link
  const handleOnSuccess: PlaidLinkOnSuccess = useCallback(
    async (public_token, metadata) => {
      setIsLoading(true);
      try {
        // Exchange public token for access token
        const response = await fetch("/api/plaid/exchange-public-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            public_token,
            metadata,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to connect bank account");
        }

        const data = await response.json();

        toast.success(
          `Successfully connected ${metadata.institution?.name || "bank account"}`
        );

        // Call onSuccess callback with created accounts
        if (onSuccess) {
          onSuccess(data.accounts);
        }
      } catch (error) {
        console.error("Error exchanging public token:", error);
        toast.error("Failed to connect bank account");
        if (onError) {
          onError(error);
        }
      } finally {
        setIsLoading(false);
        setLinkToken(null);
      }
    },
    [onSuccess, onError]
  );

  // Handle link errors
  const handleOnExit = useCallback(
    (err: any, metadata: any) => {
      if (err) {
        console.error("Plaid Link error:", err, metadata);
        toast.error("Bank connection was not completed");
        if (onError) {
          onError(err);
        }
      }
      setIsLoading(false);
      setLinkToken(null);
    },
    [onError]
  );

  // Configure Plaid Link
  const config: PlaidLinkOptions = {
    token: linkToken,
    onSuccess: handleOnSuccess,
    onExit: handleOnExit,
  };

  const { open, ready } = usePlaidLink(config);

  // Handle button click
  const handleClick = () => {
    if (linkToken && ready) {
      // If link token is already available, open Plaid Link
      open();
    } else {
      // Otherwise, fetch link token first
      fetchLinkToken();
    }
  };

  // Open Plaid Link when link token becomes available
  if (linkToken && ready && !isLoading) {
    open();
    setIsLoading(true);
  }

  return (
    <Button
      onClick={handleClick}
      disabled={isLoading}
      variant={variant}
      size={size}
    >
      {isLoading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Connecting...
        </>
      ) : (
        children
      )}
    </Button>
  );
}
