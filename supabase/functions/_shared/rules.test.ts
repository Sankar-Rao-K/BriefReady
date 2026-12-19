
import { scanRequest } from "./rules.ts";
// A local check keeps these tests free of downloads, so they also run offline.
function assertEquals(a: unknown, b: unknown, msg = "") {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`);
}

Deno.test("example from the problem statement", () => {
  const r = scanRequest("Build a modern website quickly.");

  assertEquals(
    r.vague.map((v) => v.term.toLowerCase()),
    ["modern", "quickly"],
  );

  const missing = r.missing.map((m) => m.key);

  for (const k of ["pages", "content", "deadline", "done", "budget"]) {
    assertEquals(missing.includes(k), true, `${k} should be missing`);
  }

  assertEquals(missing.includes("platform"), false);
});

Deno.test("S-03 portfolio request", () => {
  const r = scanRequest(
    "Make a portfolio site for me, simple and clean, " +
      "like my friend's one. Need by next week.",
  );

  assertEquals(
    r.dates.map((d) => d.text.toLowerCase()),
    ["next week"],
  );

  const v = r.vague.map((x) => x.term.toLowerCase());

  for (const t of ["simple", "clean", "like my friend's"]) {
    assertEquals(v.includes(t), true);
  }
});
