// DIAGNOSTIC: TS100089 listed.mjs:7
// DIAGNOSTIC: TS100089 of-another-folder.mjs:4
// DIAGNOSTIC: TS100089 one-of-two.cjs:5
// DIAGNOSTIC: TS100089 replaced.cjs:5
// DIAGNOSTIC: TS100094 listed.mjs:7
// RUN: link
// CHECK-COUNT-7: module {{*}}path="/$bunfs/root/{{*}}.cjs"
// CHECK-NOT: path="/$bunfs/root/listed-
// CHECK-NOT: path="/$bunfs/root/there.cjs"

// FILE: main.mjs
// The call of a load that the build finds late stays an ordinary call. Its callee is a require of the file, so the file that it names comes in, although unknown.mjs loads by a name that
// nobody can read. Files that are guesses do not, and the build says so: the names of a list, and a name for a require that is or may be one of another folder.
import "./written-by-rolldown.mjs";
import "./answered.mjs";
import "./stored.mjs";
import "./listed.mjs";
import "./of-another-folder.mjs";
import "./one-of-two.cjs";
import "./replaced.cjs";
import "./unknown.mjs";

// FILE: written-by-rolldown.mjs
// rolldown 1.5.1 writes this function into a chunk.
import { createRequire as __createRequire } from "node:module";
import "./kept.cjs";
function __require() {
	const require = __createRequire(import.meta.url);
	__require = () => require;
	return require;
}
const crypto = (/* @__PURE__ */ __require())("node:crypto");
const zlib = (/* @__PURE__ */ __require())("zlib");
const kept = (/* @__PURE__ */ __require())("./kept.cjs");
const first = (/* @__PURE__ */ __require())("./first.cjs");
console.log(typeof crypto.createHash, typeof zlib.gzipSync, kept.value, first.value);

// FILE: answered.mjs
import { createRequire } from "node:module";
const get = () => createRequire(import.meta.url);
const settled = createRequire(import.meta.url);
const getSettled = () => settled;
console.log(typeof get()("node:os").cpus, get()("./answered.cjs").value);
console.log(getSettled()("./settled.cjs").value);

// FILE: stored.mjs
import { createRequire } from "node:module";
let load;
load = createRequire(import.meta.url);
console.log(typeof load("node:path").sep, load("./stored.cjs").value);

// FILE: listed.mjs
// The name comes out of a list, so the call has no one file: the build names what the list holds.
import { createRequire } from "node:module";
let load;
load = createRequire(import.meta.url);
const names = ["./listed-first.cjs", "./listed-second.cjs"];
export const seen = JSON.stringify(names);
for (const name of names) console.log(load(name).value);

// FILE: of-another-folder.mjs
// The call loads folder/there.cjs, not the file of that name beside this one.
import { made } from "./folder/made.mjs";
const getMade = () => made;
console.log(getMade()("./there.cjs").value);

// FILE: one-of-two.cjs
// Which of the two it is, only the run tells.
const { createRequire } = require("node:module");
const either = process.argv.length > 9 ? require : createRequire(__dirname + "/folder/made.mjs");
const getEither = () => either;
console.log(getEither()("./there.cjs").value);

// FILE: replaced.cjs
// The name is that of the file's own require, but it holds another one.
const { createRequire } = require("node:module");
require = createRequire(__dirname + "/folder/made.mjs");
const getReplaced = () => require;
console.log(getReplaced()("./there.cjs").value);

// FILE: folder/made.mjs
import { createRequire } from "node:module";
export const made = createRequire(import.meta.url);

// FILE: folder/there.cjs
exports.value = "there";

// FILE: there.cjs
exports.value = "the wrong one";

// FILE: unknown.mjs
import { createRequire } from "node:module";
const load = createRequire(import.meta.url);
export const later = name => load(name);

// FILE: kept.cjs
exports.value = "kept";

// FILE: first.cjs
exports.value = "first";

// FILE: answered.cjs
exports.value = "answered";

// FILE: settled.cjs
exports.value = "settled";

// FILE: stored.cjs
exports.value = "stored";

// FILE: listed-first.cjs
exports.value = "listed-first";

// FILE: listed-second.cjs
exports.value = "listed-second";
