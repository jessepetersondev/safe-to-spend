import {
  Configuration,
  PlaidApi,
  PlaidEnvironments,
  Products,
  CountryCode,
  type AccountBase,
  type AccountsGetResponse,
} from "plaid";

/**
 * Plaid client configuration and helper functions
 * Handles all interactions with Plaid API for bank account syncing
 */

/**
 * Get Plaid environment from env variable
 */
function getPlaidEnvironment(): string {
  const env = process.env.PLAID_ENVIRONMENT || "sandbox";

  if (!["sandbox", "development", "production"].includes(env)) {
    throw new Error(
      `Invalid PLAID_ENVIRONMENT: ${env}. Must be sandbox, development, or production`
    );
  }

  return PlaidEnvironments[env as keyof typeof PlaidEnvironments]!;
}

/**
 * Get Plaid secret based on environment
 */
function getPlaidSecret(): string {
  const environment = process.env.PLAID_ENVIRONMENT || "sandbox";

  let secret: string | undefined;

  if (environment === "production") {
    secret = process.env.PLAID_SECRET_PRODUCTION;
  } else {
    // Use sandbox secret for both sandbox and development
    secret = process.env.PLAID_SECRET_SANDBOX;
  }

  if (!secret) {
    throw new Error(
      `PLAID_SECRET_${environment.toUpperCase()} is not set in environment variables`
    );
  }

  return secret;
}

/**
 * Initialize Plaid client
 * This should be called server-side only
 */
export function createPlaidClient(): PlaidApi {
  const clientId = process.env.PLAID_CLIENT_ID;

  if (!clientId) {
    throw new Error("PLAID_CLIENT_ID is not set in environment variables");
  }

  const configuration = new Configuration({
    basePath: getPlaidEnvironment(),
    baseOptions: {
      headers: {
        "PLAID-CLIENT-ID": clientId,
        "PLAID-SECRET": getPlaidSecret(),
      },
    },
  });

  return new PlaidApi(configuration);
}

/**
 * Create a Link token for initializing Plaid Link
 * @param userId - The user's ID from your database
 * @param redirectUri - Optional redirect URI for OAuth
 */
export async function createLinkToken(
  userId: string,
  redirectUri?: string
): Promise<string> {
  const client = createPlaidClient();

  const finalRedirectUri = redirectUri || process.env.PLAID_REDIRECT_URI;

  const request = {
    user: {
      client_user_id: userId,
    },
    client_name: "Safe-to-Spend",
    products: [Products.Auth, Products.Transactions] as Products[],
    country_codes: [CountryCode.Us],
    language: "en",
    ...(finalRedirectUri ? { redirect_uri: finalRedirectUri } : {}),
  };

  try {
    const response = await client.linkTokenCreate(request);
    return response.data.link_token;
  } catch (error: any) {
    console.error("Error creating link token:", error);
    console.error("Plaid error details:", error.response?.data);

    // Throw more specific error if available
    const plaidError = error.response?.data?.error_message || error.message;
    throw new Error(`Failed to create Plaid link token: ${plaidError}`);
  }
}

/**
 * Exchange public token for access token
 * This is called after user successfully links their account via Plaid Link
 * @param publicToken - Public token from Plaid Link
 */
export async function exchangePublicToken(publicToken: string): Promise<{
  accessToken: string;
  itemId: string;
}> {
  const client = createPlaidClient();

  try {
    const response = await client.itemPublicTokenExchange({
      public_token: publicToken,
    });

    return {
      accessToken: response.data.access_token,
      itemId: response.data.item_id,
    };
  } catch (error) {
    console.error("Error exchanging public token:", error);
    throw new Error("Failed to exchange public token");
  }
}

/**
 * Get accounts associated with an access token
 * @param accessToken - Plaid access token (decrypted)
 */
export async function getAccounts(
  accessToken: string
): Promise<AccountBase[]> {
  const client = createPlaidClient();

  try {
    const response: AccountsGetResponse = (
      await client.accountsGet({
        access_token: accessToken,
      })
    ).data;

    return response.accounts;
  } catch (error) {
    console.error("Error fetching accounts:", error);
    throw new Error("Failed to fetch accounts from Plaid");
  }
}

/**
 * Get balance for a specific account
 * @param accessToken - Plaid access token (decrypted)
 * @param accountId - Optional specific account ID
 */
export async function getBalance(
  accessToken: string,
  accountId?: string
): Promise<{
  current: number;
  available: number | null;
  isoCurrencyCode: string;
}> {
  const client = createPlaidClient();

  try {
    const request: any = {
      access_token: accessToken,
    };

    if (accountId) {
      request.options = {
        account_ids: [accountId],
      };
    }

    const response = await client.accountsBalanceGet(request);

    // Get the first account (or the specified account)
    const account = response.data.accounts[0];

    if (!account) {
      throw new Error("No account found");
    }

    return {
      current: account.balances.current || 0,
      available: account.balances.available,
      isoCurrencyCode: account.balances.iso_currency_code || "USD",
    };
  } catch (error) {
    console.error("Error fetching balance:", error);
    throw new Error("Failed to fetch account balance from Plaid");
  }
}

/**
 * Get item (institution connection) details
 * @param accessToken - Plaid access token (decrypted)
 */
export async function getItem(accessToken: string): Promise<{
  institutionId: string | null;
  status: string;
  error: any;
}> {
  const client = createPlaidClient();

  try {
    const response = await client.itemGet({
      access_token: accessToken,
    });

    const item = response.data.item;

    return {
      institutionId: item.institution_id || null,
      status: item.error ? "error" : "active",
      error: item.error || null,
    };
  } catch (error) {
    console.error("Error fetching item:", error);
    throw new Error("Failed to fetch item from Plaid");
  }
}

/**
 * Get institution details
 * @param institutionId - Plaid institution ID
 */
export async function getInstitution(institutionId: string): Promise<{
  name: string;
  url: string | null;
}> {
  const client = createPlaidClient();

  try {
    const response = await client.institutionsGetById({
      institution_id: institutionId,
      country_codes: [CountryCode.Us],
    });

    const institution = response.data.institution;

    return {
      name: institution.name,
      url: institution.url || null,
    };
  } catch (error) {
    console.error("Error fetching institution:", error);
    throw new Error("Failed to fetch institution from Plaid");
  }
}

/**
 * Remove/invalidate a Plaid item
 * This should be called when a user disconnects their bank account
 * @param accessToken - Plaid access token (decrypted)
 */
export async function removeItem(accessToken: string): Promise<void> {
  const client = createPlaidClient();

  try {
    await client.itemRemove({
      access_token: accessToken,
    });
  } catch (error) {
    console.error("Error removing item:", error);
    throw new Error("Failed to remove item from Plaid");
  }
}

/**
 * Sync transactions using the Transactions Sync API
 * This is the recommended way to fetch transactions in Plaid
 * @param accessToken - Plaid access token (decrypted)
 * @param cursor - Cursor for pagination (optional, for subsequent calls)
 */
export async function syncTransactions(
  accessToken: string,
  cursor?: string
): Promise<{
  added: any[];
  modified: any[];
  removed: any[];
  nextCursor: string;
  hasMore: boolean;
}> {
  const client = createPlaidClient();

  try {
    const request: any = {
      access_token: accessToken,
    };

    if (cursor) {
      request.cursor = cursor;
    }

    const response = await client.transactionsSync(request);

    return {
      added: response.data.added,
      modified: response.data.modified,
      removed: response.data.removed,
      nextCursor: response.data.next_cursor,
      hasMore: response.data.has_more,
    };
  } catch (error) {
    console.error("Error syncing transactions:", error);
    throw new Error("Failed to sync transactions from Plaid");
  }
}
