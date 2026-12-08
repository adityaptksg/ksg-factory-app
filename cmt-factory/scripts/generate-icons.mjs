/**
 * Generates the app icons (KSG mark) used by the PWA manifest, iOS home screen and browser tab.
 * Re-run after changing the design:  node scripts/generate-icons.mjs
 *
 * Output (committed to git, so this never runs during a build):
 *   public/icons/icon-192.png, icon-512.png          rounded tile ("any" purpose)
 *   public/icons/maskable-192.png, maskable-512.png  full-bleed, content inside the safe zone
 *   app/apple-icon.png                               180x180, full-bleed (iOS rounds it itself)
 *   app/favicon.ico                                  16/32/48 px
 *
 * Letters are drawn as strokes, not text, so no font is needed to render them.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const NAVY = "#172f58"; // --sidebar
const THREAD = "#f2b705"; // --thread

/** "KSG" in blocky, industrial strokes, plus a dashed stitch line. Drawn on a 512 grid. */
const MARK = `
  <g fill="none" stroke="${THREAD}" stroke-width="28" stroke-linecap="square" stroke-linejoin="miter">
    <path d="M86 179 V301" />
    <path d="M152 179 L100 240 L152 301" />
    <path d="M294 179 H218 V240 H294 V301 H218" />
    <path d="M426 179 H350 V301 H426 V246 H392" />
  </g>
  <path d="M112 356 H400" fill="none" stroke="${THREAD}" stroke-width="10" stroke-linecap="round" stroke-dasharray="22 16" opacity="0.85" />
`;

/** rounded: tile with rounded corners on transparency. scale: shrink the mark (maskable safe zone). */
function svg({ rounded, scale = 1 }) {
  const t = (512 * (1 - scale)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${rounded ? `<rect width="512" height="512" rx="112" fill="${NAVY}" />` : `<rect width="512" height="512" fill="${NAVY}" />`}
  <g transform="translate(${t} ${t}) scale(${scale})">${MARK}</g>
</svg>`;
}

const root = path.resolve(import.meta.dirname, "..");
const out = (...p) => path.join(root, ...p);
fs.mkdirSync(out("public", "icons"), { recursive: true });

const png = (source, size) => sharp(Buffer.from(source)).resize(size, size).png().toBuffer();

const rounded = svg({ rounded: true });
const fullBleed = svg({ rounded: false, scale: 0.92 });
const maskable = svg({ rounded: false, scale: 0.78 });

fs.writeFileSync(out("public", "icons", "icon-192.png"), await png(rounded, 192));
fs.writeFileSync(out("public", "icons", "icon-512.png"), await png(rounded, 512));
fs.writeFileSync(out("public", "icons", "maskable-192.png"), await png(maskable, 192));
fs.writeFileSync(out("public", "icons", "maskable-512.png"), await png(maskable, 512));
fs.writeFileSync(out("app", "apple-icon.png"), await png(fullBleed, 180));

// favicon.ico: an ICO container holding PNG images (supported by every current browser).
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(rounded, s)));
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);
let offset = 6 + 16 * images.length;
const entries = images.map((img, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(sizes[i], 0); // width
  e.writeUInt8(sizes[i], 1); // height
  e.writeUInt8(0, 2); // palette
  e.writeUInt8(0, 3); // reserved
  e.writeUInt16LE(1, 4); // color planes
  e.writeUInt16LE(32, 6); // bits per pixel
  e.writeUInt32LE(img.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += img.length;
  return e;
});
fs.writeFileSync(out("app", "favicon.ico"), Buffer.concat([header, ...entries, ...images]));

console.log("Icons written to public/icons/, app/apple-icon.png and app/favicon.ico");
