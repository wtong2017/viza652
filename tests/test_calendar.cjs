const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const { meetings, markers, calendarFile } = require("../calendar.js");

test("meetings cover only instructional Tuesdays and Thursdays", () => {
  assert.equal(meetings.length, 28);
  assert.equal(meetings[0], "2027-01-19");
  assert.equal(meetings.at(-1), "2027-04-29");
  assert.equal(new Set(meetings).size, meetings.length);
  for (const date of meetings) {
    assert.ok([2, 4].includes(new Date(`${date}T00:00:00Z`).getUTCDay()), date);
    assert.ok(date >= "2027-01-19" && date <= "2027-05-04", date);
    assert.ok(!(date >= "2027-03-15" && date <= "2027-03-19"), date);
    assert.notEqual(date, "2027-05-04");
  }
  for (const date of ["2027-03-11", "2027-03-23", "2027-04-29"]) {
    assert.ok(meetings.includes(date), date);
  }
  assert.equal(markers.get("2027-05-04").kind, "redefined");
});

test("download contains exactly the same meetings and Chicago local times", () => {
  const ics = calendarFile(new Date("2026-12-19T00:00:00Z"));
  const starts = [...ics.matchAll(/^DTSTART;TZID=America\/Chicago:(\d{8})T100500\r$/gm)].map(match => match[1]);
  assert.deepEqual(starts, meetings.map(date => date.replace(/-/g, "")));
  assert.equal((ics.match(/^DTEND;TZID=America\/Chicago:\d{8}T113500\r$/gm) || []).length, 28);
  assert.equal((ics.match(/^LOCATION:2PKR 2R\r$/gm) || []).length, 28);
  assert.match(ics, /BEGIN:VTIMEZONE\r\nTZID:America\/Chicago/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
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
  assert.match(cell("2027-01-19").children.at(-1).textContent, /10:05–11:35/);
  next.click();
  next.click();
  assert.equal(elements["calendar-month"].textContent, "March 2027");
  assert.match(cell("2027-03-16").children.at(-1).textContent, /Spring break/);
  assert.equal(cell("2027-03-16").children.length, 2);
  assert.match(cell("2027-03-23").children.at(-1).textContent, /2PKR 2R/);
  next.click();
  next.click();
  assert.equal(next.disabled, true);
  assert.match(cell("2027-05-04").children.at(-1).textContent, /Friday schedule/);
  assert.equal(cell("2027-05-04").children.length, 2);
  previous.click();
  assert.equal(elements["calendar-month"].textContent, "April 2027");
});
