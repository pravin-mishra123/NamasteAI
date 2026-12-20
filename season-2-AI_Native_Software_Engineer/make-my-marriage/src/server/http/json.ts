import "server-only";
import { NextResponse } from "next/server";

export function responses() {
  const requestId = crypto.randomUUID();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Request-Id": requestId,
  };
  return {
    noContent: () => new NextResponse(null, { status: 204, headers }),
    list: (
      data: unknown[],
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      },
    ) => NextResponse.json({ success: true, data, pagination }, { headers }),
    ok: (data: unknown, status = 200) =>
      NextResponse.json({ success: true, data }, { status, headers }),
    fail: (
      status: number,
      code: string,
      message: string,
      details?: { field: string; message: string }[],
    ) =>
      NextResponse.json(
        { success: false, error: { code, message, requestId, details } },
        { status, headers },
      ),
    unavailable: () =>
      NextResponse.json(
        {
          success: false,
          error: {
            code: "PROVIDER_UNAVAILABLE",
            message:
              "The account service is temporarily unavailable. Please try again later.",
            requestId,
          },
        },
        { status: 503, headers },
      ),
  };
}

export async function readJson(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 } as const;
  let size = 0,
    body = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 256 * 1024) {
        await reader.cancel();
        return { status: 413 } as const;
      }
      body += decoder.decode(value, { stream: true });
    }
    return {
      status: 200,
      value: JSON.parse(body + decoder.decode()) as unknown,
    } as const;
  } catch {
    return { status: 400 } as const;
  }
}
