// Run these with: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const p = require("../site/planner.js");

const WEEK = "2026-12-28"; // a Monday
const NEXT = "2027-01-04";

test("a week runs Monday to Sunday, across a new year", () => {
  assert.equal(p.weekOf("2026-12-28"), WEEK);
  assert.equal(p.weekOf("2027-01-03"), WEEK);
  assert.equal(p.weekOf("2027-01-04"), NEXT);
  assert.deepEqual(p.daysOf(WEEK).slice(3, 5), ["2026-12-31", "2027-01-01"]);
});

test("there can be seven roles at most, each with its own color", () => {
  let plan = p.emptyPlan();
  for (let n = 0; n < 9; n++) plan = p.addRole(plan, `Role ${n}`);
  assert.equal(plan.roles.length, 7);
  assert.equal(new Set(plan.roles.map((role) => role.color)).size, 7);
});

test("removing a role keeps its items", () => {
  let plan = p.addRole(p.emptyPlan(), "Parent");
  plan = p.addItem(plan, { title: "Zoo", role: plan.roles[0].id, week: WEEK });
  plan = p.removeRole(plan, plan.roles[0].id);
  assert.equal(plan.items[0].title, "Zoo");
  assert.equal(plan.items[0].role, null);
});

test("urgent and important decide the box", () => {
  assert.equal(p.quadrant({ urgent: true, important: true }), "now");
  assert.equal(p.quadrant({ urgent: false, important: true }), "protect");
  assert.equal(p.quadrant({ urgent: true, important: false }), "limit");
  assert.equal(p.quadrant({ urgent: false, important: false }), "drop");
  assert.equal(p.quadrant({ urgent: null, important: null }), "unsorted");
});

test("a big rock is always important", () => {
  const plan = p.addItem(p.emptyPlan(), { title: "Write", week: WEEK, rock: true });
  assert.equal(p.quadrant(plan.items[0]), "protect");
});

test("bringing items forward copies unfinished ones once and keeps the old week true", () => {
  let plan = p.addItem(p.emptyPlan(), { title: "Open", week: WEEK, day: "2026-12-30", rock: true });
  plan = p.addItem(plan, { title: "Finished", week: WEEK, rock: true, done: true });
  plan = p.bringForward(plan, NEXT);
  const moved = p.itemsIn(plan, NEXT);
  assert.deepEqual(moved.map((item) => [item.title, item.day]), [["Open", null]]);
  assert.deepEqual(p.summary(plan, WEEK).rocks, { planned: 2, done: 1 });
  assert.equal(p.leftovers(plan, NEXT).length, 0);
  assert.equal(p.leftovers(plan, "2027-01-11").length, 1);
});

test("the summary counts rocks by role, tasks and renewal days", () => {
  let plan = p.addRole(p.emptyPlan(), "Learner");
  plan = p.addItem(plan, { title: "Course", role: plan.roles[0].id, week: WEEK, rock: true, done: true });
  plan = p.addItem(plan, { title: "Email", week: WEEK });
  plan = p.toggleRenewal(plan, "2026-12-29", "physical");
  plan = p.toggleRenewal(plan, "2026-12-30", "physical");
  plan = p.toggleRenewal(plan, "2026-12-30", "mental");
  plan = p.toggleRenewal(plan, "2026-12-30", "mental");
  const result = p.summary(plan, WEEK);
  assert.equal(result.roles[0].done, 1);
  assert.deepEqual(result.tasks, { planned: 1, done: 0 });
  assert.deepEqual(result.renewal, [2, 0, 0, 0]);
});

test("a backup comes back exactly as it was", () => {
  let plan = p.addRole({ ...p.emptyPlan(), mission: "Be useful" }, "Friend");
  plan = p.addItem(plan, { title: "Call", role: plan.roles[0].id, week: WEEK, day: "2026-12-31", rock: true });
  plan = p.toggleRenewal(plan, "2026-12-31", "social");
  plan = p.changeReview(plan, WEEK, { ratings: { 3: 4 }, wins: "Called", lessons: "", change: "" });
  assert.deepEqual(p.readPlan(JSON.stringify(plan)), plan);
});

test("broken or foreign text is refused, and bad parts are dropped", () => {
  assert.equal(p.readPlan("not a plan"), null);
  assert.equal(p.readPlan("null"), null);
  assert.equal(p.readPlan("{}"), null);
  const plan = p.readPlan(JSON.stringify({ roles: [null], items: [{ id: 1, title: "x", week: "soon" }, { id: 2, title: "ok", week: "2026-12-30", day: "2027-05-01" }], renewal: { bad: ["physical"] } }));
  assert.equal(plan.roles.length, 0);
  assert.deepEqual(plan.items.map((item) => [item.title, item.week, item.day]), [["ok", WEEK, null]]);
  assert.deepEqual(plan.renewal, {});
});
