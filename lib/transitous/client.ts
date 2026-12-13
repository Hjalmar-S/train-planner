// Low-level client for the Transitous API. Server-side only.
import packageJson from "@/package.json";

const DEFAULT_BASE_URL = "https://api.transitous.org";
const TIMEOUT_MS = 10_000;

/** Thrown when Transitous cannot be reached or answers with an error. */
export class TransitousError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "TransitousError";
  }
}

function userAgent(): string {
  const contact = process.env.TRANSITOUS_CONTACT;
  if (!contact) {
    throw new TransitousError("TRANSITOUS_CONTACT is not set");
  }
  return `tagreseplanerare/${packageJson.version} (${contact})`;
}

/**
 * GET /api/<path> on Transitous and return the parsed JSON.
 * One attempt only: no automatic retries (Transitous is a free, best-effort service).
 *
 * @param path for example "v1/geocode"
 */
export async function transitousGet<T>(
  path: string,
  params: Record<string, string>,
): Promise<T> {
  const base = (process.env.TRANSITOUS_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const url = `${base}/api/${path}?${new URLSearchParams(params)}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": userAgent(), Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new TransitousError(`Request to ${url} failed: ${String(error)}`);
  }

  if (!response.ok) {
    throw new TransitousError(`Transitous answered ${response.status} for ${url}`, response.status);
  }
  return (await response.json()) as T;
}
