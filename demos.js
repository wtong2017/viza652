(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const colors = {
    ink: [19, 28, 38],
    maroon: [80, 0, 0],
    mint: [64, 201, 162],
    amber: [240, 165, 0],
    paper: [250, 249, 246],
    blue: [45, 99, 210],
  };

  function makeDemo(id, draw, options = {}) {
    const host = document.getElementById(id);
    if (!host) return;
    const card = host.closest(".demo-card");
    const primary = options.primary ? card.querySelector(`#${options.primary}`) : null;
    let instance;
    let state;
    let mounted = false;
    const pendingControls = new Map();
    const logicalHeight = () => {
      if (host.dataset.aspect === "screen") {
        const height = 300 * window.screen.height / window.screen.width;
        host.style.aspectRatio = `${window.screen.width} / ${window.screen.height}`;
        return height;
      }
      return host.dataset.aspect === "square" ? 300
        : host.dataset.aspect === "wide" ? 200 : 180;
    };
    logicalHeight();

    const readValue = (controlId) => {
      const control = card.querySelector(`#${controlId}`);
      return control ? Number(control.value) : undefined;
    };
    const updateOutputs = () => {
      card.querySelectorAll('input[type="range"]').forEach((input) => {
        const target = card.querySelector(`output[for="${input.id}"]`);
        if (target) {
          target.textContent =
            input === primary && options.format
              ? options.format(Number(input.value), state)
              : input.value;
        }
      });
    };
    const updatePressed = (selector, dataKey, value) => {
      card.querySelectorAll(selector).forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset[dataKey] === value));
      });
    };
    const sync = () => {
      updateOutputs();
      state?.sync?.(instance, card);
    };

    const mount = () => {
      if (mounted || !window.p5) return;
      mounted = true;
      instance = new window.p5((p) => {
        p.setup = () => {
          const heightUnits = logicalHeight();
          const width = Math.max(220, Math.floor(host.clientWidth));
          const height = Math.round(width * heightUnits / 300);
          p.createCanvas(width, height);
          p.pixelDensity(1);
          p.noSmooth();
          const canvas = p.canvas;
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", options.label || "Interactive p5.js course example");
          canvas.setAttribute("aria-describedby", `${id.replace("demo-", "")}-hint`);
          canvas.setAttribute("tabindex", "0");
          canvas.style.touchAction = "none";
          state = options.setup ? options.setup(p, card, sync) : {};
          pendingControls.forEach((value, control) => {
            control.value = value;
            state?.controlChanged?.(control, p, sync);
          });
          pendingControls.clear();
          sync();
          if (state?.animated && !reducedMotion) {
            if (state.fps) p.frameRate(state.fps);
            p.loop();
          }
          else p.noLoop();
        };
        p.draw = () => {
          if (state?.background) p.background(...state.background);
          else p.background(...colors.paper);
          p.push();
          const heightUnits = logicalHeight();
          p.scale(p.width / 300, p.height / heightUnits);
          draw(p, primary ? Number(primary.value) : undefined, state, readValue);
          p.pop();
          state?.afterDraw?.(p, sync);
        };
        p.windowResized = () => {
          const heightUnits = logicalHeight();
          const width = Math.max(220, Math.floor(host.clientWidth));
          const height = Math.round(width * heightUnits / 300);
          p.resizeCanvas(width, height);
          p.redraw();
        };
        let pointerActive = false;
        const handlePointer = (callback) => {
          const result = callback?.call(state, p);
          if (result !== undefined) p.redraw();
          return result ?? true;
        };
        p.mousePressed = (event) => {
          if (event.target !== p.canvas || !state?.pointerPressed) return true;
          pointerActive = true;
          return handlePointer(state.pointerPressed);
        };
        p.mouseDragged = () => pointerActive ? handlePointer(state?.pointerDragged) : true;
        p.mouseReleased = () => {
          if (!pointerActive) return true;
          pointerActive = false;
          return handlePointer(state?.pointerReleased);
        };
        p.keyPressed = (event) => {
          if (document.activeElement !== p.canvas) return true;
          const handled = state?.keyPressed?.(p, event, sync);
          if (handled !== undefined) {
            sync();
            p.redraw();
            return handled;
          }
          if (primary && (p.keyCode === p.LEFT_ARROW || p.keyCode === p.RIGHT_ARROW)) {
            const min = Number(primary.min);
            const max = Number(primary.max);
            primary.value = String(
              Math.max(min, Math.min(max, Number(primary.value) + (p.keyCode === p.RIGHT_ARROW ? 1 : -1))),
            );
            state?.controlChanged?.(primary, p, sync);
            sync();
            p.redraw();
            return false;
          }
          return true;
        };
      }, host);
      if (state?.animated && !reducedMotion) {
        if (state.fps) instance.frameRate(state.fps);
        instance.loop();
      }
      else instance.noLoop();
      sync();
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          mount();
          observer.disconnect();
        }
      }, { rootMargin: "160px" });
      observer.observe(host);
    } else {
      mount();
    }

    card.querySelectorAll('input[type="range"], input[type="text"], input[type="number"], select').forEach((control) => {
      const handleChange = () => {
        if (state) {
          state.controlChanged?.(control, instance, sync);
        } else {
          pendingControls.set(control, control.value);
          mount();
        }
        sync();
        instance?.redraw();
      };
      control.addEventListener("input", handleChange);
      control.addEventListener("change", handleChange);
    });

    card.querySelectorAll("button[data-demo-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!state) return;
        if (state.setMode) state.setMode(button.dataset.demoMode);
        else state.mode = button.dataset.demoMode;
        updatePressed("button[data-demo-mode]", "demoMode", state.mode);
        instance?.redraw();
      });
    });
    card.querySelectorAll("button[data-demo-action]").forEach((button) => {
      button.addEventListener("click", () => {
        state?.action?.(button.dataset.demoAction, instance, sync);
        instance?.redraw();
        sync();
      });
    });
    host.addEventListener("focusin", () => instance?.redraw());
  }

  function rgbToHsv(rgb) {
    const [r, g, b] = rgb.map((value) => value / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let hue = 0;
    if (delta) {
      if (max === r) hue = 60 * (((g - b) / delta) % 6);
      else if (max === g) hue = 60 * ((b - r) / delta + 2);
      else hue = 60 * ((r - g) / delta + 4);
    }
    if (hue < 0) hue += 360;
    return [hue, max ? delta / max : 0, max];
  }

  function hsvToRgb(h, s, v) {
    const chroma = v * s;
    const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - chroma;
    let rgb;
    if (h < 60) rgb = [chroma, x, 0];
    else if (h < 120) rgb = [x, chroma, 0];
    else if (h < 180) rgb = [0, chroma, x];
    else if (h < 240) rgb = [0, x, chroma];
    else if (h < 300) rgb = [x, 0, chroma];
    else rgb = [chroma, 0, x];
    return rgb.map((channel) => Math.round((channel + m) * 255));
  }

  function starPoints(count) {
    const points = [];
    for (let i = 0; i < count * 2; i += 1) {
      const angle = (i * Math.PI) / count;
      const radius = i % 2 === 0 ? 0.9 : 0.3;
      points.push([Math.sin(angle) * radius, Math.cos(angle) * radius]);
    }
    return points;
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  makeDemo("demo-sorting", (p, _value, state) => {
    const height = 300 * window.screen.height / window.screen.width;
    const unit = height / 10;
    const input = state.input.value.trim();
    const parts = input ? input.split(/\s+/) : [];
    const sizes = parts.map(Number);
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if ((sizes.length !== 2 && sizes.length !== 3) || sizes.some(size => !Number.isFinite(size) || size <= 0)) {
      state.input.setAttribute("aria-invalid", "true");
      state.status.textContent = "Enter two or three positive sizes separated by spaces.";
      return;
    }
    if (sizes.some(size => size > 10) || total >= 300 / unit) {
      state.input.setAttribute("aria-invalid", "true");
      state.status.textContent = `Sizes must fit: each at most 10, with a total less than ${(300 / unit).toFixed(2)}.`;
      return;
    }
    state.input.setAttribute("aria-invalid", "false");
    for (let i = 1; i < sizes.length; i += 1) {
      const current = sizes[i];
      let j = i - 1;
      while (j >= 0 && sizes[j] > current) {
        sizes[j + 1] = sizes[j];
        j -= 1;
      }
      sizes[j + 1] = current;
    }
    state.status.textContent = `Sizes, left to right: ${sizes.join(", ")}.`;
    const gap = (300 - total * unit) / (sizes.length + 1);
    const baseline = (height + sizes[sizes.length - 1] * unit) / 2;
    let x = gap;
    p.noFill();
    p.stroke(...colors.amber);
    p.strokeWeight(1.5);
    sizes.forEach((size) => {
      const side = size * unit;
      p.rect(x, baseline - side, side, side);
      x += side + gap;
    });
  }, {
    label: "Squares arranged from smallest to largest on a shared baseline",
    setup: (_p, card) => ({
      input: card.querySelector("#sorting-sizes"),
      status: card.querySelector("#sorting-status"),
      background: [255],
    }),
  });

  makeDemo("demo-polygon", (p, _value, state) => {
    p.noFill();
    p.strokeWeight(2);
    state.polygons.forEach((polygon) => {
      p.stroke(polygon.color);
      p.beginShape();
      for (let point = 0; point < polygon.sides; point += 1) {
        const angle = (point * 360) / polygon.sides + polygon.offset;
        const x = 150 + Math.cos(p.radians(angle)) * 135;
        const y = 150 + Math.sin(p.radians(angle)) * 135;
        p.vertex(x, y);
      }
      p.endShape(p.CLOSE);
    });
  }, {
    label: "Centered regular polygons drawn in distinct random colors",
    setup: (p, card) => {
      card.querySelector("#polygon-sides").addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          card.querySelector('[data-demo-action="add-polygon"]').click();
        }
      });
      return {
        background: [255],
        polygons: [],
        usedColors: new Set(),
        finished: false,
        action(action) {
          const input = card.querySelector("#polygon-sides");
          const status = card.querySelector("#polygon-status");
          const add = card.querySelector('[data-demo-action="add-polygon"]');
          if (action === "reset-polygons") {
            this.polygons = [];
            this.usedColors.clear();
            this.finished = false;
            add.disabled = false;
            status.textContent = "Enter a list of side counts.";
            return;
          }
          if (action !== "add-polygon" || this.finished) return;
          const tokens = input.value.trim().split(/[\s,]+/).filter(Boolean);
          if (!tokens.length) {
            status.textContent = "Enter a list of whole numbers.";
            return;
          }
          const values = tokens.map(Number);
          if (values.some((value) => !Number.isInteger(value))) {
            status.textContent = "Every entry must be a whole number.";
            return;
          }
          let added = 0;
          for (const sides of values) {
            if (sides < 0) {
              this.finished = true;
              add.disabled = true;
              status.textContent = `Finished after adding ${added} polygon${added === 1 ? "" : "s"}. Reset to start again.`;
              return;
            }
            if (sides < 3 || sides > 10000) {
              status.textContent = `Invalid side count ${sides}. Use 3 to 10000, or a negative number to finish.`;
              return;
            }
            let colorValue = Math.floor(p.random(16777216));
            while (this.usedColors.has(colorValue)) colorValue = (colorValue + 1) % 16777216;
            this.usedColors.add(colorValue);
            this.polygons.push({
              sides,
              offset: Number(card.querySelector("#polygon-mode").value) === 1 ? 90 : 90 - 180 / sides,
              color: p.color((colorValue >> 16) & 255, (colorValue >> 8) & 255, colorValue & 255),
            });
            added += 1;
          }
          status.textContent = `Added ${added} polygon${added === 1 ? "" : "s"}: ${values.join(", ")}.`;
        },
      };
    },
  });

  const scalePoint = ([x, y], scale) => [x * scale, y * scale];
  const rotatePoint = ([x, y], angle) => {
    const radians = angle * Math.PI / 180;
    return [x * Math.cos(radians) - y * Math.sin(radians), x * Math.sin(radians) + y * Math.cos(radians)];
  };
  const translatePoint = ([x, y], [dx, dy]) => [x + dx, y + dy];
  const interpolateColor = (from, to, amount) => from.map((value, i) => value + (to[i] - value) * amount);

  makeDemo("demo-transform", (p, frameCount) => {
    const count = Math.min(frameCount, 40);
    const shape = starPoints(5);
    let scale = 0.1;
    const growth = 1 + 10 / 360;
    const maximumScale = scale * growth ** 39;
    const background = [0.3 * 255, 0.5 * 255, 0.8 * 255];
    const foreground = [0.9 * 255, 0.7 * 255, 0.2 * 255];
    for (let frame = 0; frame < count; frame += 1) {
      const angle = frame * 10;
      const radius = frame * (10 / 360);
      const offset = translatePoint(rotatePoint([radius, 0], angle), [-0.3, 0]);
      const t = Math.max(0, Math.min(1, (scale - 0.1) / (maximumScale - 0.1)));
      p.fill(...interpolateColor(background, foreground, t));
      p.stroke(...interpolateColor(background, [0, 0, 0], t));
      p.beginShape();
      shape.forEach((point) => {
        const [x, y] = translatePoint(rotatePoint(scalePoint(point, scale), angle), offset);
        p.vertex(150 + x * 150, 150 - y * 150);
      });
      p.endShape(p.CLOSE);
      scale *= growth;
    }
  }, {
    primary: "transform-control",
    label: "Forty transformed five-point star copies",
    format: (value) => `${value} / 40`,
    setup: () => ({ background: [0.3 * 255, 0.5 * 255, 0.8 * 255] }),
  });

  const drawingColors = [
    { name: "red", value: "#ff0000" },
    { name: "green", value: "#00ff00" },
    { name: "blue", value: "#0000ff" },
    { name: "black", value: "#000000" },
  ];
  const drawingPalette = { x: 265, y: 8, size: 25, gap: 5 };

  function renderDrawingItem(layer, item) {
    layer.push();
    layer.stroke(item.color);
    layer.strokeWeight(2);
    layer.noFill();
    if (item.type === "sketch") {
      for (let i = 1; i < item.points.length; i += 1) {
        layer.line(...item.points[i - 1], ...item.points[i]);
      }
    } else if (item.type === "rect") {
      layer.noStroke();
      layer.fill(item.color);
      layer.rect(item.x, item.y, item.w, item.h);
    } else if (item.type === "circle") {
      layer.noStroke();
      layer.fill(item.color);
      layer.circle(item.x, item.y, item.radius * 2);
    } else if (item.type === "text") {
      layer.noStroke();
      layer.fill(item.color);
      layer.textSize(14);
      layer.text(item.text, item.x, item.y);
    }
    layer.pop();
  }

  makeDemo("demo-drawing", (p, _value, state) => {
    p.background(255);
    p.image(state.drawing, 0, 0, 300, 180);
    p.image(state.previewLayer, 0, 0, 300, 180);
    p.push();
    p.textAlign(p.LEFT, p.CENTER);
    p.textSize(9);
    p.fill(95);
    p.noStroke();
    p.text(`Tool: ${state.mode} · Color: ${drawingColors[state.colorIndex].name}`, 8, 12);
    drawingColors.forEach((color, index) => {
      const y = drawingPalette.y + index * (drawingPalette.size + drawingPalette.gap);
      p.fill(color.value);
      p.stroke(index === state.colorIndex ? "#f0a500" : "#555555");
      p.strokeWeight(index === state.colorIndex ? 3 : 1);
      p.rect(drawingPalette.x, y, drawingPalette.size, drawingPalette.size);
    });
    p.pop();
  }, {
    label: "Interactive sketch, rectangle, circle, and text drawing canvas",
    setup: (p, card) => {
      const drawing = p.createGraphics(300, 180);
      const previewLayer = p.createGraphics(300, 180);
      drawing.pixelDensity(1);
      previewLayer.pixelDensity(1);
      const textInput = card.querySelector("#drawing-text");
      const state = {
        drawing,
        previewLayer,
        mode: "sketch",
        colorIndex: 3,
        preview: null,
        paletteGesture: false,
        refreshPreview() {
          this.previewLayer.clear();
          if (this.preview) renderDrawingItem(this.previewLayer, this.preview);
        },
        finishText() {
          if (this.preview?.type !== "text") return;
          if (this.preview.text) renderDrawingItem(this.drawing, this.preview);
          this.preview = null;
          textInput.value = "";
          textInput.disabled = true;
          this.refreshPreview();
        },
        point(p) {
          return [p.mouseX * 300 / p.width, p.mouseY * 180 / p.height];
        },
        pointerPressed(p) {
          const [x, y] = this.point(p);
          if (x >= drawingPalette.x && x <= drawingPalette.x + drawingPalette.size &&
              y >= drawingPalette.y && y < drawingPalette.y + drawingColors.length * (drawingPalette.size + drawingPalette.gap) - drawingPalette.gap) {
            const relativeY = y - drawingPalette.y;
            const index = Math.floor(relativeY / (drawingPalette.size + drawingPalette.gap));
            this.paletteGesture = true;
            if (relativeY % (drawingPalette.size + drawingPalette.gap) < drawingPalette.size) {
              this.colorIndex = index;
              this.sync(p, card);
            }
            return false;
          }
          const color = drawingColors[this.colorIndex].value;
          if (this.mode === "sketch") {
            this.preview = { type: "sketch", color, points: [[x, y]] };
          } else if (this.mode === "text") {
            this.preview = { type: "text", color, x, y, text: "" };
            textInput.value = "";
            textInput.disabled = false;
            textInput.focus();
          } else if (this.mode === "circle") {
            this.preview = { type: "circle", color, x, y, radius: 0 };
          } else {
            this.preview = { type: this.mode, color, x, y, w: 0, h: 0 };
          }
          this.refreshPreview();
          return false;
        },
        pointerDragged(p) {
          if (this.paletteGesture || !this.preview) return false;
          const [x, y] = this.point(p);
          if (this.preview.type === "sketch") this.preview.points.push([x, y]);
          else if (this.preview.type === "circle") this.preview.radius = Math.hypot(x - this.preview.x, y - this.preview.y);
          else if (this.preview.type !== "text") {
            this.preview.w = x - this.preview.x;
            this.preview.h = y - this.preview.y;
          }
          this.refreshPreview();
          return false;
        },
        pointerReleased() {
          if (this.paletteGesture) {
            this.paletteGesture = false;
            return false;
          }
          if (this.preview && this.preview.type !== "text") {
            renderDrawingItem(this.drawing, this.preview);
            this.preview = null;
            this.refreshPreview();
          }
          return false;
        },
        setMode(mode) {
          this.mode = mode;
          this.preview = null;
          textInput.disabled = true;
          textInput.value = "";
          this.refreshPreview();
        },
        keyPressed(p) {
          const key = String(p.key || "").toLowerCase();
          if (this.mode === "text" && this.preview) {
            if (p.keyCode === p.ENTER || p.keyCode === p.RETURN) {
              this.finishText();
            } else if (p.keyCode === p.BACKSPACE || p.keyCode === p.DELETE) {
              this.preview.text = this.preview.text.slice(0, -1);
            } else if (p.key && p.key.length === 1) {
              this.preview.text += p.key;
            }
            textInput.value = this.preview?.text || "";
            this.refreshPreview();
            return false;
          }
          if (["1", "2", "3", "4"].includes(key)) {
            this.colorIndex = Number(key) - 1;
            return false;
          }
          if (key === "s" || key === "r" || key === "c" || key === "t") {
            this.setMode({ s: "sketch", r: "rect", c: "circle", t: "text" }[key]);
            return false;
          }
          return undefined;
        },
        sync(_instance, card) {
          card.querySelector("#drawing-color-status").textContent = `Drawing color: ${drawingColors[this.colorIndex].name}.`;
          card.querySelectorAll("button[data-demo-mode]").forEach((button) => {
            button.setAttribute("aria-pressed", String(button.dataset.demoMode === this.mode));
          });
        },
      };
      textInput.addEventListener("input", () => {
        if (state.preview?.type !== "text") return;
        state.preview.text = textInput.value;
        state.refreshPreview();
        p.redraw();
      });
      textInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          state.finishText();
          p.redraw();
        }
      });
      return state;
    },
  });

  function makeStar(p, x, y) {
    const radius = p.random(8, 50);
    const minimum = 8;
    const maximum = 50;
    const lowColor = p.color(0.9, 0.9, 1);
    const middleColor = p.color(1, 1, 0.1);
    const highColor = p.color(1, 0.1, 0.1);
    const amount = (radius - minimum) / (maximum - minimum);
    const color = amount < 0.5
      ? p.lerpColor(lowColor, middleColor, amount * 2)
      : p.lerpColor(middleColor, highColor, (amount - 0.5) * 2);
    const planets = [];
    const count = Math.floor(p.random(1, 9));
    for (let i = 0; i < count; i += 1) {
      const orbit = p.random(2 * radius, 6 * radius);
      const planetColor = p.color(p.random(0.3, 1), p.random(0.3, 1), p.random(0.3, 1));
      planets.push({
        orbit,
        angle: p.random(360),
        speed: 0.5 * (radius * 4) / (orbit - radius * 2 + orbit / 5),
        color: planetColor,
      });
    }
    return { x, y, radius, color, planets };
  }

  makeDemo("demo-orbit", (p, _value, state) => {
    p.background(0);
    state.stars.forEach((star) => {
      if (star !== state.selected) {
        star.planets.forEach((planet) => {
          p.push();
          p.translate(star.x, 180 - star.y);
          p.rotate(-p.radians(planet.angle));
          p.translate(planet.orbit, 0);
          p.noStroke();
          p.fill(planet.color);
          p.circle(0, 0, 8);
          p.pop();
        });
      }
      p.noStroke();
      if (star === state.selected) p.fill(0.1, 1, 0.1);
      else p.fill(star.color);
      p.circle(star.x, 180 - star.y, star.radius);
    });
  }, {
    label: "Draggable stars with orbiting planets",
    setup: (p) => {
      p.colorMode(p.RGB, 1, 1, 1);
      const stars = [];
      return {
        stars,
        selected: null,
        running: !reducedMotion,
        animated: true,
        fps: 30,
        point(p) {
          return [p.mouseX * 300 / p.width, 180 - p.mouseY * 180 / p.height];
        },
        pointerPressed(p) {
          const [x, y] = this.point(p);
          this.selected = this.stars.find((star) => {
            const dx = x - star.x;
            const dy = y - star.y;
            return dx * dx + dy * dy < star.radius ** 2;
          }) || null;
          if (!this.selected) {
            this.selected = makeStar(p, x, y);
            this.stars.push(this.selected);
          }
          return false;
        },
        pointerDragged(p) {
          if (this.selected) [this.selected.x, this.selected.y] = this.point(p);
          return false;
        },
        pointerReleased() {
          this.selected = null;
          return false;
        },
        afterDraw() {
          if (this.running) {
            this.stars.forEach((star) => {
              if (star !== this.selected) {
                star.planets.forEach((planet) => {
                  planet.angle = (planet.angle + planet.speed) % 360;
                });
              }
            });
          }
        },
        action(action, instance) {
          if (action === "add-star") this.stars.push(makeStar(instance, 150, 90));
          if (action === "toggle-motion") {
            this.running = !this.running;
            if (this.running) instance.loop();
            else instance.noLoop();
          }
        },
        keyPressed(p) {
          if (p.keyCode === p.ENTER || p.keyCode === p.RETURN) {
            this.stars.push(makeStar(p, 150, 90));
            return false;
          }
          return undefined;
        },
        sync(_instance, card) {
          const button = card.querySelector('[data-demo-action="toggle-motion"]');
          button.textContent = this.running ? "Pause orbit motion" : "Resume orbit motion";
          button.setAttribute("aria-pressed", String(this.running));
        },
      };
    },
  });

  makeDemo("demo-blobs", (p, _value, state) => {
    const threshold = state.maxThreshold * (1 - state.step / 20);
    for (let index = 0; index < state.field.length; index += 1) {
      const offset = index * 4;
      if (state.field[index] < threshold) {
        state.image.pixels[offset] = 0;
        state.image.pixels[offset + 1] = 0;
        state.image.pixels[offset + 2] = 0;
      } else {
        const blend = Math.max(0, Math.min(1, (state.field[index] - threshold) / state.maxThreshold));
        state.image.pixels[offset] = Math.round(255 * blend);
        state.image.pixels[offset + 1] = 128;
        state.image.pixels[offset + 2] = Math.round(255 * (1 - blend));
      }
      state.image.pixels[offset + 3] = 255;
    }
    state.image.updatePixels();
    p.image(state.image, 0, 0, 300, 300);
  }, {
    label: "Implicit circles merging as threshold decreases",
    setup: (p, card) => {
      const resolution = 300;
      const sourceSize = 600;
      const circles = [
        [100, 100, 50], [150, 150, 100], [350, 250, 150],
        [450, 400, 200], [150, 450, 75], [250, 350, 150],
      ];
      const field = new Float32Array(resolution * resolution);
      for (let y = 0; y < resolution; y += 1) {
        for (let x = 0; x < resolution; x += 1) {
          let value = 0;
          for (const [cx, cy, radius] of circles) {
            const dx = x * sourceSize / resolution - cx;
            const dy = sourceSize - 1 - y * sourceSize / resolution - cy;
            value += Math.exp(2 * (1 - Math.hypot(dx, dy) / radius));
          }
          field[y * resolution + x] = value;
        }
      }
      const image = p.createImage(resolution, resolution);
      image.loadPixels();
      const state = {
        field,
        image,
        step: reducedMotion ? 18 : 0,
        maxThreshold: Math.exp(2),
        animated: !reducedMotion,
        fps: 6,
        sync(_instance, demoCard) {
          demoCard.querySelector("#blobs-value").textContent = `${this.step} / 18`;
          const button = demoCard.querySelector('[data-demo-action="replay-blobs"]');
          button.textContent = reducedMotion ? "Advance growth" : "Replay growth";
        },
        replay(instance) {
          if (reducedMotion) {
            this.step = this.step >= 18 ? 0 : this.step + 1;
            instance.redraw();
            this.sync(null, card);
            return;
          }
          this.step = 0;
          this.animated = true;
          instance.frameRate(6);
          instance.loop();
          instance.redraw();
          this.sync(null, card);
        },
        pointerPressed(_p) {
          this.replay(p);
          return false;
        },
        keyPressed(p) {
          if (p.keyCode === p.ENTER || p.keyCode === p.RETURN || p.key === " ") {
            this.replay(p);
            return false;
          }
          return undefined;
        },
        action(action, instance) {
          if (action === "replay-blobs") this.replay(instance);
        },
        afterDraw(instance, sync) {
          if (!this.animated) return;
          if (this.step < 18) {
            this.step += 1;
            sync();
          } else {
            this.animated = false;
            instance.noLoop();
          }
        },
      };
      state.sync(null, card);
      return state;
    },
  });

  const initialCurve = [[35, 136], [72, 24], [220, 30], [266, 136]];
  makeDemo("demo-curve", (p, _value, state) => {
    p.background(18, 22, 30);
    p.stroke(state.points.length === 4 ? 115 : 245);
    p.strokeWeight(1);
    for (let i = 1; i < state.points.length; i += 1) {
      p.line(...state.points[i - 1], ...state.points[i]);
    }
    if (state.points.length === 4) {
      const [a, b, c, d] = state.points;
      p.stroke(...colors.blue);
      p.strokeWeight(2.5);
      let previous = a;
      for (let step = 1; step <= 100; step += 1) {
        const t = step / 100;
        const inverse = 1 - t;
        const point = [
          inverse ** 3 * a[0] + 3 * inverse ** 2 * t * b[0] + 3 * inverse * t ** 2 * c[0] + t ** 3 * d[0],
          inverse ** 3 * a[1] + 3 * inverse ** 2 * t * b[1] + 3 * inverse * t ** 2 * c[1] + t ** 3 * d[1],
        ];
        p.line(...previous, ...point);
        previous = point;
      }
    }
    state.points.forEach((point, index) => {
      p.noStroke();
      p.fill(...(index === state.selected ? colors.amber : [225, 70, 70]));
      p.ellipse(point[0], point[1], 10, 10);
    });
  }, {
    label: "Cubic Bezier curve with four draggable control points",
    setup: () => ({
      points: [],
      selected: -1,
      point(p) {
        return [Math.max(0, Math.min(300, p.mouseX * 300 / p.width)), Math.max(0, Math.min(180, p.mouseY * 180 / p.height))];
      },
      setSample() {
        this.points = initialCurve.map((point) => point.slice());
        this.selected = -1;
      },
      pointerPressed(p) {
        const [x, y] = this.point(p);
        this.selected = this.points.findIndex(([px, py]) => Math.hypot(x - px, y - py) < 11);
        if (this.selected < 0 && this.points.length < 4) {
          this.points.push([x, y]);
          this.selected = this.points.length - 1;
        }
        return false;
      },
      pointerDragged(p) {
        if (this.selected >= 0) this.points[this.selected] = this.point(p);
        return false;
      },
      pointerReleased() {
        return false;
      },
      keyPressed(p) {
        if (this.selected < 0 || ![p.LEFT_ARROW, p.RIGHT_ARROW, p.UP_ARROW, p.DOWN_ARROW].includes(p.keyCode)) return undefined;
        const delta = p.keyCode === p.LEFT_ARROW ? [-2, 0]
          : p.keyCode === p.RIGHT_ARROW ? [2, 0]
            : p.keyCode === p.UP_ARROW ? [0, -2] : [0, 2];
        this.points[this.selected][0] = Math.max(0, Math.min(300, this.points[this.selected][0] + delta[0]));
        this.points[this.selected][1] = Math.max(0, Math.min(180, this.points[this.selected][1] + delta[1]));
        return false;
      },
      action(action) {
        if (action === "add-example-curve") this.setSample();
        if (action === "reset-curve") {
          this.points = [];
          this.selected = -1;
        }
      },
    }),
  });

  makeDemo("demo-procedural", (p, copies, state) => {
    const count = Math.min(copies, 40);
    const points = starPoints(state.pointCount);
    const random = seededRandom(2026);
    let scale = 0.1;
    for (let frame = 0; frame < count; frame += 1) {
      const angle = frame * 10;
      const rotationJitter = (random() * 10) - 5;
      const scaleJitter = 0.95 + random() * 0.1;
      const offsetJitter = 0.95 + random() * 0.1;
      const radians = p.radians(angle + rotationJitter);
      const radius = frame * (10 / 360);
      const tx = (radius * Math.cos(p.radians(angle)) - 0.3) * offsetJitter;
      const ty = radius * Math.sin(p.radians(angle)) * offsetJitter;
      const currentScale = scale * scaleJitter;
      const t = frame / 39;
      p.fill(
        77 + t * 153,
        156 + t * 21,
        222 - t * 174,
        220,
      );
      p.stroke(27, 38, 51, 185);
      p.beginShape();
      points.forEach(([x, y]) => {
        const jitterX = x + (random() * 0.1 - 0.05);
        const jitterY = y + (random() * 0.1 - 0.05);
        const sx = jitterX * currentScale;
        const sy = jitterY * currentScale;
        const px = sx * Math.cos(radians) - sy * Math.sin(radians) + tx;
        const py = sx * Math.sin(radians) + sy * Math.cos(radians) + ty;
        p.vertex(150 + px * 76, 150 - py * 76);
      });
      p.endShape(p.CLOSE);
      scale *= 1 + 10 / 360;
    }
  }, {
    primary: "procedural-control",
    label: "Deterministic jittered affine star spiral",
    format: (value) => `${value} / 40`,
    setup: (_p, card) => ({
      pointCount: Number(card.querySelector("#procedural-points").value),
      controlChanged(control) {
        if (control.id === "procedural-points") this.pointCount = Number(control.value);
      },
    }),
  });

  const namedColors = [
    { name: "blue", rgb: [0, 0, 255] },
    { name: "navy", rgb: [0, 0, 128] },
    { name: "cobalt", rgb: [0, 71, 171] },
    { name: "indigo", rgb: [63, 0, 255] },
    { name: "sky", rgb: [135, 206, 235] },
  ];
  makeDemo("demo-color", (p, step) => {
    const position = step * (namedColors.length - 1) / 50;
    const segment = Math.min(namedColors.length - 2, Math.floor(position));
    const t = position - segment;
    const first = rgbToHsv(namedColors[segment].rgb);
    const second = rgbToHsv(namedColors[Math.min(segment + 1, 4)].rgb);
    const hsv = first.map((value, index) => value + (second[index] - value) * t);
    const size = 118;
    const wheel = p.createImage(size, size);
    wheel.loadPixels();
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dx = x - size / 2;
        const dy = y - size / 2;
        const saturation = Math.hypot(dx, dy) / (size / 2 - 1);
        const offset = (y * size + x) * 4;
        if (saturation <= 1) {
          const rgb = hsvToRgb((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, saturation, hsv[2]);
          wheel.pixels[offset] = rgb[0];
          wheel.pixels[offset + 1] = rgb[1];
          wheel.pixels[offset + 2] = rgb[2];
        } else {
          wheel.pixels[offset] = 247;
          wheel.pixels[offset + 1] = 246;
          wheel.pixels[offset + 2] = 242;
        }
        wheel.pixels[offset + 3] = 255;
      }
    }
    wheel.updatePixels();
    p.image(wheel, 8, 29, size, size);
    p.noFill();
    p.stroke(255);
    p.ellipse(8 + size / 2, 29 + size / 2, size, size);
    const markerX = 8 + size / 2 + Math.cos(p.radians(hsv[0])) * hsv[1] * (size / 2 - 1);
    const markerY = 29 + size / 2 + Math.sin(p.radians(hsv[0])) * hsv[1] * (size / 2 - 1);
    p.fill(...hsvToRgb(...hsv));
    p.stroke(20);
    p.ellipse(markerX, markerY, 12, 12);
    p.noStroke();
    p.fill(...colors.ink);
    p.textSize(10);
    p.textAlign(p.LEFT, p.CENTER);
    p.text(`H ${hsv[0].toFixed(0)}°   S ${(hsv[1] * 100).toFixed(0)}%   V ${(hsv[2] * 100).toFixed(0)}%`, 142, 31);
    namedColors.forEach((entry, index) => {
      const y = 54 + index * 22;
      p.fill(...entry.rgb);
      p.rect(143, y - 7, 17, 15);
      p.fill(...colors.ink);
      p.text(entry.name, 166, y);
    });
    p.fill(...hsvToRgb(...hsv));
    p.rect(228, 143, 50, 25);
    p.fill(...colors.ink);
    p.text("current", 229, 137);
  }, {
    primary: "color-control",
    label: "HSV wheel and interpolation between named blue colors",
    format: (value) => `${value} / 50`,
    setup: () => ({
      animated: !reducedMotion,
      fps: 12,
      manual: false,
      controlChanged(_control, instance) {
        this.manual = true;
        this.animated = false;
        instance.noLoop();
      },
      afterDraw(_p, sync) {
        if (this.animated && !this.manual) {
          const control = document.getElementById("color-control");
          control.value = String((Number(control.value) + 1) % 51);
          sync();
        }
      },
    }),
  });

  function convolve(image, width, height, kernel, kernelSize, divisor, absolute = false) {
    const radius = Math.floor(kernelSize / 2);
    const result = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let red = 0;
        let green = 0;
        let blue = 0;
        for (let ky = 0; ky < kernelSize; ky += 1) {
          for (let kx = 0; kx < kernelSize; kx += 1) {
            const sx = x + kx - radius;
            const sy = y + radius - ky;
            if (sx < 0 || sx >= width || sy < 0 || sy >= height) continue;
            const source = (sy * width + sx) * 4;
            const weight = kernel[ky * kernelSize + kx];
            red += image[source] * weight;
            green += image[source + 1] * weight;
            blue += image[source + 2] * weight;
          }
        }
        const index = (y * width + x) * 4;
        const convert = (channel) => Math.max(0, Math.min(255, Math.round(absolute ? Math.abs(channel / divisor) : channel / divisor)));
        result[index] = convert(red);
        result[index + 1] = convert(green);
        result[index + 2] = convert(blue);
        result[index + 3] = 255;
      }
    }
    return result;
  }

  makeDemo("demo-filter", (p, stage, state) => {
    if (!state.loaded) {
      p.fill(...colors.ink);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(12);
      p.text(state.error ? "Could not load sample image" : "Loading sample image…", 150, 90);
      return;
    }
    const panels = [
      { image: state.original, label: "1 Original", x: 8, y: 4 },
      { image: state.blurred, label: "2 Gaussian blur", x: 154, y: 4 },
      { image: state.highpass, label: "3 High-pass", x: 8, y: 102 },
      { image: state.sobel, label: "4 Sobel edges", x: 154, y: 102 },
    ];
    p.textSize(9);
    p.textAlign(p.CENTER, p.CENTER);
    panels.forEach((panel, index) => {
      if (index >= stage) return;
      p.stroke(200);
      p.noFill();
      p.rect(panel.x, panel.y, 138, 94);
      p.noStroke();
      p.fill(...colors.ink);
      p.text(panel.label, panel.x + 69, panel.y + 8);
      const imageWidth = 112;
      const imageHeight = imageWidth * panel.image.height / panel.image.width;
      p.image(panel.image, panel.x + 13, panel.y + 15, imageWidth, imageHeight);
    });
  }, {
    primary: "filter-control",
    label: "Four-stage convolution filter sequence using the VIST272 shared toy image",
    format: (value) => `${value} / 4`,
    setup: (p) => {
      const card = document.getElementById("demo-filter")?.closest(".demo-card");
      const control = card?.querySelector("#filter-control");
      const state = {
        loaded: false,
        error: false,
        manual: reducedMotion,
        animated: !reducedMotion,
        fps: 2,
        stage: reducedMotion ? 4 : 1,
        original: null,
        blurred: null,
        highpass: null,
        sobel: null,
        sync(_instance, demoCard) {
          demoCard.querySelector("#filter-value").textContent = `${this.stage} / 4`;
          const slider = demoCard.querySelector("#filter-control");
          slider.value = String(this.stage);
        },
        controlChanged(control, instance) {
          this.manual = true;
          this.animated = false;
          this.stage = Number(control.value);
          instance.noLoop();
        },
        afterDraw(instance, sync) {
          if (this.error) {
            this.animated = false;
            instance.noLoop();
            return;
          }
          if (!this.animated || !this.loaded) return;
          if (this.stage < 4) {
            this.stage += 1;
            sync();
          } else {
            this.animated = false;
            instance.noLoop();
          }
        },
      };
      if (control) control.value = String(state.stage);
      p.loadImage("assets/demos/small-toys.png", (original) => {
        const width = original.width;
        const height = original.height;
        original.loadPixels();
        state.original = original;
        const weights = [1, 6, 15, 20, 15, 6, 1];
        const gaussian = weights.flatMap((y) => weights.map((x) => x * y));
        const makeImage = (pixels) => {
          const image = p.createImage(width, height);
          image.loadPixels();
          image.pixels.set(pixels);
          image.updatePixels();
          return image;
        };
        state.blurred = makeImage(convolve(original.pixels, width, height, gaussian, 7, 4096));
        state.highpass = makeImage(convolve(
          original.pixels,
          width,
          height,
          [0, -1, 0, -1, 5, -1, 0, -1, 0],
          3,
          1,
        ));
        const horizontalEdges = convolve(
          original.pixels,
          width,
          height,
          [-1, 0, 1, -2, 0, 2, -1, 0, 1],
          3,
          1,
          true,
        );
        const verticalEdges = convolve(
          original.pixels,
          width,
          height,
          [-1, -2, -1, 0, 0, 0, 1, 2, 1],
          3,
          1,
          true,
        );
        const sobelPixels = new Uint8ClampedArray(width * height * 4);
        for (let i = 0; i < sobelPixels.length; i += 4) {
          sobelPixels[i] = Math.min(255, horizontalEdges[i] + verticalEdges[i]);
          sobelPixels[i + 1] = Math.min(255, horizontalEdges[i + 1] + verticalEdges[i + 1]);
          sobelPixels[i + 2] = Math.min(255, horizontalEdges[i + 2] + verticalEdges[i + 2]);
          sobelPixels[i + 3] = 255;
        }
        state.sobel = makeImage(sobelPixels);
        state.loaded = true;
        state.sync(null, card);
        if (state.animated) {
          p.frameRate(2);
          p.loop();
        }
        p.redraw();
      }, (error) => {
        state.error = error || true;
        p.redraw();
      });
      return state;
    },
  });
})();
