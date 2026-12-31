// The rules of the planner. Nothing here touches the page, so it is easy to test.
//
// A plan looks like this:
// {
//   mission: "...",
//   roles:   [{ id, name, color }],
//   items:   [{ id, title, role, week, day, rock, urgent, important, done, moved }],
//   renewal: { "2027-01-05": ["physical", "mental"] },
//   reviews: { "2027-01-04": { ratings: { 1: 4 }, wins: "...", lessons: "...", change: "..." } }
// }
// A week is named after its Monday. An item with no day has day: null.

const MAX_ROLES = 7;
const RENEWAL = ["physical", "mental", "social", "spiritual"];
const REFLECTIONS = ["wins", "lessons", "change"];

const emptyPlan = () => ({ mission: "", roles: [], items: [], renewal: {}, reviews: {} });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---- Dates ----

// A Date becomes "2027-01-05", using the local calendar day.
function dateKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// "2027-01-05" becomes a Date at noon, which keeps clock changes from shifting the day.
function toDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function shiftDay(key, days) {
  const date = toDate(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

// The Monday of the week that a day belongs to.
function weekOf(key) {
  return shiftDay(key, -((toDate(key).getDay() + 6) % 7));
}

function daysOf(week) {
  return [0, 1, 2, 3, 4, 5, 6].map((n) => shiftDay(week, n));
}

// ---- Changes. Each one returns a new plan and leaves the old one alone. ----

function addRole(plan, name) {
  if (plan.roles.length >= MAX_ROLES) return plan;
  const used = plan.roles.map((role) => role.color);
  const color = [0, 1, 2, 3, 4, 5, 6].find((n) => !used.includes(n));
  return { ...plan, roles: [...plan.roles, { id: newId(), name, color }] };
}

// Removing a role keeps its items, without a role.
function removeRole(plan, id) {
  return {
    ...plan,
    roles: plan.roles.filter((role) => role.id !== id),
    items: plan.items.map((item) => (item.role === id ? { ...item, role: null } : item)),
  };
}

function addItem(plan, item) {
  const blank = { id: newId(), title: "", role: null, day: null, rock: false, urgent: null, important: null, done: false, moved: false };
  return { ...plan, items: [...plan.items, fixRock({ ...blank, ...item })] };
}

function changeItem(plan, id, change) {
  return { ...plan, items: plan.items.map((item) => (item.id === id ? fixRock({ ...item, ...change }) : item)) };
}

function removeItem(plan, id) {
  return { ...plan, items: plan.items.filter((item) => item.id !== id) };
}

// A big rock is always important. If it isn't marked urgent, it isn't urgent.
function fixRock(item) {
  return item.rock ? { ...item, important: true, urgent: item.urgent ?? false } : item;
}

function toggleRenewal(plan, day, part) {
  const parts = plan.renewal[day] ?? [];
  const next = parts.includes(part) ? parts.filter((p) => p !== part) : [...parts, part];
  return { ...plan, renewal: { ...plan.renewal, [day]: next } };
}

function changeReview(plan, week, change) {
  return { ...plan, reviews: { ...plan.reviews, [week]: { ...plan.reviews[week], ...change } } };
}

// ---- Questions about a plan ----

const itemsIn = (plan, week) => plan.items.filter((item) => item.week === week);

// Which of the four boxes an item belongs in, or "unsorted".
function quadrant({ urgent, important }) {
  if (urgent === null || important === null) return "unsorted";
  if (important) return urgent ? "now" : "protect";
  return urgent ? "limit" : "drop";
}

// Unfinished items from earlier weeks that haven't been brought forward yet.
function leftovers(plan, week) {
  return plan.items.filter((item) => item.week < week && !item.done && !item.moved);
}

// Copies leftovers into this week. The originals stay, so past reviews stay true.
function bringForward(plan, week) {
  const copies = leftovers(plan, week).map((item) => ({ ...item, id: newId(), week, day: null }));
  const items = plan.items.map((item) => (item.week < week && !item.done ? { ...item, moved: true } : item));
  return { ...plan, items: [...items, ...copies] };
}

function summary(plan, week) {
  const items = itemsIn(plan, week);
  const rocks = items.filter((item) => item.rock);
  const count = (list) => ({ planned: list.length, done: list.filter((item) => item.done).length });
  return {
    rocks: count(rocks),
    tasks: count(items.filter((item) => !item.rock)),
    roles: plan.roles.map((role) => ({ ...role, ...count(rocks.filter((item) => item.role === role.id)) })),
    renewal: RENEWAL.map((part) => daysOf(week).filter((day) => plan.renewal[day]?.includes(part)).length),
  };
}

// ---- Reading saved plans and backups ----

// Turns saved text into a safe plan, dropping anything that doesn't fit.
// Returns null when the text isn't a plan at all.
function readPlan(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || !Array.isArray(raw.roles) || !Array.isArray(raw.items)) return null;

  const words = (value) => (typeof value === "string" ? value.slice(0, 5000) : "");
  const isDay = (value) => /^\d{4}-\d\d-\d\d$/.test(value) && dateKey(toDate(value)) === value;
  const yesNo = (value) => (typeof value === "boolean" ? value : null);
  const entries = (value) => Object.entries(value ?? {}).filter(([key, entry]) => isDay(key) && entry);

  const roles = raw.roles.filter((role) => role?.id && role.name).slice(0, MAX_ROLES)
    .map((role, n) => ({ id: String(role.id), name: words(role.name), color: [0, 1, 2, 3, 4, 5, 6].includes(role.color) ? role.color : n }));
  const known = (id) => roles.some((role) => role.id === id);

  const items = raw.items.filter((item) => item?.id && item.title && isDay(item.week)).map((item) => {
    const week = weekOf(item.week);
    return fixRock({
      id: String(item.id),
      title: words(item.title),
      role: known(item.role) ? item.role : null,
      week,
      day: daysOf(week).includes(item.day) ? item.day : null,
      rock: item.rock === true,
      urgent: yesNo(item.urgent),
      important: yesNo(item.important),
      done: item.done === true,
      moved: item.moved === true,
    });
  });

  const renewal = Object.fromEntries(entries(raw.renewal).filter(([, parts]) => Array.isArray(parts))
    .map(([day, parts]) => [day, RENEWAL.filter((part) => parts.includes(part))]));

  const reviews = Object.fromEntries(entries(raw.reviews).map(([week, review]) => {
    const ratings = Object.fromEntries(Object.entries(review.ratings ?? {})
      .filter(([habit, score]) => /^[1-7]$/.test(habit) && [1, 2, 3, 4, 5].includes(score)));
    return [week, { ratings, ...Object.fromEntries(REFLECTIONS.map((name) => [name, words(review[name])])) }];
  }));

  return { mission: words(raw.mission), roles, items, renewal, reviews };
}

// Lets the tests load this file. Browsers skip this line.
if (typeof module !== "undefined") {
  module.exports = { emptyPlan, dateKey, shiftDay, weekOf, daysOf, addRole, removeRole, addItem, changeItem, removeItem, toggleRenewal, changeReview, itemsIn, quadrant, leftovers, bringForward, summary, readPlan };
}
