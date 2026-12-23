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
  focus() {}
  closest() { return this.card; }
  querySelector(selector) { return this.card?.querySelector(selector) || null; }
  querySelectorAll(selector) { return this.card?.querySelectorAll(selector) || []; }
}

function createHarness(reducedMotion = true, autoObserve = true, screen = { width: 1600, height: 900 }) {
  const allElements = new Map();
  const hosts = new Map();
  const cards = new Map();
  const ranges = {
    transform: ["transform-control", 40, 0, 40],
    procedural: ["procedural-control", 40, 0, 40],
    color: ["color-control", 0, 0, 50],
    filter: ["filter-control", 4, 1, 4],
  };
  const instanceList = [];
  const imagePaths = [];
  const extraSelects = {
    polygon: { "polygon-mode": "1" },
    procedural: { "procedural-points": "5" },
  };
  const modeButtons = ["sketch", "rect", "circle", "text"].map(value => ["demoMode", value]);
  const actions = {
    polygon: ["add-polygon", "reset-polygons"],
    blobs: ["replay-blobs"],
    orbit: ["add-star", "toggle-motion"],
    curve: ["add-example-curve", "reset-curve"],
  };
  const values = {
    polygon: "5", transform: "40", blobs: "0",
    procedural: "40", color: "0", filter: "4",
  };

  for (const name of demoNames) {
    const host = new Element(`demo-${name}`);
    const card = new Element(`${name}-card`);
    host.card = card;
    host.dataset.aspect = name === "sorting" ? "screen" : ["transform", "blobs", "procedural"].includes(name) ? "square"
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
    if (name === "sorting") {
      const input = new Element("sorting-sizes", "2 1");
      input.type = "text";
      controls.set(input.id, input);
      allElements.set(input.id, input);
      outputs.set("sorting-status", new Element("sorting-status"));
    }
    if (name === "polygon") {
      const input = new Element("polygon-sides", "5");
      input.type = "text";
      controls.set(input.id, input);
      allElements.set(input.id, input);
      outputs.set("polygon-status", new Element("polygon-status"));
    }
    Object.entries(extraSelects[name] || {}).forEach(([id, value]) => {
      const select = new Element(id, value);
      select.type = "select";
      selects.set(id, select);
      allElements.set(id, select);
    });
    if (name === "drawing") {
      const input = new Element("drawing-text");
      input.type = "text";
      controls.set(input.id, input);
      allElements.set(input.id, input);
      outputs.set("drawing-color-status", new Element("drawing-color-status"));
      modeButtons.forEach(([key, value]) => {
        const button = new Element(`mode-${value}`);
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
      if (selector === 'input[type="range"]') return [...controls.values()].find(control => control.type === "range") || null;
      return null;
    };
    card.querySelectorAll = selector => {
      if (selector === 'input[type="range"]') return [...controls.values()].filter(control => control.type === "range");
      if (selector === "select") return [...selects.values()];
      if (selector === 'input[type="range"], input[type="text"], input[type="number"], select') return [...controls.values(), ...selects.values()];
      if (selector === "button[data-demo-mode]") return buttons.filter(button => button.dataset.demoMode);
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
        ENTER: 13, RETURN: 13, BACKSPACE: 8, DELETE: 46,
        width: 0, height: 0, looping: false, key: "", keyCode: 0,
        mouseX: 0, mouseY: 0, rectCalls: 0, vertexCalls: 0, lineCalls: 0,
        rects: [], vertices: [], strokes: [], fills: [], imageChecksums: [], redrawCalls: 0, graphics: [],
        translateCalls: 0, rotateCalls: 0, circleCalls: 0,
        textCalls: 0, imageCalls: 0, canvas: new Element("canvas"),
        pixelDensity() {}, noSmooth() {}, noLoop() { this.looping = false; },
        loop() { this.looping = true; }, frameRate() {},
        redraw() { this.redrawCalls += 1; this.draw?.(); }, push() {}, pop() {}, scale() {},
        background() {}, translate() { this.translateCalls += 1; },
        rotate() { this.rotateCalls += 1; }, fill(...args) { this.fills.push(args); }, noFill() {},
        stroke(...args) { this.strokes.push(args); }, noStroke() {}, strokeWeight() {}, strokeCap() {},
        rect(...args) { this.rectCalls += 1; this.rects.push(args); }, rectMode() {}, circle() { this.circleCalls += 1; },
        ellipse() {}, line() { this.lineCalls += 1; }, beginShape() {},
        vertex(...args) { this.vertexCalls += 1; this.vertices.push(args); }, curveVertex() {}, endShape() {},
        bezier() {}, point() {}, text() { this.textCalls += 1; },
        textAlign() {}, textSize() {}, colorMode() {},
        image(image) {
          this.imageCalls += 1;
          this.imageChecksums.push(image.pixels.reduce((sum, value) => (sum + value) % 1000000007, 0));
        },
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
        createGraphics() {
          const graphics = {
            pixels: [], rects: [], circles: [], lines: [], texts: [], strokes: [], fills: [], clears: 0,
            pixelDensity() {}, clear() { this.clears += 1; }, push() {}, pop() {},
            stroke(color) { this.strokes.push(color); }, strokeWeight() {}, noStroke() {}, noFill() {},
            fill(color) { this.fills.push(color); }, textSize() {},
            rect(...args) { this.rects.push(args); }, circle(...args) { this.circles.push(args); },
            line(...args) { this.lines.push(args); }, text(...args) { this.texts.push(args); },
          };
          this.graphics.push(graphics);
          return graphics;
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
    observe(host) {
      if (autoObserve) queueMicrotask(() => this.callback([{ isIntersecting: true, target: host }]));
    }
    disconnect() {}
  }
  const document = {
    activeElement: null,
    getElementById(id) { return allElements.get(id) || hosts.get(id); },
  };
  const window = {
    p5: P5,
    screen,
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
  assert.match(html, /p5\.js\/1\.7\.0\/p5\.min\.js[\s\S]*src="demos\.js\?v=canvas-palette"/);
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

  await test("range controls update their labels and drawing, including canvas keyboard control", async () => {
    const { instances, controls, cards, document } = await createHarness();
    const setRange = (name, value) => {
      const control = controls.get(`${name}-control`);
      control.value = String(value);
      control.dispatchEvent(new Event("input"));
      return cards.get(name).querySelector(`output[for="${name}-control"]`).textContent;
    };

    const transform = instances[2];
    setRange("transform", 0);
    const transformVertices = transform.vertexCalls;
    assert.equal(setRange("transform", 40), "40 / 40");
    assert.equal(transform.vertexCalls - transformVertices, 400);

    const procedural = instances[7];
    setRange("procedural", 0);
    const proceduralVertices = procedural.vertexCalls;
    assert.equal(setRange("procedural", 40), "40 / 40");
    assert.equal(procedural.vertexCalls - proceduralVertices, 400);

    const color = instances[8];
    setRange("color", 0);
    const firstWheel = color.imageChecksums.at(-1);
    assert.equal(setRange("color", 50), "50 / 50");
    assert.notEqual(color.imageChecksums.at(-1), firstWheel);
    setRange("color", 40);
    const lateWheel = color.imageChecksums.at(-1);
    setRange("color", 49);
    assert.notEqual(color.imageChecksums.at(-1), lateWheel, "the last part of the color range also changes the image");

    const filter = instances[9];
    setRange("filter", 1);
    const filterImages = filter.imageCalls;
    assert.equal(setRange("filter", 4), "4 / 4");
    assert.equal(filter.imageCalls - filterImages, 4);
    setRange("filter", 2);
    document.activeElement = filter.canvas;
    filter.keyCode = filter.RIGHT_ARROW;
    filter.keyPressed();
    assert.equal(controls.get("filter-control").value, "3");
    assert.equal(cards.get("filter").output.textContent, "3 / 4");
    assert.equal(filter.looping, false);

    const animated = await createHarness(false);
    assert.ok(Number(animated.controls.get("color-control").value) > 0, "color transition advances automatically");
    const animatedColor = animated.instances[8];
    animated.controls.get("color-control").value = "24";
    animated.controls.get("color-control").dispatchEvent(new Event("input"));
    assert.equal(animatedColor.looping, false, "manual adjustment pauses color animation");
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
  drawing.mousePressed({ target: drawing.canvas });
  drawing.mouseX = 135;
  drawing.mouseY = 90;
  drawing.mouseDragged();
  drawing.mouseReleased();
  drawing.draw();
  assert.ok(drawing.graphics[0].rects.length > 0, "drawing app creates a rectangle by pointer");
  drawing.key = "t";
  drawing.keyPressed();
  drawing.mouseX = 120;
  drawing.mouseY = 65;
  drawing.mousePressed({ target: drawing.canvas });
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
  orbit.mousePressed({ target: orbit.canvas });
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
  blobs.mousePressed({ target: blobs.canvas });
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

test("a control changed before its lazy canvas mounts retains its value", async () => {
  const harness = await createHarness(false, false);
  assert.equal(harness.instances.length, 0);
  const control = harness.controls.get("filter-control");
  control.value = "3";
  control.dispatchEvent(new Event("input"));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(harness.instances.length, 1);
  assert.equal(control.value, "3");
  assert.equal(harness.cards.get("filter").output.textContent, "3 / 4");
  assert.equal(harness.instances[0].looping, false);
  const sizes = harness.controls.get("sorting-sizes");
  sizes.value = "5 3";
  sizes.dispatchEvent(new Event("input"));
  assert.equal(harness.cards.get("sorting").querySelector("#sorting-status").textContent, "Sizes, left to right: 3, 5.");
});

test("square inputs produce ordered, evenly spaced squares on a centered baseline", async () => {
  const harness = await createHarness();
  const p = harness.instances[0];
  const input = harness.controls.get("sorting-sizes");
  const status = harness.cards.get("sorting").querySelector("#sorting-status");
  const check = (text, sizes) => {
    input.value = text;
    const start = p.rects.length;
    input.dispatchEvent(new Event("input"));
    const squares = p.rects.slice(start);
    assert.equal(squares.length, sizes.length);
    const height = 300 * 900 / 1600;
    const unit = height / 10;
    const gap = (300 - sizes.reduce((sum, size) => sum + size, 0) * unit) / (sizes.length + 1);
    let x = gap;
    for (let i = 0; i < sizes.length; i += 1) {
      const [left, top, width, squareHeight] = squares[i];
      assert.ok(Math.abs(left - x) < 1e-8);
      assert.ok(Math.abs(width - sizes[i] * unit) < 1e-8);
      assert.equal(width, squareHeight);
      assert.ok(Math.abs(top + width - (height + sizes.at(-1) * unit) / 2) < 1e-8);
      x += width + gap;
    }
    assert.ok(Math.abs(300 - x) < 1e-8);
    assert.equal(status.textContent, `Sizes, left to right: ${sizes.join(", ")}.`);
  };
  check("5 3", [3, 5]);
  check("5 2 3", [2, 3, 5]);
  check("2 2", [2, 2]);
  for (const text of ["", "1", "1 2 3 4", "1 -2", "1 nope", "10 10", "11 1"]) {
    const count = p.rects.length;
    input.value = text;
    input.dispatchEvent(new Event("input"));
    assert.equal(p.rects.length, count, text);
    assert.match(status.textContent, /Enter|fit/);
  }
  const portrait = await createHarness(true, true, { width: 390, height: 844 });
  const portraitInput = portrait.controls.get("sorting-sizes");
  portraitInput.value = "5 3";
  portraitInput.dispatchEvent(new Event("input"));
  assert.match(portrait.cards.get("sorting").querySelector("#sorting-status").textContent, /fit/);
  portraitInput.value = "2 1";
  portraitInput.dispatchEvent(new Event("input"));
  assert.equal(portrait.cards.get("sorting").querySelector("#sorting-status").textContent, "Sizes, left to right: 1, 2.");
});

test("regular polygons use the specified circle, flat-bottom option and negative sentinel", async () => {
  const harness = await createHarness();
  const p = harness.instances[1];
  const card = harness.cards.get("polygon");
  const input = harness.controls.get("polygon-sides");
  const add = card.querySelector('[data-demo-action="add-polygon"]');
  const reset = card.querySelector('[data-demo-action="reset-polygons"]');
  const mode = harness.controls.get("polygon-mode");
  const status = card.querySelector("#polygon-status");
  assert.equal(p.vertices.length, 0, "starts without polygons");
  input.value = "3";
  add.click();
  const triangle = p.vertices.slice(-3);
  assert.ok(Math.abs(triangle[0][0] - 150) < 1e-8);
  assert.ok(Math.abs(triangle[0][1] - 285) < 1e-8);
  for (const [x, y] of triangle) assert.ok(Math.abs(Math.hypot(x - 150, y - 150) - 135) < 1e-8);
  const firstColor = p.strokes.at(-1);
  mode.value = "2";
  mode.dispatchEvent(new Event("change"));
  input.value = "5";
  let prevented = false;
  input.dispatchEvent({ type: "keydown", key: "Enter", preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  const pentagon = p.vertices.slice(-5);
  assert.ok(Math.abs(pentagon[0][1] - pentagon[1][1]) < 1e-8, "bottom edge is horizontal");
  assert.ok(pentagon[0][1] > 150);
  assert.notDeepEqual(p.strokes.at(-1), firstColor, "colors remain distinct even if random repeats");
  assert.equal(status.textContent, "Added 1 polygon: 5.");
  input.value = "6 -1";
  add.click();
  assert.equal(add.disabled, true);
  assert.match(status.textContent, /Finished/);
  assert.match(status.textContent, /adding 1 polygon/);
  input.value = "8";
  add.click();
  assert.equal(add.disabled, true, "the negative sentinel finishes input");
  reset.click();
  assert.equal(add.disabled, false);
  input.value = "2";
  add.click();
  assert.match(status.textContent, /3 to 10000/);
});

test("procedural stars vary scale, rotation, translation and scale-based color", async () => {
  const harness = await createHarness();
  const p = harness.instances[2];
  const control = harness.controls.get("transform-control");
  control.value = "0";
  control.dispatchEvent(new Event("input"));
  const vertices = p.vertices.length;
  const fills = p.fills.length;
  control.value = "40";
  control.dispatchEvent(new Event("input"));
  const points = p.vertices.slice(vertices);
  const colors = p.fills.slice(fills);
  assert.equal(points.length, 400);
  assert.equal(colors.length, 40);
  assert.deepEqual(colors[0], [0.3 * 255, 0.5 * 255, 0.8 * 255]);
  for (let i = 0; i < 3; i += 1) assert.ok(Math.abs(colors[39][i] - [0.9 * 255, 0.7 * 255, 0.2 * 255][i]) < 1e-8);
  assert.ok(Math.abs(points[0][0] - 105) < 1e-8);
  assert.ok(Math.abs(points[0][1] - 136.5) < 1e-8);
  assert.notDeepEqual(points.slice(0, 10), points.slice(-10));
});

test("drawing modes preview and commit shapes and text using separate layers", async () => {
  const { instances, cards, controls, document } = await createHarness();
  const p = instances[3];
  const card = cards.get("drawing");
  const [drawing, preview] = p.graphics;
  const status = card.querySelector("#drawing-color-status");
  const selectColor = index => {
    p.mouseX = 270; p.mouseY = 12 + index * 30;
    p.mousePressed({ target: p.canvas });
    p.mouseReleased();
  };
  const mode = name => card.querySelectorAll("button[data-demo-mode]").find(button => button.dataset.demoMode === name).click();
  const gesture = (x, y, endX, endY) => {
    p.mouseX = x; p.mouseY = y;
    p.mousePressed({ target: p.canvas });
    p.mouseX = endX; p.mouseY = endY;
    p.mouseDragged();
  };
  gesture(20, 40, 50, 60);
  assert.deepEqual(preview.lines.at(-1), [20, 40, 50, 60]);
  assert.equal(drawing.lines.length, 0);
  p.mouseReleased();
  assert.deepEqual(drawing.lines.at(-1), [20, 40, 50, 60]);
  assert.equal(drawing.strokes.at(-1), "#000000");
  mode("rect");
  selectColor(0);
  assert.equal(status.textContent, "Drawing color: red.");
  gesture(30, 50, 60, 80);
  assert.deepEqual(preview.rects.at(-1), [30, 50, 30, 30]);
  assert.equal(preview.fills.at(-1), "#ff0000");
  p.mouseReleased();
  assert.deepEqual(drawing.rects.at(-1), [30, 50, 30, 30]);
  assert.equal(drawing.fills.at(-1), "#ff0000", "shape retains its start color");
  const before = drawing.rects.length;
  selectColor(1);
  assert.equal(drawing.rects.length, before, "palette clicks do not create shapes");
  mode("circle");
  gesture(50, 60, 80, 100);
  assert.deepEqual(preview.circles.at(-1), [50, 60, 100]);
  p.mouseReleased();
  assert.deepEqual(drawing.circles.at(-1), [50, 60, 100]);
  assert.equal(drawing.fills.at(-1), "#00ff00");
  mode("text");
  selectColor(2);
  p.mouseX = 70; p.mouseY = 90;
  p.mousePressed({ target: p.canvas });
  p.mouseReleased();
  const input = controls.get("drawing-text");
  assert.equal(input.disabled, false);
  input.value = "start";
  input.dispatchEvent(new Event("input"));
  assert.deepEqual(preview.texts.at(-1), ["start", 70, 90]);
  input.value = "star";
  input.dispatchEvent(new Event("input"));
  let prevented = false;
  input.dispatchEvent({ type: "keydown", key: "Enter", preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.deepEqual(drawing.texts.at(-1), ["star", 70, 90]);
  assert.equal(drawing.fills.at(-1), "#0000ff");
  assert.equal(input.disabled, true);
  document.activeElement = p.canvas;
  p.key = "4"; p.keyCode = 52;
  p.keyPressed({});
  assert.equal(status.textContent, "Drawing color: black.");
  p.key = "r"; p.keyCode = 82;
  p.keyPressed({});
  assert.equal(card.querySelectorAll("button[data-demo-mode]").find(button => button.dataset.demoMode === "rect").attributes["aria-pressed"], "true");
});

test("canvas pointer handlers never cancel slider or other canvas interactions", async () => {
  const { instances, controls } = await createHarness();
  const drawing = instances[3];
  const orbit = instances[4];
  const blobs = instances[5];
  const slider = controls.get("transform-control");
  for (const p of instances) {
    assert.equal(p.mousePressed({ target: slider }), true, "slider presses retain native behavior");
    assert.equal(p.mouseDragged(), true, "slider drags retain native behavior");
    assert.equal(p.mouseReleased(), true, "slider releases retain native behavior");
  }
  assert.equal(orbit.mousePressed({ target: drawing.canvas }), true, "other canvases do not activate this sketch");
  assert.equal(blobs.mousePressed({ target: drawing.canvas }), true, "other canvases do not replay this sketch");
  drawing.mouseX = 25;
  drawing.mouseY = 25;
  assert.equal(drawing.mousePressed({ target: drawing.canvas }), false);
  drawing.mouseX = 50;
  assert.equal(drawing.mouseDragged(), false, "drag remains active outside the canvas");
  assert.equal(drawing.mouseReleased(), false);
  assert.equal(drawing.mouseDragged(), true, "release ends the active drag");
});
