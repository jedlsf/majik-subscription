import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageJSON = JSON.parse(
  readFileSync(join(packageRoot, "package.json"), "utf8"),
);
const consumerFixture = readFileSync(
  join(packageRoot, "tests", "consumer", "public-api.consumer.mts"),
  "utf8",
);

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      [
        command + " " + args.join(" "),
        result.stdout,
        result.stderr,
      ].filter(Boolean).join("\n"),
    );
  }
  return result.stdout.trim();
}

function runNpm(args, options = {}) {
  const npmCLI = process.env.npm_execpath;
  if (npmCLI) return run(process.execPath, [npmCLI, ...args], options);
  const windows = process.platform === "win32";
  return run(windows ? "npm.cmd" : "npm", args, {
    shell: windows,
    ...options,
  });
}

const tempRoot = mkdtempSync(join(tmpdir(), "majik-subscription-consumer-"));
try {
  const packOutput = runNpm(
    ["pack", "--dry-run", "--json", "--ignore-scripts"],
    { cwd: packageRoot },
  );
  const parsedPackOutput = JSON.parse(packOutput);
  // npm 11 emits an array; npm 12 emits an object keyed by package name.
  const packReports = Array.isArray(parsedPackOutput)
    ? parsedPackOutput
    : parsedPackOutput !== null && typeof parsedPackOutput === "object"
      ? Object.values(parsedPackOutput)
      : [];
  assert(
    packReports.length === 1,
    "npm pack must return exactly one package report.",
  );
  const packReport = packReports[0];
  assert(
    packReport && Array.isArray(packReport.files),
    "npm pack did not return a file manifest.",
  );
  const packedFiles = new Set(packReport.files.map((file) => file.path));

  for (const [exportName, exportTarget] of Object.entries(packageJSON.exports ?? {})) {
    for (const condition of ["types", "import", "default"]) {
      const target = exportTarget[condition];
      if (!target) continue;
      assert(
        target.startsWith("./") && !target.includes(".."),
        "Unsafe package export target: " + exportName + " " + condition + " " + target,
      );
      const packedPath = target.slice(2).split("/").join("/");
      assert(
        packedFiles.has(packedPath),
        "Package tarball is missing " + exportName + " " + condition + " target " + packedPath,
      );
    }
  }

  for (const requiredFile of [
    "README.md",
    "API_REFERENCE.md",
    "CHECKLIST.md",
    "ROADMAP.md",
    "docs/PROTOCOL.md",
    "docs/AGREEMENTS_AND_SNAPSHOTS.md",
    "docs/UTILITIES.md",
  ]) {
    assert(
      packedFiles.has(requiredFile),
      "Package tarball is missing required documentation " + requiredFile,
    );
  }

  const nodeModules = join(tempRoot, "node_modules");
  const scopedModules = join(nodeModules, "@thezelijah");
  const installedPackage = join(scopedModules, "majik-subscription");
  mkdirSync(scopedModules, { recursive: true });
  const linkType = process.platform === "win32" ? "junction" : "dir";
  symlinkSync(packageRoot, installedPackage, linkType);

  for (const dependencyName of Object.keys(packageJSON.dependencies ?? {})) {
    const source = join(packageRoot, "node_modules", ...dependencyName.split("/"));
    const destination = join(tempRoot, "node_modules", ...dependencyName.split("/"));
    assert(
      existsSync(source),
      "Dependency " + dependencyName + " is not installed; run npm install before package verification.",
    );
    mkdirSync(dirname(destination), { recursive: true });
    symlinkSync(source, destination, linkType);
  }

  const runtimeSmoke = `import assert from "node:assert/strict";
import { MajikMoney } from "@thezelijah/majik-money";
import * as root from "@thezelijah/majik-subscription";
import * as domain from "@thezelijah/majik-subscription/majik-subscription";
import * as utils from "@thezelijah/majik-subscription/utils";
import * as enums from "@thezelijah/majik-subscription/enums";
import * as types from "@thezelijah/majik-subscription/types";

assert.equal(typeof root.createMajikSubscription, "function");
assert.equal(typeof root.MajikSubscription, "function");
assert.equal(typeof root.MajikSKUCapabilityRegistry, "function");
assert.equal(typeof utils.buildSubscriptionPayload, "function");
assert.equal(typeof utils.parseSubscriptionPayload, "function");
assert.equal(typeof utils.serializeSubscriptionPayload, "function");
assert.equal(typeof utils.inspectSubscriptionPayload, "function");
assert.equal(typeof utils.isSubscriptionPayload, "function");
assert.equal(typeof utils.migrateSubscriptionPayload, "function");
assert.equal(typeof utils.upgradeSubscriptionPayload, "function");
assert.equal(domain.MajikSubscription, root.MajikSubscription);
assert.equal(typeof utils.calculateSubscriptionSubscriberMovement, "function");
assert.equal(typeof utils.calculateSubscriptionRevenueRetention, "function");
assert.equal(typeof utils.cloneSubscriptionData, "function");
assert.equal(typeof utils.mergeSubscriptionData, "function");
assert.equal(typeof utils.serializeSubscriptionData, "function");
assert.equal(typeof utils.deserializeSubscriptionData, "function");
assert.equal(enums.SubscriptionType.SAAS, "saas");
assert.equal(Object.keys(types).length, 0);

const plan = root.createMajikSubscription({
  id: "external-runtime-plan",
  name: "External Runtime",
  category: "SaaS",
  pricing: {
    currency: "PHP",
    interval: { unit: "month", count: 1 },
    components: [{
      id: "base",
      name: "Base",
      kind: "fixed",
      amount: MajikMoney.fromMajor(100, "PHP")
    }]
  }
});
assert(plan instanceof root.MajikSubscription);
assert.equal(plan.getMRR().toMajor(), 100);
assert.equal(typeof root.calculateSubscriptionMetrics, "function");
`;
  const runtimePath = join(tempRoot, "runtime-smoke.mjs");
  writeFileSync(runtimePath, runtimeSmoke, "utf8");
  run(process.execPath, [runtimePath], { cwd: tempRoot });

  const typeFixture = join(tempRoot, "public-api.consumer.mts");
  writeFileSync(typeFixture, consumerFixture, "utf8");
  const tscPath = join(packageRoot, "node_modules", "typescript", "bin", "tsc");
  assert(existsSync(tscPath), "TypeScript is not installed; run npm install before package verification.");
  run(process.execPath, [
    tscPath,
    "--noEmit",
    "--strict",
    "--skipLibCheck",
    "--target", "ES2022",
    "--module", "NodeNext",
    "--moduleResolution", "NodeNext",
    typeFixture,
  ], { cwd: tempRoot });

  process.stdout.write(
    "Package verification passed: npm pack manifest, exports, runtime imports and external TypeScript declarations.\n",
  );
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
