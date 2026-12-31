// Run these with: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const { AREAS, dateKey, shiftDay, lastSevenDays, getArea, setArea, streak } = require("../site/tracker.js");

const done = { work: { done: true, note: "" } };

test("a date becomes a year-month-day key", () => {
  assert.equal(dateKey(new Date(2027, 0, 5, 23, 59)), "2027-01-05");
});

test("moving a day crosses months, years and leap days", () => {
  assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDay("2028-03-01", -1), "2028-02-29");
});

test("the week is seven days ending on the chosen day", () => {
  const week = lastSevenDays("2027-01-03");
  assert.equal(week.length, 7);
  assert.equal(week[0], "2026-12-28");
  assert.equal(week[6], "2027-01-03");
});

test("marking an area done keeps its note and the other areas", () => {
  let entries = setArea({}, "2027-01-05", "health", { note: "Walked" });
  entries = setArea(entries, "2027-01-05", "health", { done: true });
  entries = setArea(entries, "2027-01-05", "work", { done: true });
  assert.deepEqual(getArea(entries, "2027-01-05", "health"), { done: true, note: "Walked" });
  assert.equal(getArea(entries, "2027-01-05", "work").done, true);
});

test("the streak counts days in a row and stops at a gap", () => {
  const entries = { "2027-01-01": done, "2027-01-03": done, "2027-01-04": done, "2027-01-05": done };
  assert.equal(streak(entries, "2027-01-05"), 3);
});

test("an empty today does not break yesterday's streak", () => {
  assert.equal(streak({ "2027-01-04": done }, "2027-01-05"), 1);
  assert.equal(streak({ "2027-01-03": done }, "2027-01-05"), 0);
});

test("a note without a done mark does not count towards the streak", () => {
  assert.equal(streak({ "2027-01-05": { work: { done: false, note: "Later" } } }, "2027-01-05"), 0);
});

test("money is an area, and days saved before it existed still work", () => {
  assert.ok(AREAS.includes("money"));
  assert.deepEqual(getArea({ "2027-01-05": done }, "2027-01-05", "money"), { done: false, note: "" });
  const entries = setArea({ "2027-01-04": done }, "2027-01-05", "money", { done: true });
  assert.equal(streak(entries, "2027-01-05"), 2);
});
