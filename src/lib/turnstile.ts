const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_TIMEOUT_MS = 8000;

export interface TurnstileVerificationResult {
  success: boolean;
  error?: string;
}

interface CloudflareSiteverifyResponse {
  success?: boolean;
  "error-codes"?: string[];
  action?: string;
  hostname?: string;
}

/**
 * Determines whether server-side Turnstile verification should be enforced.
 * - Explicitly disabled via `TURNSTILE_ENABLED="false"`.
 * - Always enabled when `TURNSTILE_SECRET_KEY` is configured.
 * - In production, fails closed even if `TURNSTILE_SECRET_KEY` is missing.
 * - In local development with no secret key configured, automatically bypasses.
 */
export function isTurnstileEnabled(): boolean {
  if (process.env.TURNSTILE_ENABLED === "false") {
    return false;
  }

  const hasSecret = Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
  if (hasSecret) {
    return true;
  }

  return (
    process.env.TURNSTILE_ENABLED === "true" ||
    process.env.NODE_ENV === "production"
  );
}

/**
 * Extracts a best-effort client IP from standard proxy / Cloudflare headers.
 */
export function getClientIp(headers: Headers | null | undefined): string | null {
  if (!headers) return null;

  const cfConnectingIp = headers.get("cf-connecting-ip")?.trim();
  if (cfConnectingIp) return cfConnectingIp;

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return null;
}

function mapTurnstileError(codes?: string[]): string {
  if (!codes || codes.length === 0) {
    return "Verification failed. Please try again.";
  }

  if (codes.includes("timeout-or-duplicate")) {
    return "Verification expired. Please complete the check again.";
  }

  if (
    codes.includes("missing-input-response") ||
    codes.includes("invalid-input-response")
  ) {
    return "Please complete the verification check.";
  }

  if (
    codes.includes("missing-input-secret") ||
    codes.includes("invalid-input-secret")
  ) {
    return "Verification service is misconfigured.";
  }

  return "Verification failed. Please try again.";
}

/**
 * Verifies a Cloudflare Turnstile token strictly on the server.
 */
export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string | null
): Promise<TurnstileVerificationResult> {
  if (!isTurnstileEnabled()) {
    return { success: true };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    console.error(
      "Turnstile verification failed: TURNSTILE_SECRET_KEY is not configured."
    );
    return {
      success: false,
      error: "Verification service is not configured. Please contact support.",
    };
  }

  const cleanedToken = typeof token === "string" ? token.trim() : "";
  if (!cleanedToken) {
    return {
      success: false,
      error: "Please complete the verification check.",
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", cleanedToken);
    if (remoteIp?.trim()) {
      formData.set("remoteip", remoteIp.trim());
    }

    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(
        `Turnstile siteverify HTTP error: ${response.status} ${response.statusText}`
      );
      return {
        success: false,
        error: "Verification service is temporarily unavailable. Please try again.",
      };
    }

    const data = (await response.json()) as CloudflareSiteverifyResponse;
    if (!data.success) {
      return {
        success: false,
        error: mapTurnstileError(data["error-codes"]),
      };
    }

    return { success: true };
  } catch (error) {
    console.error("Turnstile verification request failed:", error);
    return {
      success: false,
      error: "Unable to verify request right now. Please try again.",
    };
  }
}
