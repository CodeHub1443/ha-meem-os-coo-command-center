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
    return { code: code.replace(/\s+data-tsd-source="[^"]*"/g, ""), map: null };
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
