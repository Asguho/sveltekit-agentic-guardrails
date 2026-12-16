import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { add, create, officialAddons } from "sv";

const repo = resolve(import.meta.dirname, "../..");
const authRepo = resolve(repo, "../passwordless-auth");
const run = (cwd, ...args) => execFileSync("pnpm", args, { cwd, stdio: "inherit" });

async function build(dir) {
  run(dir, "run", "build");
  return (await import(pathToFileURL(join(dir, "dist/sv.mjs")).href)).default;
}

const guardrails = await build(repo);
const auth = await build(authRepo);
const demos = join(repo, ".demo");
mkdirSync(demos, { recursive: true });
const root = mkdtempSync(join(demos, "web-"));
const cwd = join(root, "apps/web");
console.log("Generating", root);
execFileSync("git", ["init", "--quiet", root]);
writeFileSync(join(root, ".gitignore"), "node_modules\n.env\n*.db*\n");
writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n");
writeFileSync(
  join(root, "package.json"),
  JSON.stringify({
    name: "guardrails-demo",
    private: true,
    type: "module",
    devDependencies: { "vite-plus": "1.10.0" },
  }),
);
writeFileSync(
  join(root, "vite.config.ts"),
  `import { defineConfig } from "vite-plus";
export default defineConfig({ lint: { plugins: ["import"] } });
`,
);

mkdirSync(cwd, { recursive: true });
create({ cwd, name: "web", types: "typescript", template: "minimal" });

async function apply(addons, options) {
  const { status } = await add({ cwd, addons, options, packageManager: "pnpm" });
  for (const addon of Object.values(addons)) {
    if (status[addon.id] !== "success") throw new Error(JSON.stringify(status));
  }
}

const { drizzle, tailwindcss, experimental } = officialAddons;
await apply(
  { tailwindcss, drizzle },
  {
    tailwindcss: { plugins: [] },
    drizzle: { database: "sqlite", sqlite: "libsql" },
  },
);
await apply(
  { experimental, guardrails },
  {
    experimental: { features: ["async", "remoteFunctions"] },
    [guardrails.id]: {},
  },
);
await apply({ auth }, { [auth.id]: {} });

for (const dir of [root, cwd]) {
  const file = join(dir, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.devDependencies["@asguho/sveltekit-agentic-guardrails"] =
    "link:" + relative(dir, repo).replaceAll("\\", "/");
  pkg.devDependencies["@types/node"] = "^24.0.0";
  writeFileSync(file, JSON.stringify(pkg));
}
const secretBytes = 32;
appendFileSync(join(cwd, ".env"), `\nAUTH_SECRET=${randomBytes(secretBytes).toString("base64")}\n`);
const lock = join(import.meta.dirname, "pnpm-lock.yaml");
const generated = join(root, "pnpm-lock.yaml");
const update = process.argv.includes("--update-lock");
if (!update) copyFileSync(lock, generated);
run(root, "install", update ? "--no-frozen-lockfile" : "--frozen-lockfile");
const database = new DatabaseSync(join(cwd, "local.db"));
try {
  const sql = execFileSync(
    process.execPath,
    ["node_modules/drizzle-kit/bin.cjs", "export", "--config", "drizzle.config.ts"],
    {
      cwd,
      encoding: "utf8",
      env: { ...process.env, DATABASE_URL: "file:local.db" },
    },
  );
  database.exec(sql);
} finally {
  database.close();
}
run(root, "exec", "vp", "fmt");
run(root, "exec", "vp", "check");
run(cwd, "run", "check");
run(cwd, "run", "test");

cpSync(join(authRepo, "demo/src"), join(cwd, "src"), {
  recursive: true,
  force: false,
});
for (const name of ["Login", "VerifyCode", "Register", "Profile"]) {
  appendFileSync(
    join(cwd, "src/lib/features/auth/index.ts"),
    `export { default as ${name} } from "./components/${name}.svelte";\n`,
  );
}
run(root, "exec", "vp", "fmt");
run(root, "exec", "vp", "check");
run(cwd, "run", "check");
run(cwd, "run", "build");
run(authRepo, "run", "test:app", cwd);
if (update) copyFileSync(generated, lock);
console.log("Verified", cwd);
