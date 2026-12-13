// Restrict inline JavaScript to the exact hydration scripts that Next exported.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function findNunitoPreload(outDir) {
  const mediaDir = join(outDir, "_next", "static", "media");
  if (!existsSync(mediaDir)) return "";
  const files = await readdir(mediaDir);
  const woff2 = files.find((f) => f.startsWith("nunito-latin-wght-normal") && f.endsWith(".woff2"));
  return woff2
    ? `<link rel="preload" as="font" type="font/woff2" href="/_next/static/media/${woff2}" crossorigin="anonymous">`
    : "";
}

async function secure(directory, fontPreload) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await secure(path, fontPreload);
    else if (entry.name.endsWith(".html")) {
      const html = await readFile(path, "utf8");
      const hashes = new Set();
      for (const match of html.matchAll(
        /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
      )) {
        if (!match[2] || /\bsrc\s*=/i.test(match[1])) continue;
        hashes.add(
          "'sha256-" +
            createHash("sha256").update(match[2]).digest("base64") +
            "'",
        );
      }
      const policy =
        "script-src 'self' https://apis.google.com https://www.gstatic.com " +
        Array.from(hashes).join(" ") +
        "; object-src 'none'; base-uri 'none'";
      await writeFile(
        path,
        html.replace(
          "<head>",
          '<head><meta http-equiv="Content-Security-Policy" content="' +
            policy +
            '">' +
            fontPreload,
        ),
      );
    }
  }
}
const preloadTag = await findNunitoPreload("out");
await secure("out", preloadTag);
