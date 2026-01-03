import crypto from "crypto";

/**
 * Encryption utilities for sensitive data (Plaid access tokens, etc.)
 * Uses AES-256-GCM for authenticated encryption
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16; // 128 bits for GCM
const AUTH_TAG_LENGTH = 16; // 128 bits authentication tag
const SALT_LENGTH = 32; // 256 bits salt

/**
 * Get the encryption key from environment variable
 * In production, this should be a 32-byte hex string stored securely
 */
function getEncryptionKey(): Buffer {
  const key = process.env.DATABASE_ENCRYPTION_KEY;

  if (!key) {
    throw new Error(
      "DATABASE_ENCRYPTION_KEY is not set. Generate one using: openssl rand -hex 32"
    );
  }

  // Convert hex string to Buffer
  const keyBuffer = Buffer.from(key, "hex");

  if (keyBuffer.length !== 32) {
    throw new Error(
      "DATABASE_ENCRYPTION_KEY must be a 32-byte (64 character) hex string"
    );
  }

  return keyBuffer;
}

/**
 * Encrypt plaintext using AES-256-GCM
 * Returns base64-encoded string with format: iv:authTag:salt:ciphertext
 */
export function encrypt(plaintext: string): string {
  try {
    const key = getEncryptionKey();

    // Generate random IV (initialization vector)
    const iv = crypto.randomBytes(IV_LENGTH);

    // Generate random salt (for additional security)
    const salt = crypto.randomBytes(SALT_LENGTH);

    // Create cipher
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    // Encrypt the plaintext
    let ciphertext = cipher.update(plaintext, "utf8", "base64");
    ciphertext += cipher.final("base64");

    // Get authentication tag
    const authTag = cipher.getAuthTag();

    // Combine all components into a single string
    // Format: iv:authTag:salt:ciphertext (all base64 encoded)
    const combined = [
      iv.toString("base64"),
      authTag.toString("base64"),
      salt.toString("base64"),
      ciphertext,
    ].join(":");

    return combined;
  } catch (error) {
    console.error("Encryption error:", error);
    throw new Error("Failed to encrypt data");
  }
}

/**
 * Decrypt ciphertext using AES-256-GCM
 * Expects base64-encoded string with format: iv:authTag:salt:ciphertext
 */
export function decrypt(encryptedData: string): string {
  try {
    const key = getEncryptionKey();

    // Split the encrypted data into components
    const parts = encryptedData.split(":");

    if (parts.length !== 4) {
      throw new Error("Invalid encrypted data format");
    }

    const [ivB64, authTagB64, , ciphertext] = parts;

    // Convert from base64
    const iv = Buffer.from(ivB64!, "base64");
    const authTag = Buffer.from(authTagB64!, "base64");

    // Validate lengths
    if (iv.length !== IV_LENGTH) {
      throw new Error("Invalid IV length");
    }

    if (authTag.length !== AUTH_TAG_LENGTH) {
      throw new Error("Invalid auth tag length");
    }

    // Create decipher
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);

    // Set authentication tag
    decipher.setAuthTag(authTag);

    // Decrypt the ciphertext
    let plaintext = decipher.update(ciphertext!, "base64", "utf8");
    plaintext += decipher.final("utf8");

    return plaintext;
  } catch (error) {
    console.error("Decryption error:", error);
    throw new Error("Failed to decrypt data");
  }
}

/**
 * Generate a random encryption key (for initial setup)
 * Returns a 32-byte hex string suitable for DATABASE_ENCRYPTION_KEY
 */
export function generateEncryptionKey(): string {
  return crypto.randomBytes(32).toString("hex");
}
