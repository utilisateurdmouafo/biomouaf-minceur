import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { prepareProductPhoto } from "@/lib/photo";

async function sample(w: number, h: number, sharpEdges = true) {
  // damier : beaucoup de bords nets ; flou : dégradé uni
  const svg = sharpEdges
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#000"/><rect x="20" y="20" width="20" height="20" fill="#000"/></pattern></defs><rect width="100%" height="100%" fill="#fff"/><rect width="100%" height="100%" fill="url(#p)"/></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g"><stop offset="0" stop-color="#ddd"/><stop offset="1" stop-color="#ccc"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  return sharp(Buffer.from(svg)).jpeg().toBuffer();
}

describe("prepareProductPhoto", () => {
  it("rend un carré 1200 × 1200 en WebP, même depuis une photo en largeur", async () => {
    const out = await prepareProductPhoto(await sample(1600, 1000));
    const meta = await sharp(out.webp).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 1200, 1200]);
    expect(out.problems).toEqual([]);
  });

  it("signale une photo sous 800 px", async () => {
    const out = await prepareProductPhoto(await sample(600, 600));
    expect(out.problems).toContain("trop_petite");
  });

  it("signale une photo floue", async () => {
    const out = await prepareProductPhoto(await sample(1200, 1200, false));
    expect(out.problems).toContain("floue");
  });
});
