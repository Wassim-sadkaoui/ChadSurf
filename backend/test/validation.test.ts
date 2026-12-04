import { test } from "node:test";
import assert from "node:assert/strict";
import { instant, count } from "../src/validation.ts";
import { csv } from "../src/research.ts";

test("timestamps require explicit timezones and actual calendar dates", () => {
  assert.equal(
    instant("2024-03-01T01:00:00+01:00", "date"),
    "2024-03-01T00:00:00.000Z",
  );
  for (const value of [
    "2024-02-30T01:00:00Z",
    "2024-13-01T01:00:00Z",
    "2024-01-01T01:00:00",
  ])
    assert.throws(() => instant(value, "date"), /Invalid date/);
});

test("zero is an answered count; missing values stay unknown", () => {
  assert.equal(count(0, "swimmers"), 0);
  assert.equal(count(undefined, "swimmers"), null);
  assert.throws(() => count("0", "swimmers"), /Invalid swimmers/);
});

test("CSV neutralizes spreadsheet formulas and escapes quotes", () => {
  const data = csv([{ name: "=2+2", city: 'A "quoted" city' }]);
  assert.match(data, /"'=2\+2","A ""quoted"" city"/);
});
