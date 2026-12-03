const verifyUrl = "https://www.google.com/recaptcha/api/siteverify";

/** The action name the form sends; Google echoes it back so a token from another page can't be reused here. */
export const recaptchaAction = "consultation";

/** Google scores each visit from 0.0 (very likely a bot) to 1.0 (very likely a person). Google suggests 0.5 to start. */
const minimumScore = 0.5;

/**
 * Asks Google whether the browser that sent the form looks like a person.
 * reCAPTCHA v3 runs invisibly, so visitors never click anything. Tokens are
 * single-use and expire after two minutes. Returns true only when Google
 * confirms the token, the action matches, and the score is high enough.
 */
export async function verifyRecaptchaToken(
  secret: string,
  token: unknown,
  remoteIp?: string | null,
): Promise<boolean> {
  if (typeof token !== "string" || token.length === 0 || token.length > 4096) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set("remoteip", remoteIp);
    const response = await fetch(verifyUrl, { method: "POST", body });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: unknown; score?: unknown; action?: unknown };
    if (result.success !== true || result.action !== recaptchaAction) return false;
    return typeof result.score === "number" && result.score >= minimumScore;
  } catch (error) {
    console.error("reCAPTCHA verification request failed", error);
    return false;
  }
}
