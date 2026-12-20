const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const { meetings, markers, calendarFile, topicFor } = require("../calendar.js");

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

test("download contains exactly the same meetings and Chicago local times", () => {
  const ics = calendarFile(new Date("2026-12-19T00:00:00Z"));
  const starts = [...ics.matchAll(/^DTSTART;TZID=America\/Chicago:(\d{8})T100500\r$/gm)].map(match => match[1]);
  assert.deepEqual(starts, meetings.map(date => date.replace(/-/g, "")));
  assert.equal((ics.match(/^DTEND;TZID=America\/Chicago:\d{8}T113500\r$/gm) || []).length, 28);
  assert.equal((ics.match(/^LOCATION:2PKR 2R\r$/gm) || []).length, 28);
  assert.match(ics, /BEGIN:VTIMEZONE\r\nTZID:America\/Chicago/);
  const unfolded = ics.replace(/\r\n /g, "");
  assert.equal((unfolded.match(/DESCRIPTION:2024 syllabus suggestion \(not a confirmed Fall 2026 topic\):/g) || []).length, 28);
  assert.match(unfolded, /Coordinates\\, vectors and trigonometry/);
  assert.ok(ics.split("\r\n").every(line => Buffer.byteLength(line) <= 75));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});

test("suggestions follow the older syllabus by term week, not meeting index", () => {
  assert.equal(topicFor("2026-08-25"), "Introduction to Python");
  assert.equal(topicFor("2026-08-27"), "Introduction to Python");
  assert.equal(topicFor("2026-09-01"), "Introduction to Processing");
  assert.equal(topicFor("2026-12-03"), "Review and Maya scripting");
  assert.ok(meetings.every(date => topicFor(date)));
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
    ["calendar-grid", "calendar-month", "calendar-previous", "calendar-next", "calendar-download"]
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
  assert.match(cell("2026-08-25").children.at(-1).children[0].textContent, /Suggested topic: Introduction to Python/);
  next.click();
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
