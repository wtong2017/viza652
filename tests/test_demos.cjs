const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

const names = ["sorting", "polygon", "transform", "drawing", "orbit", "blobs", "curve", "procedural", "color", "filter"];

test("all ten p5 sketches render, resize, and expose accessible keyboard controls", async () => {
  const html = readFileSync(require.resolve("../index.html"), "utf8");
  assert.equal((html.match(/<div class="demo-canvas" id="demo-/g) || []).length, 10);
  assert.match(html, /p5\.js\/1\.7\.0\/p5\.min\.js[\s\S]*src="demos\.js"/);
  assert.doesNotMatch(html, /<svg id="demo-/);

  class Element {
    constructor(id, value = "") {
      this.id = id;
      this.value = String(value);
      this.min = "0";
      this.max = "360";
      this.step = "1";
      this.style = {};
      this.attributes = {};
      this.listeners = {};
      this.clientWidth = 300;
    }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    addEventListener(type, handler) { this.listeners[type] = handler; }
    dispatchEvent(event) { this.listeners[event.type]?.(event); }
    closest() { return this.card; }
    querySelector(selector) { return selector === 'input[type="range"]' ? this.control : selector === "output" ? this.output : this.hint; }
  }

  const controls = Object.fromEntries(names.map(name => [name, new Element(`${name}-control`, {
    sorting: 0, polygon: 5, transform: 30, drawing: 8, orbit: 45, blobs: 80,
    curve: 90, procedural: 45, color: 0, filter: 50
  }[name])]));
  const hosts = Object.fromEntries(names.map(name => {
    const host = new Element(`demo-${name}`);
    const card = new Element(`${name}-card`);
    card.control = controls[name];
    card.output = new Element(`${name}-value`);
    card.hint = new Element(`${name}-hint`);
    host.card = card;
    return [host.id, host];
  }));
  const instances = [];
  class P5 {
    constructor(sketch) {
      Object.assign(this, {
        CENTER: "center", CLOSE: "close", HSB: "hsb", RGB: "rgb", ROUND: "round",
        HALF_PI: Math.PI / 2, TWO_PI: Math.PI * 2, LEFT_ARROW: 37, RIGHT_ARROW: 39,
        UP_ARROW: 38, DOWN_ARROW: 40, width: 0, height: 0, looping: false,
        canvas: new Element("canvas"),
        pixelDensity() {}, noLoop() { this.looping = false; }, loop() { this.looping = true; },
        redraw() { this.draw?.(); }, frameRate() {}, push() {}, pop() {}, scale() {},
        background() {}, translate() {}, rotate() {}, fill() {}, noFill() {}, stroke() {},
        noStroke() {}, strokeWeight() {}, strokeCap() {}, rect() {}, rectMode() {},
        circle() {}, ellipse() {}, line() {}, beginShape() {}, vertex() {}, curveVertex() {},
        endShape() {}, bezier() {}, point() {}, text() {}, textAlign() {}, textSize() {},
        colorMode() {}, image() {},
        radians: degrees => degrees * Math.PI / 180,
        constrain: (value, low, high) => Math.max(low, Math.min(high, value)),
        lerp: (start, end, amount) => start + (end - start) * amount,
        createCanvas(width, height) {
          this.width = width;
          this.height = height;
          this.canvas.width = width;
          this.canvas.height = height;
          return { elt: this.canvas };
        },
        resizeCanvas(width, height) {
          this.width = width;
          this.height = height;
          this.canvas.width = width;
          this.canvas.height = height;
        },
        createImage(width, height) {
          return { width, height, pixels: new Uint8ClampedArray(width * height * 4), loadPixels() {}, updatePixels() {} };
        }
      });
      instances.push(this);
      sketch(this);
      this.setup();
    }
  }
  class Observer {
    constructor(callback) { this.callback = callback; }
    observe(host) { queueMicrotask(() => this.callback([{ isIntersecting: true, target: host }])); }
    disconnect() {}
  }
  const document = {
    activeElement: null,
    getElementById(id) { return hosts[id]; }
  };
  const window = {
    p5: P5,
    matchMedia: () => ({ matches: true }),
    IntersectionObserver: Observer
  };

  vm.runInNewContext(readFileSync(require.resolve("../demos.js"), "utf8"), { document, window, Event, Math, Number, String, Error });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(instances.length, 10);

  for (const [index, name] of names.entries()) {
    const p = instances[index];
    const host = hosts[`demo-${name}`];
    assert.ok(p.canvas.attributes["aria-label"], name);
    assert.equal(p.canvas.attributes.role, "img", name);
    assert.equal(p.canvas.attributes.tabindex, "0", name);
    assert.equal(p.canvas.attributes["aria-describedby"], `${name}-hint`, name);
    assert.equal(p.width, 300, name);
    assert.ok(controls[name].value, name);

    host.clientWidth = 400;
    p.windowResized();
    assert.equal(p.width, 400, `${name} resize`);

    if (name !== "drawing") {
      const current = Number(controls[name].value);
      controls[name].value = String(Math.min(Number(controls[name].max), current + 1));
      controls[name].dispatchEvent(new Event("input"));
      assert.equal(p.width, 400, `${name} redraw`);
    }
  }

  const drawing = instances[names.indexOf("drawing")];
  drawing.mouseX = 120;
  drawing.mouseY = 80;
  drawing.mousePressed();
  drawing.mouseX = 130;
  drawing.mouseDragged();
  document.activeElement = drawing.canvas;
  drawing.key = "Enter";
  drawing.keyPressed();

  const polygonIndex = names.indexOf("polygon");
  const polygon = instances[polygonIndex];
  const oldSides = Number(controls.polygon.value);
  document.activeElement = polygon.canvas;
  polygon.keyCode = polygon.RIGHT_ARROW;
  polygon.keyPressed();
  assert.equal(Number(controls.polygon.value), oldSides + 1);

  const orbit = instances[names.indexOf("orbit")];
  document.activeElement = orbit.canvas;
  const wasRunning = orbit.looping;
  assert.equal(wasRunning, false, "reduced-motion preference pauses automatic animation");
  orbit.key = " ";
  orbit.keyPressed();
  assert.notEqual(orbit.looping, wasRunning);
});
