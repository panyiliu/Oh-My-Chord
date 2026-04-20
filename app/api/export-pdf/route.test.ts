import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/export-pdf/route";

function validPayload(overrides?: Record<string, unknown>) {
  return {
    song: {
      id: "song-1",
      title: "Test Song",
      artist: "Artist",
    },
    rawText: "[Verse]\nC\nhello",
    style: {},
    paper: { kind: "A4" },
    marginsMm: { top: 12, right: 12, bottom: 12, left: 12 },
    twoColumn: false,
    includeMeta: true,
    printUrl: "/print/song-1?snapshot=%7B%22title%22%3A%22Test%20Song%22%2C%22rawText%22%3A%22x%22%7D",
    ...overrides,
  };
}

describe("POST /api/export-pdf", () => {
  it("rejects non-/print URLs even when absolute", async () => {
    const req = new Request("https://example.com/api/export-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        validPayload({
          printUrl: "https://example.com/not-print/song-1",
        }),
      ),
    });

    const res = await POST(req);
    const body = (await res.json()) as { code: string; message: string };

    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(body.code).toBe("BAD_REQUEST");
  });

  it("rejects cross-origin print URLs", async () => {
    const req = new Request("https://example.com/api/export-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        validPayload({
          printUrl: "https://evil.example/print/song-1",
        }),
      ),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("rejects oversized rawText before render/export starts", async () => {
    const req = new Request("https://example.com/api/export-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        validPayload({
          rawText: "x".repeat(300_001),
        }),
      ),
    });

    const res = await POST(req);
    const body = (await res.json()) as { code: string; message: string };

    expect(res.status).toBe(400);
    expect(body.code).toBe("BAD_REQUEST");
    expect(body.message).toContain("rawText");
  });
});
