const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

const demoNames = [
  "sorting", "polygon", "transform", "drawing", "orbit",
  "blobs", "curve", "procedural", "color", "filter",
];

class Element {
  constructor(id, value = "") {
    this.id = id;
    this.value = String(value);
    this.min = "0";
    this.max = "360";
    this.step = "1";
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.clientWidth = 300;
    this.textContent = "";
    this.card = null;
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(type, handler) {
    (this.listeners[type] ||= []).push(handler);
  }
  dispatchEvent(event) { (this.listeners[event.type] || []).forEach(handler => handler(event)); }
  click() { this.dispatchEvent({ type: "click" }); }
  closest() { return this.card; }
  querySelector(selector) { return this.card?.querySelector(selector) || null; }
  querySelectorAll(selector) { return this.card?.querySelectorAll(selector) || []; }
}

function createHarness(reducedMotion = true) {
  const allElements = new Map();
  const hosts = new Map();
  const cards = new Map();
  const ranges = {
    sorting: ["sorting-control", 0, 10, 0],
    polygon: ["polygon-control", 5, 3, 12],
    transform: ["transform-control", 40, 0, 40],
    procedural: ["procedural-control", 40, 0, 40],
    color: ["color-control", 0, 0, 50],
    filter: ["filter-control", 4, 1, 4],
  };
  const instanceList = [];
  const imagePaths = [];
  const extraSelects = {
    polygon: { "polygon-mode": "1", "polygon-colors": "random" },
    procedural: { "procedural-points": "5" },
  };
  const modeButtons = ["sketch", "rect", "circle", "text"].map(value => ["demoMode", value]);
  const colorButtons = ["red", "green", "blue", "black"].map(value => ["demoColor", value]);
  const actions = {
    polygon: ["add-polygon"],
    blobs: ["replay-blobs"],
    orbit: ["add-star", "toggle-motion"],
    curve: ["add-example-curve", "reset-curve"],
  };
  const values = {
    sorting: "0", polygon: "5", transform: "40", blobs: "0",
    procedural: "40", color: "0", filter: "4",
  };

  for (const name of demoNames) {
    const host = new Element(`demo-${name}`);
    const card = new Element(`${name}-card`);
    host.card = card;
    host.dataset.aspect = ["transform", "blobs", "procedural"].includes(name) ? "square"
      : name === "filter" ? "wide" : "";
    hosts.set(host.id, host);
    cards.set(name, card);
    allElements.set(host.id, host);
    const controls = new Map();
    const outputs = new Map();
    const selects = new Map();
    const buttons = [];

    if (ranges[name]) {
      const [id, value, min, max] = ranges[name];
      const control = new Element(id, value);
      control.min = String(min);
      control.max = String(max);
      control.type = "range";
      controls.set(id, control);
      allElements.set(id, control);
      const output = new Element(`${name}-value`);
      output.htmlFor = id;
      outputs.set(id, output);
      outputs.set(output.id, output);
    }
    if (name === "blobs") {
      const output = new Element("blobs-value");
      outputs.set("blobs-value", output);
    }
    Object.entries(extraSelects[name] || {}).forEach(([id, value]) => {
      const select = new Element(id, value);
      select.type = "select";
      selects.set(id, select);
      allElements.set(id, select);
    });
    if (name === "drawing") {
      modeButtons.forEach(([key, value]) => {
        const button = new Element(`mode-${value}`);
        button.dataset[key] = value;
        buttons.push(button);
      });
      colorButtons.forEach(([key, value]) => {
        const button = new Element(`color-${value}`);
        button.dataset[key] = value;
        buttons.push(button);
      });
    }
    (actions[name] || []).forEach(value => {
      const button = new Element(`action-${value}`);
      button.dataset.demoAction = value;
      button.setAttribute("aria-pressed", "false");
      buttons.push(button);
    });
    card.querySelector = selector => {
      const idMatch = selector.match(/^#(.+)$/);
      if (idMatch) return controls.get(idMatch[1]) || selects.get(idMatch[1]) || outputs.get(idMatch[1]) || null;
      const outputMatch = selector.match(/^output\[for="(.+)"\]$/);
      if (outputMatch) return outputs.get(outputMatch[1]) || null;
      const actionMatch = selector.match(/^\[data-demo-action="(.+)"\]$/);
      if (actionMatch) return buttons.find(button => button.dataset.demoAction === actionMatch[1]) || null;
      if (selector === 'input[type="range"]') return controls.values().next().value || null;
      return null;
    };
    card.querySelectorAll = selector => {
      if (selector === 'input[type="range"]') return [...controls.values()];
      if (selector === "select") return [...selects.values()];
      if (selector === 'input[type="range"], select') return [...controls.values(), ...selects.values()];
      if (selector === "button[data-demo-mode]") return buttons.filter(button => button.dataset.demoMode);
      if (selector === "button[data-demo-color]") return buttons.filter(button => button.dataset.demoColor);
      if (selector === "button[data-demo-action]") return buttons.filter(button => button.dataset.demoAction);
      return [];
    };
    card.control = controls.values().next().value;
    card.output = outputs.values().next().value;
    card.hint = new Element(`${name}-hint`);
  }

  class P5 {
    constructor(sketch, host) {
      instanceList.push(this);
      Object.assign(this, {
        CENTER: "center", CLOSE: "close", HSB: "hsb", RGB: "rgb",
        LEFT: "left", RIGHT: "right", TOP: "top", BASELINE: "baseline",
        LEFT_ARROW: 37, UP_ARROW: 38, RIGHT_ARROW: 39, DOWN_ARROW: 40,
        ENTER: 13, RETURN: 13, BACKSPACE: 8,
        width: 0, height: 0, looping: false, key: "", keyCode: 0,
        mouseX: 0, mouseY: 0, rectCalls: 0, vertexCalls: 0, lineCalls: 0,
        translateCalls: 0, rotateCalls: 0, circleCalls: 0,
        textCalls: 0, imageCalls: 0, canvas: new Element("canvas"),
        pixelDensity() {}, noSmooth() {}, noLoop() { this.looping = false; },
        loop() { this.looping = true; }, frameRate() {},
        redraw() { this.draw?.(); }, push() {}, pop() {}, scale() {},
        background() {}, translate() { this.translateCalls += 1; },
        rotate() { this.rotateCalls += 1; }, fill() {}, noFill() {},
        stroke() {}, noStroke() {}, strokeWeight() {}, strokeCap() {},
        rect() { this.rectCalls += 1; }, rectMode() {}, circle() { this.circleCalls += 1; },
        ellipse() {}, line() { this.lineCalls += 1; }, beginShape() {},
        vertex() { this.vertexCalls += 1; }, curveVertex() {}, endShape() {},
        bezier() {}, point() {}, text() { this.textCalls += 1; },
        textAlign() {}, textSize() {}, colorMode() {},
        image() { this.imageCalls += 1; },
        loadImage(path, onLoad) {
          imagePaths.push(path);
          const image = this.createImage(12, 8);
          image.loadPixels();
          for (let i = 0; i < image.pixels.length; i += 4) {
            image.pixels[i] = i % 256;
            image.pixels[i + 1] = (i * 3) % 256;
            image.pixels[i + 2] = (i * 7) % 256;
            image.pixels[i + 3] = 255;
          }
          image.updatePixels();
          queueMicrotask(() => onLoad(image));
          return image;
        },
        radians: degrees => degrees * Math.PI / 180,
        color: (...channels) => channels,
        lerpColor: (first, second, amount) => first.map((value, index) => value + (second[index] - value) * amount),
        random: (min = 1, max) => {
          if (max === undefined) return 0.5 * min;
          return min + (max - min) * 0.5;
        },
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
          return {
            width, height, pixels: new Uint8ClampedArray(width * height * 4),
            loadPixels() {}, updatePixels() {},
          };
        },
      });
      this.canvas.host = host;
      this.canvas.addEventListener = Element.prototype.addEventListener;
      this.canvas.listeners = {};
      sketch(this);
      this.setup();
      this.draw();
    }
  }
  class Observer {
    constructor(callback) { this.callback = callback; }
    observe(host) { queueMicrotask(() => this.callback([{ isIntersecting: true, target: host }])); }
    disconnect() {}
  }
  const document = {
    activeElement: null,
    getElementById(id) { return allElements.get(id) || hosts.get(id); },
  };
  const window = {
    p5: P5,
    matchMedia: () => ({ matches: reducedMotion }),
    IntersectionObserver: Observer,
  };
  vm.runInNewContext(readFileSync(require.resolve("../demos.js"), "utf8"), {
    document, window, Event, Math, Number, String, Error, IntersectionObserver: Observer, queueMicrotask,
  });
  return new Promise(resolve => setImmediate(() => resolve({
    hosts, cards, document, instances: instanceList, controls: allElements, ranges, imagePaths,
  })));
}

test("ten source-based p5 sketches mount, draw, resize, and expose accessible labels", async () => {
  const html = readFileSync(require.resolve("../index.html"), "utf8");
  assert.equal((html.match(/<div class="demo-canvas(?: demo-canvas-(?:square|wide))?" id="demo-/g) || []).length, 10);
  assert.match(html, /p5\.js\/1\.7\.0\/p5\.min\.js[\s\S]*src="demos\.js"/);
  assert.doesNotMatch(html, /<svg id="demo-/);
  assert.doesNotMatch(html, /\/Challenges\/Challenge/);

  const harness = await createHarness();
  const instances = harness.instances;
  assert.equal(instances.length, 10);
  instances.forEach((p, index) => {
    const name = demoNames[index];
    const host = harness.hosts.get(`demo-${name}`);
    assert.ok(p.canvas.attributes["aria-label"], name);
    assert.equal(p.canvas.attributes.role, "img", name);
    assert.equal(p.canvas.attributes.tabindex, "0", name);
    assert.equal(p.canvas.attributes["aria-describedby"], `${name}-hint`, name);
    assert.equal(p.width, 300, name);
    p.draw();
    host.clientWidth = 400;
    p.windowResized();
    assert.equal(p.width, 400, `${name} resize`);
    p.draw();
  });

  const polygon = instances[1];
  const polygonCard = harness.cards.get("polygon");
  const startVertices = polygon.vertexCalls;
  const polygonMode = harness.controls.get("polygon-mode");
  polygonMode.value = "2";
  polygonMode.dispatchEvent(new Event("change"));
  polygonCard.querySelector('[data-demo-action="add-polygon"]').click();
  polygon.draw();
  assert.ok(polygon.vertexCalls > startVertices, "polygon action draws a new regular polygon");

  const drawing = instances[3];
  const drawingCard = harness.cards.get("drawing");
  const document = harness.document;
  document.activeElement = drawing.canvas;
  drawing.key = "r";
  drawing.keyPressed();
  drawing.mouseX = 90;
  drawing.mouseY = 50;
  drawing.mousePressed();
  drawing.mouseX = 135;
  drawing.mouseY = 90;
  drawing.mouseDragged();
  drawing.mouseReleased();
  drawing.draw();
  assert.ok(drawing.rectCalls > 0, "drawing app creates a rectangle by pointer");
  drawing.key = "t";
  drawing.keyPressed();
  drawing.mouseX = 120;
  drawing.mouseY = 65;
  drawing.mousePressed();
  drawing.key = "h";
  drawing.keyPressed();
  drawing.key = "i";
  drawing.keyPressed();
  drawing.key = "Enter";
  drawing.keyCode = drawing.ENTER;
  drawing.keyPressed();
  drawing.draw();
  assert.ok(drawing.textCalls > 0, "drawing app accepts and commits text");
  assert.equal(drawingCard.querySelectorAll("button[data-demo-mode]")[3].attributes["aria-pressed"], "true");

  const orbit = instances[4];
  const orbitCard = harness.cards.get("orbit");
  assert.equal(orbit.circleCalls, 0, "orbit sketch starts with an empty star field");
  assert.equal(orbit.looping, false, "reduced-motion preference pauses automatic animation");
  orbitCard.querySelector('[data-demo-action="toggle-motion"]').click();
  assert.equal(orbit.looping, true, "orbit animation can be resumed with a button");
  orbit.mouseX = 150;
  orbit.mouseY = 90;
  orbit.mousePressed();
  orbit.draw();
  assert.equal(orbit.translateCalls, 0, "selected stars hide planets while being moved");
  orbit.mouseX = 165;
  orbit.mouseDragged();
  orbit.mouseReleased();
  orbit.draw();
  assert.ok(orbit.circleCalls > 1 && orbit.translateCalls > 0 && orbit.rotateCalls > 0,
    "released stars show planets positioned with p5 transform matrices");

  const curve = instances[6];
  harness.cards.get("curve").querySelector('[data-demo-action="add-example-curve"]').click();
  curve.draw();
  assert.ok(curve.lineCalls >= 100, "cubic curve samples the full parameter interval");
  assert.ok(instances[2].vertexCalls >= 10, "transform sketch draws an alternating-radius star");
  const blobs = instances[5];
  assert.ok(blobs.imageCalls > 0, "density sketch renders its per-pixel image");
  const blobsCard = harness.cards.get("blobs");
  assert.equal(blobsCard.querySelector("#blobs-value").textContent, "18 / 18");
  blobsCard.querySelector('[data-demo-action="replay-blobs"]').click();
  assert.equal(blobsCard.querySelector("#blobs-value").textContent, "0 / 18");
  document.activeElement = blobs.canvas;
  blobs.keyCode = blobs.ENTER;
  blobs.key = "Enter";
  blobs.keyPressed();
  assert.equal(blobsCard.querySelector("#blobs-value").textContent, "1 / 18");
  blobs.mouseX = 80;
  blobs.mouseY = 80;
  blobs.mousePressed();
  blobs.draw();
  assert.ok(blobs.imageCalls > 1, "clicking the canvas replays the growth animation");
  const color = instances[8];
  assert.ok(color.imageCalls > 0, "HSV sketch renders its pixel color wheel");
  const colorControl = harness.controls.get("color-control");
  colorControl.value = "24";
  colorControl.dispatchEvent(new Event("input"));
  assert.equal(harness.cards.get("color").querySelector('output[for="color-control"]').textContent, "24 / 50");
  assert.ok(instances[9].imageCalls >= 4, "filter panels render the shared source image and its three filter passes");
  assert.deepEqual(harness.imagePaths, ["assets/demos/small-toys.png"]);
  const filterCard = harness.cards.get("filter");
  const filterControl = harness.controls.get("filter-control");
  assert.equal(filterCard.querySelector('output[for="filter-control"]').textContent, "4 / 4");
  filterControl.value = "2";
  filterControl.dispatchEvent(new Event("input"));
  assert.equal(filterCard.querySelector('output[for="filter-control"]').textContent, "2 / 4",
    "filter stage can be inspected with the slider");

  const animatedHarness = await createHarness(false);
  const animatedBlobs = animatedHarness.instances[5];
  const animatedCard = animatedHarness.cards.get("blobs");
  assert.equal(animatedCard.querySelector("#blobs-value").textContent, "1 / 18", "threshold advances once per animation frame");
  for (let frame = 0; frame < 20; frame += 1) animatedBlobs.draw();
  assert.equal(animatedCard.querySelector("#blobs-value").textContent, "18 / 18");
  assert.equal(animatedBlobs.looping, false, "threshold animation stops at its final frame");
});
