/**
 * Print regression runner: matrix -> gates (DOM vs PDF + tail-blank + layout assertions).
 *
 * Goals:
 * - One command to produce stable artifacts for review.
 * - Include both page-count and layout-structure assertions.
 * - Keep existing scripts unchanged; this runner only orchestrates.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 node scripts/print-regression.mjs
 *
 * Env:
 *   BASE_URL: dev server base (default http://127.0.0.1:3000)
 *   SONG_IDS: comma-separated override for matrix + tail gate
 *   OUT_DIR:  artifacts directory override (default optimizations/print-pagination/artifacts)
 *   PRINT_QUERY_MATRIX: extra query for matrix scenarios (rare; default empty)
 *   PRINT_QUERY_TAIL:   extra query for tail gate (default empty)
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const OUT_DIR =
  process.env.OUT_DIR ?? join("optimizations", "print-pagination", "artifacts");
const TS = Date.now();
const MATRIX_LOG_PATH =
  process.env.MATRIX_LOG_PATH ?? `artifacts/print-regress-matrix-${TS}.log`;

function runStep(name, cmd, args, extraEnv = {}) {
  // eslint-disable-next-line no-console
  console.log(`[print:regress] ${name}: ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, {
    cwd: process.cwd(),
    env: { ...process.env, BASE_URL, OUT_DIR, ...extraEnv },
    encoding: "utf8",
    stdio: "pipe",
  });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status !== 0) {
    throw new Error(`[print:regress] step failed: ${name} (exit ${r.status})`);
  }
}

try {
  // 1) Matrix (writes ./debug-print-stage3-matrix.log)
  runStep("matrix", "node", ["scripts/debug-print-stage3-matrix.mjs"], {
    PRINT_QUERY: (process.env.PRINT_QUERY_MATRIX ?? "").trim(),
    MATRIX_LOG_PATH,
    MATRIX_LOG_TRUNCATE: "1",
  });

  // 2) DOM vs PDF gate (parses debug-print-stage3-matrix.log)
  runStep("gate:dom-vs-pdf", "node", ["scripts/print-pagination-gate.mjs"], {
    GATE_LOG_PATH: process.env.GATE_LOG_PATH ?? MATRIX_LOG_PATH,
    GATE_OUT_DIR: OUT_DIR,
  });

  // 3) Tail blank gate (self-contained; uses playwright + pdf-lib)
  runStep("gate:tail-blank", "node", ["scripts/print-tail-blank-gate.mjs"], {
    OUT_DIR,
    PRINT_QUERY: (process.env.PRINT_QUERY_TAIL ?? "").trim(),
  });

  // 4) Layout assertions gate (axis alignment + overflow checks)
  runStep("gate:layout-assertions", "node", ["scripts/print-layout-assertions-gate.mjs"], {
    OUT_DIR,
    PRINT_QUERY: (process.env.PRINT_QUERY_LAYOUT ?? "").trim(),
    ALIGN_TOLERANCE_PX: process.env.ALIGN_TOLERANCE_PX ?? "2",
  });

  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ ok: true, baseUrl: BASE_URL, outDir: OUT_DIR }));
} catch (err) {
  // eslint-disable-next-line no-console
  console.error(String(err?.stack ?? err));
  process.exitCode = 1;
}

