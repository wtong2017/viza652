const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

test("each illustration initializes and responds to its keyboard-compatible slider", () => {
  class Element {
    constructor(value) { this.value = value; this.children = []; this.attributes = {}; this.listeners = {}; this.disabled = true; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    append(child) { this.children.push(child); }
    replaceChildren() { this.children = []; }
    addEventListener(type, handler) { this.listeners[type] = handler; }
  }
  const defaults = { sorting: 0, polygon: 5, transform: 30, drawing: 60, orbit: 45, blobs: 80, curve: 90, procedural: 45, color: 0, filter: 50 };
  const elements = {};
  for (const [name, value] of Object.entries(defaults)) {
    elements[`demo-${name}`] = new Element();
    elements[`${name}-control`] = new Element(value);
    elements[`${name}-value`] = new Element();
  }
  const document = { getElementById: id => elements[id], createElementNS: () => new Element() };
  vm.runInNewContext(readFileSync(require.resolve("../demos.js"), "utf8"), { document });
  for (const name of Object.keys(defaults)) {
    const svg = elements[`demo-${name}`];
    const control = elements[`${name}-control`];
    const output = elements[`${name}-value`];
    assert.equal(control.disabled, false, name);
    assert.ok(svg.children.length > 0, name);
    const before = JSON.stringify(svg.children.map(element => element.attributes));
    const previousOutput = output.textContent;
    control.value = name === "sorting" ? 1 : Number(control.value) + (name === "blobs" ? 6 : 1);
    control.listeners.input();
    assert.notEqual(JSON.stringify(svg.children.map(element => element.attributes)), before, name);
    assert.notEqual(output.textContent, previousOutput, name);
  }
});
