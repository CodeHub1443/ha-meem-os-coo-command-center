import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// Removes TanStack devtools' data-tsd-source attribute from react-three-fiber files.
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
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({ server: { entry: "server" } }),
    nitro({ preset: "vercel" }),
    viteReact(),
    tailwindcss(),
    stripTsdSourceForR3F,
  ],
  resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"] },
});
