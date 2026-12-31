// The rules of the tracker. Nothing here touches the page, so it is easy to test.
//
// Entries look like this:
// { "2027-01-05": { work: { done: true, note: "Sent the proposal" } } }

const AREAS = ["work", "learning", "health", "family", "money"];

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

// Move forward or back by a number of days.
function shiftDay(key, days) {
  const date = toDate(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

// The seven days that end on the given day.
function lastSevenDays(key) {
  return [-6, -5, -4, -3, -2, -1, 0].map((n) => shiftDay(key, n));
}

function getArea(entries, key, area) {
  return entries[key]?.[area] ?? { done: false, note: "" };
}

// Returns a new copy of the entries with one area changed.
function setArea(entries, key, area, change) {
  const updated = { ...getArea(entries, key, area), ...change };
  return { ...entries, [key]: { ...entries[key], [area]: updated } };
}

// Days in a row with at least one area done.
// If today is still empty, the streak up to yesterday counts.
function streak(entries, today) {
  const active = (key) => AREAS.some((area) => getArea(entries, key, area).done);
  let key = active(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (active(key)) {
    count += 1;
    key = shiftDay(key, -1);
  }
  return count;
}

// Lets the tests load this file. Browsers skip this line.
if (typeof module !== "undefined") {
  module.exports = { AREAS, dateKey, shiftDay, lastSevenDays, getArea, setArea, streak };
}
