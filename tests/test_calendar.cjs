const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const { meetings, markers, topicFor } = require("../calendar.js");

test("meetings cover only instructional Tuesdays and Thursdays", () => {
  assert.equal(meetings.length, 28);
  assert.equal(meetings[0], "2026-08-25");
  assert.equal(meetings.at(-1), "2026-12-03");
  assert.equal(new Set(meetings).size, meetings.length);
  for (const date of meetings) {
    assert.ok([2, 4].includes(new Date(`${date}T00:00:00Z`).getUTCDay()), date);
    assert.ok(date >= "2026-08-24" && date <= "2026-12-03", date);
    assert.notEqual(date, "2026-11-26");
    assert.notEqual(date, "2026-12-01");
  }
  for (const date of ["2026-11-24", "2026-12-03", "2026-09-08"]) {
    assert.ok(meetings.includes(date), date);
  }
  assert.equal(markers.get("2026-12-01").kind, "redefined");
});

test("topics follow syllabus weeks rather than individual meeting indices", () => {
  assert.equal(topicFor("2026-08-25"), "Introduction to Python");
  assert.equal(topicFor("2026-08-27"), "Introduction to Python");
  assert.equal(topicFor("2026-09-01"), "Introduction to Processing");
  assert.equal(topicFor("2026-12-03"), "Review and Maya scripting");
  assert.ok(meetings.every(date => topicFor(date)));
  const source = readFileSync(require.resolve("../calendar.js"), "utf8");
  assert.doesNotMatch(source, /calendarFile|calendar-download|text\/calendar|\.ics|suggested/i);
});

test("calendar navigation renders break and redefined days without meetings", () => {
  class Element {
    constructor() {
      this.children = [];
      this.dataset = {};
      this.listeners = {};
      this.classList = { add: () => {} };
    }
    append(child) { this.children.push(child); }
    replaceChildren(child) { this.children = [child]; }
    setAttribute() {}
    addEventListener(type, handler) { this.listeners[type] = handler; }
    click() { this.listeners.click(); }
  }
  const elements = Object.fromEntries(
    ["calendar-grid", "calendar-month", "calendar-previous", "calendar-next"]
      .map(id => [id, new Element()])
  );
  const document = {
    getElementById: id => elements[id],
    createElement: () => new Element(),
    createDocumentFragment: () => new Element()
  };
  vm.runInNewContext(readFileSync(require.resolve("../calendar.js"), "utf8"), { document });
  const next = elements["calendar-next"];
  const previous = elements["calendar-previous"];
  const cell = key => elements["calendar-grid"].children[0].children
    .flatMap(row => row.children).find(item => item.dataset.date === key);
  assert.equal(previous.disabled, true);
  assert.match(cell("2026-08-25").children.at(-1).textContent, /10:05–11:35/);
  assert.equal(cell("2026-08-25").children.at(-1).children[0].textContent, "Introduction to Python");
  assert.equal(cell("2026-08-27").children.at(-1).children[0].textContent, "Introduction to Python");
  next.click();
  assert.equal(cell("2026-09-01").children.at(-1).children[0].textContent, "Introduction to Processing");
  next.click();
  next.click();
  assert.equal(elements["calendar-month"].textContent, "November 2026");
  assert.match(cell("2026-11-26").children.at(-1).textContent, /Thanksgiving/);
  assert.equal(cell("2026-11-26").children.length, 2);
  assert.match(cell("2026-11-24").children.at(-1).textContent, /2PKR 2R/);
  next.click();
  assert.equal(next.disabled, true);
  assert.match(cell("2026-12-01").children.at(-1).textContent, /Friday schedule/);
  assert.equal(cell("2026-12-01").children.length, 2);
  previous.click();
  assert.equal(elements["calendar-month"].textContent, "November 2026");
});
