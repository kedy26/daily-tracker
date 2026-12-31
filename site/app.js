// Connects the rules in planner.js to the page.

const STORAGE_KEY = "big-rocks-planner";
const $ = (id) => document.getElementById(id);
const view = $("view");

// Text people type is always made safe before it goes into the page.
const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const format = (key, options) => toDate(key).toLocaleDateString(undefined, options);

const QUADRANTS = {
  now: { name: "Do now", hint: "Important and urgent. Deal with these, then ask how to prevent the next one.", urgent: true, important: true },
  protect: { name: "Protect time for these", hint: "Important, not urgent. Planning, health, learning and relationships live here. Big rocks start here.", urgent: false, important: true },
  limit: { name: "Limit or hand over", hint: "Urgent, not important. Often someone else's priority.", urgent: true, important: false },
  drop: { name: "Let go", hint: "Neither urgent nor important.", urgent: false, important: false },
};
const RENEWAL_TEXT = {
  physical: ["Body", "Move, eat well, sleep"],
  mental: ["Mind", "Read, write, learn"],
  social: ["Heart", "Give time to people"],
  spiritual: ["Spirit", "Reflect, pray, be in nature"],
};
const HABITS = [
  ["Take the initiative", "Did I act on what I can influence, instead of blaming what I can't?"],
  ["Start with the end in mind", "Did my week serve my mission?"],
  ["Put first things first", "Did big rocks go in before small tasks?"],
  ["Look for wins on both sides", "Did I seek outcomes that were good for everyone?"],
  ["Understand first, then speak", "Did I listen before giving my view?"],
  ["Create together", "Did I use other people's differences to find a better answer?"],
  ["Keep renewing yourself", "Did I look after body, mind, heart and spirit?"],
];
const CAN_DOWNLOAD = self === top; // previews inside another page block downloads
const ROLE_IDEAS = ["Myself", "Professional", "Partner", "Parent", "Son or daughter", "Friend", "Learner"];

let plan = load();
let today = dateKey(new Date());
let week = weekOf(today);
let editing = null;
let previous = null; // the plan before the last delete, for Undo
let toastTimer;

function load() {
  try {
    return readPlan(localStorage.getItem(STORAGE_KEY)) ?? emptyPlan();
  } catch {
    return emptyPlan();
  }
}

function save(next) {
  plan = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  } catch {
    $("saved").textContent = "This browser is blocking storage, so your plan will be lost when you close the page.";
  }
}

// Save, then draw the page again, keeping the cursor where it was.
function update(next) {
  save(next);
  const focused = document.activeElement?.id;
  draw();
  if (focused) $(focused)?.focus();
}

function toast(message, undoTo = null) {
  previous = undoTo;
  $("toast").innerHTML = safe(message) + (undoTo ? ' <button type="button" data-act="undo">Undo</button>' : "");
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 8000);
}

// ---- Small pieces ----

const colorOf = (item) => {
  const role = plan.roles.find((r) => r.id === item.role);
  return role ? `var(--role${role.color})` : "var(--norole)";
};

function itemHtml(item, where = "") {
  const id = safe(item.id);
  return `<li class="item ${item.rock ? "rock" : ""} ${item.done ? "done" : ""}" draggable="true" data-id="${id}" style="--c: ${colorOf(item)}">
    <input type="checkbox" id="c-${where}-${id}" data-act="toggle" ${item.done ? "checked" : ""} aria-label="Done: ${safe(item.title)}">
    <button type="button" data-act="edit" title="Edit or move">${safe(item.title)}${where === "role" && item.day ? `<small>${format(item.day, { weekday: "short" })}</small>` : ""}</button>
  </li>`;
}

const listHtml = (items, where) => (items.length ? `<ul>${items.map((item) => itemHtml(item, where)).join("")}</ul>` : "");

const addHtml = (id, label, data) => `<form class="add" data-add ${data}>
  <input id="${safe(id)}" aria-label="${safe(label)}" placeholder="${safe(label)}" maxlength="200" autocomplete="off"><button aria-label="Add">+</button></form>`;

// The jar: one stone for each big rock. Outlined when planned, filled when done.
function jarHtml(rocks) {
  const sorted = [...rocks].sort((a, b) => b.done - a.done);
  const perRow = rocks.length <= 12 ? 3 : rocks.length <= 24 ? 4 : 5;
  const size = 166 / perRow;
  const shapes = ["M-28 6C-30-12-14-23 4-22 22-21 31-8 28 8 25 21 8 23-8 22-20 21-27 17-28 6Z", "M-27 2C-24-16-8-24 10-20 26-17 30-2 26 11 20 23 0 22-12 21-25 19-29 14-27 2Z", "M-29 4C-27-8-18-22-2-23 16-23 28-14 29 2 29 18 14 23-4 22-18 22-30 18-29 4Z"];
  const stones = sorted.slice(0, 35).map((rock, n) => {
    const row = Math.floor(n / perRow);
    const x = 37 + size * (n % perRow + 0.5) + (row % 2 ? 7 : -7);
    const y = 283 - size * 0.4 - row * size * 0.78;
    return `<path d="${shapes[n % 3]}" transform="translate(${x} ${y}) scale(${size / 60})" style="--c: ${colorOf(rock)}" class="${rock.done ? "done" : ""}"/>`;
  }).join("");
  const done = rocks.filter((rock) => rock.done).length;
  const caption = rocks.length ? `${done} of ${rocks.length} big rock${rocks.length === 1 ? "" : "s"} done` : "Your jar is empty";
  return `<figure id="jar"><svg viewBox="0 0 240 300" role="img" aria-label="${caption}">
    <path class="glass" d="M58 22V38C58 50 24 54 24 82V262C24 282 36 292 54 292H186C204 292 216 282 216 262V82C216 54 182 50 182 38V22Z"/>
    ${stones}
    <rect class="rim" x="48" y="8" width="144" height="16" rx="8"/><path class="shine" d="M40 96V210"/>
  </svg><figcaption><strong>${caption}</strong>${rocks.length ? "" : "Put the big rocks in first. Small things fill the gaps."}</figcaption></figure>`;
}

// ---- The four pages ----

function weekPage() {
  const items = itemsIn(plan, week);
  const rocks = items.filter((item) => item.rock);
  if (!plan.roles.length && !items.length) return startPage();

  const late = week === weekOf(today) ? leftovers(plan, week).length : 0;
  const loose = items.filter((item) => !item.rock && !item.day);
  const noRole = rocks.filter((item) => !item.role);

  const roles = plan.roles.map((role) => `<section class="role" style="--c: var(--role${role.color})">
      <h4>${safe(role.name)}</h4>
      ${listHtml(rocks.filter((item) => item.role === role.id), "role")}
      ${addHtml(`rock-${role.id}`, "Add a big rock", `data-rock data-role="${safe(role.id)}"`)}
    </section>`).join("");

  const days = daysOf(week).map((day) => {
    const list = items.filter((item) => item.day === day).sort((a, b) => b.rock - a.rock);
    return `<section class="day" data-drop-day="${day}" ${day === today ? 'aria-current="date"' : ""}>
      <h4>${format(day, { weekday: "short" })} <span>${format(day, { day: "numeric" })}</span></h4>
      <div>${listHtml(list, "day")}${addHtml(`task-${day}`, "Add a task", `data-day="${day}"`)}</div>
    </section>`;
  }).join("");

  const renewal = `<div id="renewal"><span></span>${daysOf(week).map((day) => `<b>${format(day, { weekday: "short" })}</b>`).join("")}
    ${RENEWAL.map((part) => `<span><strong>${RENEWAL_TEXT[part][0]}</strong><small>${RENEWAL_TEXT[part][1]}</small></span>${daysOf(week).map((day) => {
      const on = plan.renewal[day]?.includes(part) ?? false;
      return `<button type="button" id="r-${part}-${day}" data-act="renew" data-part="${part}" data-day="${day}" aria-pressed="${on}" aria-label="${RENEWAL_TEXT[part][0]}, ${format(day, { weekday: "long" })}"></button>`;
    }).join("")}`).join("")}</div>`;

  return `
    ${late ? `<p class="notice">${late} unfinished item${late === 1 ? "" : "s"} from earlier weeks. <button type="button" data-act="forward">Bring into this week</button></p>` : ""}
    <div id="plan">
      ${jarHtml(rocks)}
      <div><h3>Choose the big rocks</h3>
        <p>For each role, what one or two things would matter most this week?</p>
        <div id="roles">${roles}
          ${noRole.length ? `<section class="role"><h4>No role</h4>${listHtml(noRole, "role")}</section>` : ""}
          ${plan.roles.length ? "" : '<p><a href="#mission">Add your roles</a> to plan big rocks for them.</p>'}
        </div>
        ${plan.items.length || plan.roles.length >= MAX_ROLES ? "" : `<p>Add another role:</p>${roleIdeas()}`}</div>
    </div>
    <h3>Give each one a day</h3>
    <p>Tap a rock above to choose its day, or drag it with a mouse. Then let small tasks fit around it.</p>
    <div id="days">${days}</div>
    ${loose.length ? `<h4 class="gap">Tasks without a day</h4>${listHtml(loose, "loose")}` : ""}
    <h3>Renew yourself</h3>
    <p>A little in all four areas keeps you able to do everything else.</p>
    ${renewal}`;
}

function startPage() {
  return `<div id="plan">${jarHtml([])}<div>
    <h3>Start with the roles you play</h3>
    <p>Roles keep one part of life from crowding out the rest. Tap a few that fit, or type your own. You can have up to seven.</p>
    ${roleIdeas()}
    ${addHtml("newrole", "Type a role", "data-newrole")}
    <p>Want to look around first? <button type="button" class="link" data-act="example">Fill in an example week</button></p>
  </div></div>`;
}

function roleIdeas() {
  const names = plan.roles.map((role) => role.name.toLowerCase());
  return `<div class="chips">${ROLE_IDEAS.filter((name) => !names.includes(name.toLowerCase()))
    .map((name) => `<button type="button" data-act="addrole" data-name="${name}">${name}</button>`).join("")}</div>`;
}

function prioritiesPage() {
  const items = itemsIn(plan, week);
  const unsorted = items.filter((item) => quadrant(item) === "unsorted");
  return `<h3>Is it important, or only urgent?</h3>
    <p>Important things serve your mission and roles. Urgent things just ask for attention now. Tap an item to sort it, or drag it with a mouse.</p>
    ${unsorted.length ? `<section id="unsorted"><h4>${unsorted.length} to sort</h4>${listHtml(unsorted, "sort")}</section>` : ""}
    <div id="matrix">${Object.entries(QUADRANTS).map(([key, box]) => `<section id="q-${key}" data-drop-quad="${key}">
      <h4>${box.name}</h4><p>${box.hint}</p>
      ${listHtml(items.filter((item) => quadrant(item) === key), "quad")}
      ${addHtml(`add-${key}`, "Add a task", `data-quad="${key}"`)}
    </section>`).join("")}</div>`;
}

function missionPage() {
  return `<div class="two"><section>
      <h3>Your mission</h3>
      <p>What do you want to be, and what do you want to contribute? A sentence or two is enough. Come back and sharpen it.</p>
      <textarea id="mission" rows="7" maxlength="2000" aria-label="Your mission" placeholder="I want to be someone who…">${safe(plan.mission)}</textarea>
    </section><section>
      <h3>Your roles</h3>
      <p>Pick the parts you play in life, seven at most. Each week you choose big rocks for them.</p>
      <ul id="rolelist">${plan.roles.map((role) => `<li style="--c: var(--role${role.color})">
        <input id="role-${safe(role.id)}" data-rename="${safe(role.id)}" value="${safe(role.name)}" maxlength="40" aria-label="Role name" autocomplete="off">
        <button type="button" data-act="removerole" data-role="${safe(role.id)}" aria-label="Remove ${safe(role.name)}">Remove</button></li>`).join("")}</ul>
      ${plan.roles.length < MAX_ROLES ? roleIdeas() + addHtml("newrole", "Type a role", "data-newrole") : "<p>That's all seven.</p>"}
    </section></div>
    <h3>Back up, or move to another device</h3>
    <p>Save your plan as a file and keep it somewhere safe. Open that file here, or on another device, to get the plan back. Opening a plan replaces the one in this browser. The file is read on your device and isn't uploaded anywhere.</p>
    <div class="row">${CAN_DOWNLOAD ? '<button type="button" class="main" data-act="download">Save to a file</button>' : ""}
      <button type="button" data-act="pickfile">Open a file</button>
      <input type="file" id="file" accept=".json,application/json" hidden>
      <button type="button" data-act="copy">Copy as text</button>
      <button type="button" data-act="clear">Delete everything</button></div>
    <details><summary>Paste a plan as text</summary>
      <textarea id="backup" rows="3" aria-label="Plan as text"></textarea>
      <div class="row"><button type="button" data-act="restore">Use this text</button></div></details>`;
}

function reviewPage() {
  const result = summary(plan, week);
  const review = plan.reviews[week] ?? {};
  const bar = (name, done, planned, color) => `<li style="--c: ${color}"><span>${safe(name)}</span>
    <i><em style="width: ${planned ? (100 * done) / planned : 0}%"></em></i><b>${planned ? `${done} of ${planned}` : "none"}</b></li>`;
  const ask = (name, label) => `<label>${label}<textarea id="${name}" data-reflect="${name}" rows="3" maxlength="5000">${safe(review[name] ?? "")}</textarea></label>`;
  return `<div id="plan">${jarHtml(itemsIn(plan, week).filter((item) => item.rock))}<div>
      <h3>How the week went</h3>
      <ul class="bars">${result.roles.map((role) => bar(role.name, role.done, role.planned, `var(--role${role.color})`)).join("")}
        ${bar("Small tasks", result.tasks.done, result.tasks.planned, "var(--norole)")}
        ${RENEWAL.map((part, n) => bar(`${RENEWAL_TEXT[part][0]} renewed`, result.renewal[n], 7, "var(--renew)")).join("")}</ul>
    </div></div>
    <h3>The seven habits, this week</h3>
    <p>Score yourself from 1 (rarely) to 5 (consistently). Tap the same number again to clear it.</p>
    <ol id="habits">${HABITS.map(([name, question], n) => `<li><div><strong>${name}</strong><p>${question}</p></div>
      <div role="group" aria-label="${name}">${[1, 2, 3, 4, 5].map((score) => `<button type="button" id="h-${n + 1}-${score}" data-act="rate" data-habit="${n + 1}" data-score="${score}" aria-pressed="${review.ratings?.[n + 1] === score}">${score}</button>`).join("")}</div></li>`).join("")}</ol>
    <h3>Look back, then forward</h3>
    <div id="reflect">${ask("wins", "What went well?")}${ask("lessons", "What got in the way of my big rocks?")}${ask("change", "What will I do differently next week?")}</div>
    <p><button type="button" class="main" data-act="plannext">Plan the next week</button></p>`;
}

const PAGES = { week: weekPage, priorities: prioritiesPage, mission: missionPage, review: reviewPage };
const page = () => (PAGES[location.hash.slice(1)] ? location.hash.slice(1) : "week");

function draw() {
  const current = weekOf(today);
  $("weekname").textContent = `${format(week, { day: "numeric", month: "short" })} to ${format(shiftDay(week, 6), { day: "numeric", month: "short", year: "numeric" })}`;
  $("thisweek").hidden = week === current;
  $("weeknav").hidden = page() === "mission";
  $("motto").textContent = plan.mission || "Decide what matters most, and give it a place in your week first.";
  for (const link of $("tabs").children) link.toggleAttribute("aria-current", link.hash === `#${page()}`);
  view.innerHTML = PAGES[page()]();
}

// ---- Editing one item ----

function openEditor(id) {
  const item = plan.items.find((i) => i.id === id);
  if (!item) return;
  editing = id;
  const option = (value, text, chosen) => `<option value="${safe(value)}" ${value === chosen ? "selected" : ""}>${safe(text)}</option>`;
  $("e-title").value = item.title;
  $("e-role").innerHTML = option("", "No role", item.role ?? "") + plan.roles.map((role) => option(role.id, role.name, item.role)).join("");
  $("e-day").innerHTML = option("", "No day yet", item.day ?? "")
    + daysOf(item.week).map((day) => option(day, format(day, { weekday: "long", day: "numeric", month: "short" }), item.day)).join("")
    + option("next", "Move to the next week", "");
  $("e-day").value = item.day ?? "";
  $("e-rock").checked = item.rock;
  $("e-quad").value = quadrant(item);
  $("editor").showModal();
}

const priority = (key) => (QUADRANTS[key] ? { urgent: QUADRANTS[key].urgent, important: QUADRANTS[key].important } : { urgent: null, important: null });

$("editform").addEventListener("submit", (event) => {
  event.preventDefault();
  const item = plan.items.find((i) => i.id === editing);
  const title = $("e-title").value.trim();
  $("editor").close();
  if (!item || !title) return;
  const next = $("e-day").value === "next";
  update(changeItem(plan, editing, {
    title,
    role: $("e-role").value || null,
    week: next ? shiftDay(item.week, 7) : item.week,
    day: next ? null : $("e-day").value || null,
    rock: $("e-rock").checked,
    ...priority($("e-quad").value),
  }));
});

// A big rock is always important, so the two fields follow each other.
$("e-rock").addEventListener("change", () => {
  if ($("e-rock").checked && !["now", "protect"].includes($("e-quad").value)) $("e-quad").value = "protect";
});
$("e-quad").addEventListener("change", () => {
  if (!["now", "protect"].includes($("e-quad").value)) $("e-rock").checked = false;
});

// ---- What each button does ----

const ACTIONS = {
  week: (data) => { week = shiftDay(week, Number(data.step)); draw(); },
  thisweek: () => { week = weekOf(today); draw(); },
  plannext: () => { week = shiftDay(week, 7); location.hash = "week"; draw(); scrollTo(0, 0); },
  toggle: (data, id) => update(changeItem(plan, id, { done: !plan.items.find((item) => item.id === id).done })),
  edit: (data, id) => openEditor(id),
  closeeditor: () => $("editor").close(),
  delete: () => {
    const before = plan;
    $("editor").close();
    update(removeItem(plan, editing));
    toast("Deleted.", before);
  },
  forward: () => update(bringForward(plan, week)),
  renew: (data) => update(toggleRenewal(plan, data.day, data.part)),
  rate: (data) => {
    const ratings = { ...plan.reviews[week]?.ratings };
    if (ratings[data.habit] === Number(data.score)) delete ratings[data.habit];
    else ratings[data.habit] = Number(data.score);
    update(changeReview(plan, week, { ratings }));
  },
  addrole: (data) => update(addRole(plan, data.name)),
  removerole: (data) => {
    const before = plan;
    update(removeRole(plan, data.role));
    toast("Role removed. Its items are kept.", before);
  },
  example: () => {
    const before = plan;
    update(examplePlan());
    toast("This is a made-up example.", before);
  },
  clear: () => {
    const before = plan;
    update(emptyPlan());
    toast("Everything is deleted.", before);
  },
  undo: () => { $("toast").hidden = true; if (previous) update(previous); },
  copy: async () => {
    const text = JSON.stringify(plan);
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied. Paste it somewhere safe.");
    } catch {
      $("backup").closest("details").open = true;
      $("backup").value = text;
      $("backup").select();
      toast("Your plan is in the box. Copy it from there.");
    }
  },
  restore: () => openPlan($("backup").value),
  pickfile: () => $("file").click(),
  download: () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }));
    link.download = `big-rocks-plan-${dateKey(new Date())}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },
};

function openPlan(text) {
  const before = plan;
  const opened = readPlan(text);
  if (!opened) return toast("That isn't a planner backup. Nothing changed.");
  update(opened);
  toast("Plan opened.", before);
}

view.addEventListener("change", async ({ target }) => {
  if (target.id === "file" && target.files[0]) openPlan(await target.files[0].text());
});

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-act]");
  if (target) ACTIONS[target.dataset.act](target.dataset, target.closest("[data-id]")?.dataset.id);
});

view.addEventListener("submit", (event) => {
  event.preventDefault();
  const { dataset } = event.target;
  const input = event.target.querySelector("input");
  const title = input.value.trim();
  if (!title) return;
  if ("newrole" in dataset) update(addRole(plan, title));
  else if ("rock" in dataset) update(addItem(plan, { title, week, rock: true, role: dataset.role }));
  else if (dataset.day) update(addItem(plan, { title, week, day: dataset.day }));
  else update(addItem(plan, { title, week, ...priority(dataset.quad) }));
  $(input.id)?.focus();
});

// Longer text saves on every key press, without drawing the page again.
view.addEventListener("input", ({ target }) => {
  if (target.id === "mission") {
    save({ ...plan, mission: target.value });
    $("motto").textContent = plan.mission;
  } else if (target.dataset.reflect) {
    save(changeReview(plan, week, { [target.dataset.reflect]: target.value }));
  } else if (target.dataset.rename && target.value.trim()) {
    save({ ...plan, roles: plan.roles.map((role) => (role.id === target.dataset.rename ? { ...role, name: target.value.trim() } : role)) });
  }
});

// Dragging with a mouse.
let dragged = null;
const dropZone = (event) => event.target.closest?.("[data-drop-day], [data-drop-quad]");
view.addEventListener("dragstart", (event) => {
  dragged = event.target.closest?.("[data-id]")?.dataset.id ?? null;
  event.dataTransfer.setData("text/plain", dragged ?? "item");
});
view.addEventListener("dragover", (event) => { if (dragged && dropZone(event)) event.preventDefault(); });
view.addEventListener("dragend", () => { dragged = null; });
view.addEventListener("drop", (event) => {
  const zone = dropZone(event);
  if (!zone || !dragged) return;
  event.preventDefault();
  const { dropDay, dropQuad } = zone.dataset;
  if (dropDay) update(changeItem(plan, dragged, { day: dropDay }));
  else update(changeItem(plan, dragged, { ...priority(dropQuad), ...(QUADRANTS[dropQuad].important ? {} : { rock: false }) }));
  dragged = null;
});

addEventListener("hashchange", () => { draw(); scrollTo(0, 0); });

// Changes made in another tab show up here too.
addEventListener("storage", (event) => { if (event.key === STORAGE_KEY) { plan = load(); draw(); } });

// If the page was left open overnight, move on to the new day.
document.addEventListener("visibilitychange", () => {
  const now = dateKey(new Date());
  if (document.hidden || now === today) return;
  if (week === weekOf(today)) week = weekOf(now);
  today = now;
  draw();
});

// ---- A made-up week, for looking around ----

function examplePlan() {
  let next = { ...emptyPlan(), mission: "Build things that help people, stay healthy enough to enjoy it, and be fully present with my family." };
  for (const name of ["Myself", "Professional", "Parent", "Learner"]) next = addRole(next, name);
  const days = daysOf(week);
  const add = (title, role, day, more) => { next = addItem(next, { title, week, role: next.roles[role]?.id ?? null, day: days[day] ?? null, ...more }); };
  add("Three morning runs", 0, 0, { rock: true, done: true });
  add("Draft the product plan", 1, 1, { rock: true, done: true });
  add("One-to-one with each teammate", 1, 3, { rock: true });
  add("Day out with the kids", 2, 5, { rock: true });
  add("Finish the Git course", 3, 2, { rock: true, done: true });
  add("Write about what I learned", 3, null, { rock: true });
  add("Fix the billing error", 1, 0, { urgent: true, important: true, done: true });
  add("Pay the electricity bill", null, 4, { urgent: true, important: true });
  add("Reply to the vendor survey", null, 2, { urgent: true, important: false });
  add("Tidy old bookmarks", null, null, { urgent: false, important: false });
  add("Book the dentist", null, 3);
  for (const [day, parts] of [[0, ["physical", "mental"]], [1, ["mental", "social"]], [2, ["physical", "spiritual"]]]) {
    for (const part of parts) next = toggleRenewal(next, days[day], part);
  }
  return next;
}

draw();
