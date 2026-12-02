import { describe, expect, it } from "vitest";

import { PictureDocument } from "@/Views/Models/Voice/PictureDocument";

describe("PictureDocument", () => {
  it("frames an http(s) picture, ready to find another by words when it fails", () => {
    const document = PictureDocument.of({ url: 'https://example.com/a b.png?x=1&y="2"', query: "Eiffel </script> Tower", fit: "cover", alt: "Flag" });

    expect(document).toContain('src="https://example.com/a%20b.png?x=1&amp;y=%222%22"');
    expect(document).toContain("object-fit:cover");
    expect(document).toContain("commons.wikimedia.org/w/api.php");
    expect(document).toContain("Eiffel \\u003c/script> Tower");
    expect(document?.match(/<\/script>/gu)).toHaveLength(1);
  });

  it("finds a picture by words alone", () => {
    const document = PictureDocument.of({ url: null, query: "Mona Lisa", fit: "contain", alt: "" });

    expect(document).toContain('<img alt="">');
    expect(document).toContain('"Mona Lisa"');
  });

  it("has nothing to show without an http(s) link or words", () => {
    for (const url of ["javascript:alert(1)", "data:image/png;base64,AAAA", "file:///c:/x.png", "not a link"]) {
      expect(PictureDocument.of({ url, query: null, fit: "contain", alt: "" })).toBeNull();
    }

    expect(PictureDocument.of({ url: null, query: "  ", fit: "contain", alt: "" })).toBeNull();
  });
});
