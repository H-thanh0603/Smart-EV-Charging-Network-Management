/**
 * Verify docs/api/openapi.yaml paths stay 100% in sync with src/app/api/**\/route.ts.
 * Fails on phantom OpenAPI paths (do not exist in code) or undocumented API routes.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const API_DIR = path.join(ROOT, "src/app/api");
const OPENAPI_PATH = path.join(ROOT, "docs/api/openapi.yaml");

function walkRoutes(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      walkRoutes(full, acc);
    } else if (entry === "route.ts") {
      acc.push(full);
    }
  }
  return acc;
}

function fileToOpenApiPath(file: string): string {
  const rel = path.relative(API_DIR, path.dirname(file)).split(path.sep).join("/");
  const normalized = rel
    .split("/")
    .filter(Boolean)
    .map((seg) => (seg.startsWith("[") && seg.endsWith("]") ? `{${seg.slice(1, -1)}}` : seg))
    .join("/");
  return `/api/${normalized}`;
}

function parseOpenApiPaths(yamlText: string): Set<string> {
  const out = new Set<string>();
  let inPaths = false;
  for (const line of yamlText.split(/\r?\n/)) {
    if (/^paths:\s*$/.test(line)) {
      inPaths = true;
      continue;
    }
    if (inPaths && /^\S/.test(line) && !line.startsWith("#")) {
      break;
    }
    if (!inPaths) continue;
    const m = line.match(/^  (\/[^\s:]+):\s*$/);
    if (m) out.add(m[1]);
  }
  return out;
}

const routeFiles = walkRoutes(API_DIR);
const actualPaths = new Set(routeFiles.map(fileToOpenApiPath));
const specPaths = parseOpenApiPaths(readFileSync(OPENAPI_PATH, "utf8"));

const phantom = [...specPaths].filter((p) => !actualPaths.has(p)).sort();
const missing = [...actualPaths].filter((p) => !specPaths.has(p)).sort();

if (phantom.length > 0 || missing.length > 0) {
  if (phantom.length > 0) {
    console.error(`Phantom OpenAPI paths (${phantom.length}) not backed by src/app/api:`);
    for (const p of phantom) console.error(`  - ${p}`);
  }
  if (missing.length > 0) {
    console.error(`Undocumented API routes (${missing.length}) missing from docs/api/openapi.yaml:`);
    for (const p of missing) console.error(`  - ${p}`);
  }
  process.exit(1);
}

console.log(`openapi:check OK — ${actualPaths.size}/${specPaths.size} routes in sync.`);
