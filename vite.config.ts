import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Strip Lovable devtools' `data-tsd-source` JSX attribute from R3F component files.
// React-Three-Fiber's applyProps rejects unknown DOM-style attributes on three.js
// objects ("Cannot set data-tsd-source"), breaking the 3D scene in dev.
const stripTsdSourceForR3F = {
  name: "strip-tsd-source-r3f",
  enforce: "post" as const,
  transform(code: string, id: string) {
    if (!/factory-twin-3d|\.r3f\./.test(id)) return null;
    if (!code.includes("data-tsd-source")) return null;
    const stripped = code
      // JSX-source form: <mesh data-tsd-source="…">
      .replace(/\s+data-tsd-source=(?:"[^"]*"|\{[^}]*\})/g, "")
      // Compiled-object form: "data-tsd-source": "…", (may be followed by , or })
      .replace(/["']data-tsd-source["']\s*:\s*(?:"[^"]*"|'[^']*'|`[^`]*`)\s*,?/g, "");
    return { code: stripped, map: null };
  },
};

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    plugins: [stripTsdSourceForR3F],
  },
});
