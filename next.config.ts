import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { execSync } from "child_process";
import { readFileSync } from "fs";
import { join } from "path";

// Prefer an explicit build arg (passed in by CI / Docker, where .git is
// excluded from the build context) and fall back to `git rev-parse` for
// local builds.
let gitCommitHash = process.env.GIT_COMMIT?.trim() || "";
if (!gitCommitHash) {
  try {
    gitCommitHash = execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    gitCommitHash = "unknown";
  }
}
// Normalise full 40-char SHAs (e.g. ${{ github.sha }}) to the short form.
if (/^[0-9a-f]{40}$/i.test(gitCommitHash)) {
  gitCommitHash = gitCommitHash.slice(0, 7);
}

let appVersion = "0.0.0";
try {
  appVersion = readFileSync(join(import.meta.dirname, "VERSION"), "utf-8").trim();
} catch {
  // VERSION file not found
}

// Subpath deployment, e.g. NEXT_PUBLIC_BASE_PATH=/webmail. Read at build time
// because Next.js bakes basePath into emitted asset URLs and route metadata.
// Trailing slash is stripped; an empty/missing value disables the feature.
const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() ?? "";
const basePath = rawBasePath.replace(/\/+$/, "");
if (basePath && !basePath.startsWith("/")) {
  throw new Error(
    `NEXT_PUBLIC_BASE_PATH must start with "/" (got: ${JSON.stringify(rawBasePath)})`
  );
}

const nextConfig: NextConfig = {
  output: "standalone",
  // **Le typecheck ne se refait pas quand la bascule l'a fait** (0.10.10) :
  // `scripts/bascule.sh` le passe juste avant et le dit par
  // `TYPES_VERIFIES=1`. Sans lui — une construction à la main —, `next
  // build` vérifie les types comme avant.
  typescript: { ignoreBuildErrors: process.env.TYPES_VERIFIES === "1" },
  allowedDevOrigins: ["192.168.1.51"],
  // `next dev` réécrivait AGENTS.md et CLAUDE.md dès qu'il voyait un agent :
  // ces fichiers sont ceux du dépôt, pas les siens (amont a4bc303f).
  agentRules: false,
  basePath: basePath || undefined,
  // esbuild ships native binaries + a README the bundler can't parse; load
  // it from node_modules at runtime instead of trying to bundle it. Used by
  // PLUGIN_DEV_DIR's on-the-fly bundler.
  serverExternalPackages: ["esbuild"],
  // pdfjs-dist counts the pages of a PDF on the server — a deposited colle
  // sheet (0.22), the cells to impose (0.22.10) — loaded at runtime
  // (webpackIgnore) from node_modules: its legacy build and the worker it
  // imports itself are traced in, for every API route (the route that once
  // carried the trace is gone). Not a server external — that would break the
  // Files viewer's client-side worker import.
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/pdfjs-dist/legacy/build/pdf.mjs", "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
  },
  // Sibling repos checked out under ./repos/ are unrelated source trees that
  // Turbopack's NFT can otherwise rope into the trace when dynamic fs calls
  // confuse it. Keeps the build from ballooning memory tracing dead code.
  outputFileTracingExcludes: {
    "*": ["./repos/**/*"],
  },
  turbopack: {
    root: import.meta.dirname,
  },
  env: {
    NEXT_PUBLIC_GIT_COMMIT: gitCommitHash,
    NEXT_PUBLIC_APP_VERSION: appVersion,
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_DEV_MOCK_JMAP: process.env.DEV_MOCK_JMAP ?? "",
  },
  experimental: {
    // **Un envoi passe entier jusqu'à 50 Mo** (incident du 22 déc.) : tout
    // `/jmap/upload/…` traverse `proxy.ts`, qui garde le corps en mémoire ;
    // au-delà de cette borne (10 Mo par défaut), Next ne transmet que le
    // début, sans erreur, et Stalwart enregistre un fichier tronqué. La borne
    // est celle de nginx (`client_max_body_size 50m`) et de Stalwart
    // (`maxSizeUpload`) : plus gros, nginx refuse (413) avant d'arriver ici.
    // **Sauf le dépôt des copies** (0.99, lot 12) : un scan de deux livrets
    // dépasse 50 Mo, que le socle allège avant Stalwart ; nginx lui ouvre
    // 150 Mo sur sa seule route, et le proxy, qui garde en mémoire toute
    // requête, doit le laisser passer entier.
    proxyClientMaxBodySize: "150mb",
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
