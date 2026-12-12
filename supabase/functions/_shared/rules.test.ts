import { describe, expect, it } from "vitest";
import { scanRequest } from "./rules.ts";

describe("scanRequest", () => {
  it("detects vague words", () => {
    const result = scanRequest("Build a modern website");
    expect(result.vague.length).toBeGreaterThan(0);
  });

  it("detects date expressions", () => {
    const result = scanRequest("Launch the website tomorrow");
    expect(result.dates.length).toBeGreaterThan(0);
  });

  it("returns missing decisions", () => {
    const result = scanRequest("Build a website");
    expect(result.missing.length).toBeGreaterThan(0);
  });
});