export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

export class ApiError extends Error {
  code: string;
  status: number;
  retryable: boolean;

  constructor(code: string, message: string, status = 400, retryable = false) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function requestId(): string {
  return crypto.randomUUID();
}

function baseHeaders(id: string): Record<string, string> {
  return {
    ...corsHeaders,
    "Content-Type": "application/json; charset=utf-8",
    "X-Request-Id": id,
    "Cache-Control": "no-store",
  };
}

export function jsonResponse(body: unknown, status: number, id: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: baseHeaders(id),
  });
}

export function ok(data: unknown, id: string, status = 200): Response {
  return jsonResponse({ success: true, data, request_id: id }, status, id);
}

export function fail(error: ApiError, id: string): Response {
  return jsonResponse(
    {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        retryable: error.retryable,
      },
      request_id: id,
    },
    error.status,
    id,
  );
}

export function respondError(error: unknown, id: string): Response {
  if (error instanceof ApiError) {
    return fail(error, id);
  }

  const detail = error instanceof Error
    ? { name: error.name, code: (error as { code?: string }).code ?? null }
    : { name: typeof error, code: null };
  console.error(JSON.stringify({ level: "error", request_id: id, error: detail }));

  return fail(
    new ApiError(
      "INTERNAL_ERROR",
      "The server could not complete the request. Please try again.",
      500,
      true,
    ),
    id,
  );
}

export function preflight(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  return null;
}

export function methodNotAllowed(id: string, allowed: string): Response {
  const response = fail(
    new ApiError("INVALID_REQUEST", `Use ${allowed} for this endpoint.`, 405),
    id,
  );
  response.headers.set("Allow", allowed);
  return response;
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    throw new ApiError("INVALID_REQUEST", "The request body must be valid JSON.", 400);
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ApiError("INVALID_REQUEST", "The request body must be a JSON object.", 400);
  }
  return parsed as Record<string, unknown>;
}
