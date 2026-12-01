export class ApiClientError extends Error {
  code: string;
  retryable: boolean;
  status: number;
  requestId: string | null;

  constructor(
    code: string,
    message: string,
    status = 0,
    retryable = false,
    requestId: string | null = null,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.requestId = requestId;
  }
}

type CallOptions = {
  method?: "GET" | "POST";
  token?: string | null;
  body?: unknown;
  query?: Record<string, string>;
  signal?: AbortSignal;
};

type Envelope<T> = {
  success: boolean;
  data?: T;
  error?: { code: string; message: string; retryable: boolean };
  request_id?: string;
};

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new ApiClientError(
      "CONFIGURATION_MISSING",
      "The portal is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      0,
    );
  }
  return { url: url.replace(/\/$/, ""), anonKey };
}

export async function fetchFunction<T>(
  name: string,
  options: CallOptions = {},
): Promise<T> {
  const { url, anonKey } = config();
  const method = options.method ?? "POST";
  const headers: Record<string, string> = {
    apikey: anonKey,
    Authorization: `Bearer ${options.token ?? anonKey}`,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const search = options.query ? `?${new URLSearchParams(options.query).toString()}` : "";

  let response: Response;
  try {
    response = await fetch(`${url}/functions/v1/${name}${search}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(
      "SERVICE_UNAVAILABLE",
      "We could not reach the ClassCheck service. Check your connection and try again.",
      0,
      true,
    );
  }

  const text = await response.text();
  let payload: Envelope<T> | null = null;
  try {
    payload = text ? (JSON.parse(text) as Envelope<T>) : null;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success || payload.data === undefined) {
    const error = payload?.error;
    throw new ApiClientError(
      error?.code ?? (response.status === 401 ? "UNAUTHENTICATED" : "INTERNAL_ERROR"),
      error?.message ?? "The server could not complete the request. Please try again.",
      response.status,
      error?.retryable ?? response.status >= 500,
      payload?.request_id ?? null,
    );
  }

  return payload.data;
}

export async function fetchCsv(
  name: string,
  query: Record<string, string>,
  token: string,
): Promise<{ blob: Blob; filename: string }> {
  const { url, anonKey } = config();
  const search = new URLSearchParams(query).toString();
  let response: Response;
  try {
    response = await fetch(`${url}/functions/v1/${name}?${search}`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(
      "SERVICE_UNAVAILABLE",
      "The export could not be downloaded. Check your connection and try again.",
      0,
      true,
    );
  }

  if (!response.ok) {
    let code = "INTERNAL_ERROR";
    let message = "The export could not be created.";
    try {
      const payload = await response.json();
      code = payload?.error?.code ?? code;
      message = payload?.error?.message ?? message;
    } catch {
      // Non-JSON response; keep safe generic message.
    }
    throw new ApiClientError(code, message, response.status, response.status >= 500);
  }

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  return {
    blob: await response.blob(),
    filename: match?.[1] ?? "classcheck-register.csv",
  };
}
