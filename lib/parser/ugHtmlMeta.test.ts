import { describe, expect, it } from "vitest";
import { extractUgHtmlMeta } from "@/lib/parser/ugHtmlMeta";

describe("ugHtmlMeta", () => {
  it("extracts title artist and capo from ld+json", () => {
    const html = `<!doctype html>
<html><head>
<script type="application/ld+json">
{
  "@context":"http://schema.org",
  "@type":["MusicRecording","Article"],
  "byArtist":{"name":"Oasis"},
  "name":"Sitting Here In Silence On My Own"
}
</script>
<script type="application/ld+json">
{
  "@context":"http://schema.org",
  "@type":"MusicComposition",
  "text":"Difficulty: Beginner Tuning: E A D G B E Capo: no capo"
}
</script>
</head><body></body></html>`;

    expect(extractUgHtmlMeta(html)).toEqual({
      title: "Sitting Here In Silence On My Own",
      artist: "Oasis",
      key: undefined,
      capo: 0,
    });
  });

  it("falls back to og:title when ld+json is absent", () => {
    const html = `<!doctype html>
<html><head>
<meta property="og:title" content="Oasis - Sitting Here In Silence On My Own (Chords)">
</head><body></body></html>`;

    expect(extractUgHtmlMeta(html)).toEqual({
      title: "Sitting Here In Silence On My Own",
      artist: "Oasis",
      key: undefined,
      capo: undefined,
    });
  });

  it("falls back to title tag and strips site noise", () => {
    const html = `<!doctype html>
<html><head>
<title>SITTING HERE IN SILENCE ON MY OWN CHORDS by Oasis @ Ultimate-Guitar.Com</title>
</head><body></body></html>`;

    expect(extractUgHtmlMeta(html)).toEqual({
      title: "SITTING HERE IN SILENCE ON MY OWN",
      artist: "Oasis",
      key: undefined,
      capo: undefined,
    });
  });
});
