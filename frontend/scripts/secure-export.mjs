// Restrict inline JavaScript to the exact hydration scripts that Next exported.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function secure(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await secure(path);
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
            '">',
        ),
      );
    }
  }
}
await secure("out");
