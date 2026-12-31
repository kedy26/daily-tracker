// Connects the rules in tracker.js to the page.

const STORAGE_KEY = "daily-tracker";
const $ = (id) => document.getElementById(id);
const title = (area) => area[0].toUpperCase() + area.slice(1);

let entries = load();
let today = dateKey(new Date());
let selected = today;

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function save(area, change) {
  entries = setArea(entries, selected, area, change);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    $("saved").textContent = "This browser is blocking storage, so your entries will be lost when you close the page.";
  }
}

// Build the four tiles once. draw() then updates them.
$("tiles").innerHTML = AREAS.map((area) => `
  <div class="tile" id="tile-${area}" style="--area: var(--${area})">
    <button type="button" id="done-${area}">
      <strong>${title(area)}</strong>
      <svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="20"/><path d="M14 24l6 6 12-13"/></svg>
    </button>
    <input id="note-${area}" aria-label="${title(area)} note" placeholder="Add a note" maxlength="200" autocomplete="off">
  </div>`).join("");

function draw() {
  $("day").textContent = toDate(selected).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  $("next").disabled = selected >= today;
  $("today").hidden = selected === today;

  const days = streak(entries, today);
  $("streak").textContent = days ? `${days} day${days === 1 ? "" : "s"} in a row` : "Tap an area to start a streak";

  for (const area of AREAS) {
    const { done, note } = getArea(entries, selected, area);
    $(`tile-${area}`).classList.toggle("done", done);
    $(`done-${area}`).setAttribute("aria-pressed", done);
    $(`note-${area}`).value = note;
  }

  const week = lastSevenDays(selected);
  const heads = week.map((key) => {
    const date = toDate(key);
    const current = key === selected ? 'aria-current="date"' : "";
    return `<button type="button" data-day="${key}" ${current}>${date.toLocaleDateString(undefined, { weekday: "short" })}<br>${date.getDate()}</button>`;
  }).join("");
  const rows = AREAS.map((area) => `<span>${title(area)}</span>` + week.map((key) => {
    const { done } = getArea(entries, key, area);
    return `<i class="${done ? "done" : ""}" style="--area: var(--${area})" role="img" aria-label="${title(area)}, ${key}: ${done ? "done" : "not done"}"></i>`;
  }).join("")).join("");
  $("week").innerHTML = "<span></span>" + heads + rows;
}

function go(key) {
  selected = key > today ? today : key;
  draw();
}

for (const area of AREAS) {
  $(`done-${area}`).addEventListener("click", () => {
    save(area, { done: !getArea(entries, selected, area).done });
    draw();
  });
  $(`note-${area}`).addEventListener("input", (event) => save(area, { note: event.target.value }));
}
$("prev").addEventListener("click", () => go(shiftDay(selected, -1)));
$("next").addEventListener("click", () => go(shiftDay(selected, 1)));
$("today").addEventListener("click", () => go(today));
$("week").addEventListener("click", (event) => {
  const day = event.target.closest("[data-day]")?.dataset.day;
  if (day) go(day);
});

// Changes made in another tab show up here too.
addEventListener("storage", () => { entries = load(); draw(); });

// If the page was left open overnight, move on to the new day.
document.addEventListener("visibilitychange", () => {
  const now = dateKey(new Date());
  if (document.hidden || now === today) return;
  const wasOnToday = selected === today;
  today = now;
  go(wasOnToday ? today : selected);
});

draw();
