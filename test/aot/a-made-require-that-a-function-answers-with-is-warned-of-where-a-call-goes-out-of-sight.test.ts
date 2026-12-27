// rolldown 1.5.1 writes `function __require() { const require = createRequire(import.meta.url); __require = () => require; return require; }` into each chunk that loads through
// require(). The build follows `__require()("name")` to the require of the file: it embeds the file that is named, and says TS100096 only where such a function is handed on.
// `__settled` is the shape of oven-sh/bun#51376, where a banner makes the require.
import { expect } from "bun:test";
import { bunEnv, bunExe, isWindows, tempDir } from "harness";
import { join } from "node:path";
import { run } from "./harness/run";
import { test } from "./supported";

test("the build follows a made require that a function answers with, and warns only where the function is handed on", async () => {
  using dir = tempDir("aot-made-require-answered", {
    "project/main.mjs": [
      `import { createRequire as __createRequire } from "node:module";`,
      `function __require() {`,
      `	const require = __createRequire(import.meta.url);`,
      `	__require = () => require;`,
      `	return require;`,
      `}`,
      `var { createHash } = (/* @__PURE__ */ __require())("node:crypto");`,
      `var first = (/* @__PURE__ */ __require())("./first.cjs");`,
      `const settled = __createRequire(import.meta.url);`,
      `var __settled = () => settled;`,
      `var second = (/* @__PURE__ */ __settled())("./second.cjs");`,
      `console.log(first, second, createHash("sha256").update(first + second).digest("hex").slice(0, 8));`,
      `const handedOn = __createRequire(import.meta.url);`,
      `const getHandedOn = () => handedOn;`,
      `globalThis.loader = getHandedOn;`,
      ``,
    ].join("\n"),
    "project/first.cjs": `module.exports = "first";\n`,
    "project/second.cjs": `module.exports = "second";\n`,
    "elsewhere/empty.txt": "",
  });
  const project = join(String(dir), "project");
  const executable = join(String(dir), isWindows ? "program.exe" : "program");
  const plain = await run([bunExe(), "main.mjs"], project, bunEnv);
  const built = await run([bunExe(), "build", "--compile", "--aot", "main.mjs", "--outfile", executable], project);
  const warned = [...built.stderr.matchAll(/TS100096: .*\s+at .*main\.mjs:(\d+):/g)];
  expect({ warned: warned.map(it => it[1]), exitCode: built.exitCode }).toEqual({ warned: ["13"], exitCode: 0 });
  const compiled = await run([executable], join(String(dir), "elsewhere"), bunEnv);
  expect({ stdout: compiled.stdout, exitCode: compiled.exitCode }).toEqual({ stdout: plain.stdout, exitCode: 0 });
  expect(plain.stdout).toStartWith("first second ");
});

// @opentelemetry/otlp-grpc-exporter-base requires gRPC like this and has an import() of it as well. Beside a package that loads by a name that nobody can read, like express, the call threw
// and the build had said nothing.
test("the file that such a call names is embedded beside a load by an unknown name, and where an import() has it as well", async () => {
  const written = `
    import { createRequire as __createRequire } from "node:module";
    function __require() {
    	const require = __createRequire(import.meta.url);
    	__require = () => require;
    	return require;
    }`;
  using dir = tempDir("aot-made-require-beside-unknown-name", {
    "project/main.mjs": `
      import { required } from "./chunk.mjs";
      import { load } from "./unknown.mjs";
      console.log(required(), (await import("./both.cjs")).default.name, typeof load);`,
    "project/chunk.mjs": `${written}
      export const required = () => [__require()("grpc").name, __require()("./both.cjs").name].join();`,
    "project/unknown.mjs": `export const load = name => import(name);`,
    "project/both.cjs": `exports.name = "both";`,
    "project/node_modules/grpc/package.json": JSON.stringify({ name: "grpc", main: "lib/index.js" }),
    "project/node_modules/grpc/lib/index.js": `exports.name = require("./name").name;`,
    "project/node_modules/grpc/lib/name.js": `exports.name = "grpc";`,
    "elsewhere/empty.txt": "",
  });
  const project = join(String(dir), "project");
  const executable = join(String(dir), isWindows ? "program.exe" : "program");
  const built = await run([bunExe(), "build", "--compile", "--aot", "main.mjs", "--outfile", executable], project);
  expect(built.stderr).not.toContain("chunk.mjs");
  expect(built.exitCode).toBe(0);
  const compiled = await run([executable], join(String(dir), "elsewhere"), bunEnv);
  expect(compiled).toMatchObject({ stdout: "grpc,both both function\n", stderr: "", exitCode: 0 });
});
