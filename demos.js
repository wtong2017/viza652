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
    const output = primary
      ? card.querySelector(`output[for="${options.primary}"]`)
      : null;
    let instance;
    let state;
    let mounted = false;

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
          const square = host.dataset.aspect === "square";
          const width = Math.max(220, Math.floor(host.clientWidth));
          const height = square ? width : Math.max(150, Math.round(width * 0.6));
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
          p.scale(p.width / 300, p.height / (host.dataset.aspect === "square" ? 300 : 180));
          draw(p, primary ? Number(primary.value) : undefined, state, readValue);
          p.pop();
          state?.afterDraw?.(p, sync);
        };
        p.windowResized = () => {
          const width = Math.max(220, Math.floor(host.clientWidth));
          const height = host.dataset.aspect === "square" ? width : Math.max(150, Math.round(width * 0.6));
          p.resizeCanvas(width, height);
          p.redraw();
        };
        const handlePointer = (callback) => {
          const result = callback?.call(state, p);
          if (result !== undefined) p.redraw();
          return result ?? true;
        };
        p.mousePressed = () => handlePointer(state?.pointerPressed);
        p.mouseDragged = () => handlePointer(state?.pointerDragged);
        p.mouseReleased = () => handlePointer(state?.pointerReleased);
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

    card.querySelectorAll('input[type="range"], select').forEach((control) => {
      control.addEventListener("input", () => {
        state?.controlChanged?.(control, instance, sync);
        sync();
        instance?.redraw();
      });
      control.addEventListener("change", () => {
        state?.controlChanged?.(control, instance, sync);
        sync();
        instance?.redraw();
      });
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
    card.querySelectorAll("button[data-demo-color]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!state) return;
        state.colorName = button.dataset.demoColor;
        updatePressed("button[data-demo-color]", "demoColor", state.colorName);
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

  const sizes = [5, 2, 4, 1, 3];
  const bubbleSteps = [];
  for (let end = sizes.length - 1; end > 0; end -= 1) {
    for (let index = 0; index < end; index += 1) {
      bubbleSteps.push([index, index + 1]);
    }
  }
  const bubbleStates = [sizes.slice()];
  const sortedSizes = sizes.slice();
  bubbleSteps.forEach(([left, right]) => {
    if (sortedSizes[left] > sortedSizes[right]) {
      [sortedSizes[left], sortedSizes[right]] = [sortedSizes[right], sortedSizes[left]];
    }
    bubbleStates.push(sortedSizes.slice());
  });

  makeDemo("demo-sorting", (p, step) => {
    const state = bubbleStates[Math.min(step, bubbleStates.length - 1)];
    const compared = bubbleSteps[step] || [];
    const unit = 11;
    let x = 28;
    p.noFill();
    p.textAlign(p.CENTER, p.CENTER);
    p.textSize(10);
    state.forEach((side, index) => {
      const width = side * unit;
      p.stroke(...(compared.includes(index) ? colors.amber : colors.ink));
      p.strokeWeight(compared.includes(index) ? 2 : 1.5);
      p.noFill();
      p.rect(x, 148 - width, width, width);
      p.noStroke();
      p.fill(...colors.ink);
      p.text(String(side), x + width / 2, 161);
      x += width + 10;
    });
    p.stroke(130);
    p.line(20, 148, 280, 148);
    p.noStroke();
  }, {
    primary: "sorting-control",
    label: "Bubble sort represented by ascending outlined squares",
    format: (step) => `${step} / ${bubbleSteps.length}`,
  });

  makeDemo("demo-polygon", (p, _value, state) => {
    p.noFill();
    p.strokeWeight(2);
    state.polygons.forEach((polygon, index) => {
      const radius = 72 - Math.floor(index / 6) * 8;
      p.stroke(polygon.color);
      p.beginShape();
      for (let point = 0; point < polygon.sides; point += 1) {
        const angle = (point * 360) / polygon.sides + polygon.offset;
        const x = 150 + Math.cos(p.radians(angle)) * radius;
        const y = 93 - Math.sin(p.radians(angle)) * radius;
        p.vertex(x, y);
      }
      p.endShape(p.CLOSE);
    });
  }, {
    primary: "polygon-control",
    label: "Regular polygons with orientation and color controls",
    format: (sides) => String(sides),
    setup: (p, card) => {
      p.colorMode(p.HSB, 360, 100, 100);
      const makeColor = (hue) => p.color(hue, 68, 72);
      const polygons = [3, 5, 8].map((sides, index) => ({
        sides,
        offset: index % 2 ? 90 : -90,
        color: makeColor(18 + index * 75),
      }));
      p.colorMode(p.RGB, 255);
      return {
        polygons,
        orientation: Number(card.querySelector("#polygon-mode").value),
        colorMode: card.querySelector("#polygon-colors").value,
        controlChanged(control) {
          if (control.id === "polygon-mode") this.orientation = Number(control.value);
          if (control.id === "polygon-colors") this.colorMode = control.value;
        },
        action(action) {
          if (action !== "add-polygon") return;
          const sides = Number(card.querySelector("#polygon-control").value);
          let color;
          if (this.colorMode === "fixed") {
            const palette = ["#500000", "#40c9a2", "#f0a500", "#2d63d2", "#202a36"];
            color = palette[this.polygons.length % palette.length];
          } else {
            p.colorMode(p.HSB, 360, 100, 100);
            color = p.color(p.random(360), 68, 72);
            p.colorMode(p.RGB, 255);
          }
          this.polygons.push({
            sides,
            offset: this.orientation === 1 ? -90 : 90,
            color,
          });
        },
      };
    },
  });

  makeDemo("demo-transform", (p, frameCount) => {
    const count = Math.min(frameCount, 40);
    const shape = starPoints(5);
    let scale = 0.1;
    const growth = 1 + 10 / 360;
    for (let frame = 0; frame < count; frame += 1) {
      const angle = frame * 10;
      const radians = p.radians(angle);
      const radius = frame * (10 / 360);
      const tx = radius * Math.cos(radians) - 0.3;
      const ty = radius * Math.sin(radians);
      const t = frame / 39;
      const fill = [
        Math.round((0.3 * (1 - t) + 0.9 * t) * 255),
        Math.round((0.5 * (1 - t) + 0.7 * t) * 255),
        Math.round((0.8 * (1 - t) + 0.2 * t) * 255),
      ];
      const stroke = [Math.round(0.3 * (1 - t) * 255), Math.round(0.5 * (1 - t) * 255), Math.round(0.8 * (1 - t) * 255)];
      p.fill(...fill);
      p.stroke(...stroke);
      p.beginShape();
      shape.forEach(([x, y]) => {
        const sx = x * scale;
        const sy = y * scale;
        const px = sx * Math.cos(radians) - sy * Math.sin(radians) + tx;
        const py = sx * Math.sin(radians) + sy * Math.cos(radians) + ty;
        p.vertex(150 + px * 76, 150 - py * 76);
      });
      p.endShape(p.CLOSE);
      scale *= growth;
    }
  }, {
    primary: "transform-control",
    label: "Forty transformed five-point star copies",
    format: (value) => `${value} / 40`,
  });

  const drawingPalette = {
    red: [210, 45, 45],
    green: [40, 145, 75],
    blue: [45, 90, 200],
    black: [25, 28, 32],
  };
  makeDemo("demo-drawing", (p, _value, state) => {
    p.background(255);
    p.push();
    p.textAlign(p.LEFT, p.CENTER);
    p.textSize(9);
    p.fill(95);
    p.noStroke();
    p.text(`Tool: ${state.mode}  ·  Color: ${state.colorName}`, 8, 12);
    const render = (item) => {
      p.push();
      p.stroke(...drawingPalette[item.color]);
      p.strokeWeight(2);
      p.noFill();
      if (item.type === "sketch" && item.points.length) {
        for (let i = 1; i < item.points.length; i += 1) {
          p.line(...item.points[i - 1], ...item.points[i]);
        }
      } else if (item.type === "rect") {
        p.rect(item.x, item.y, item.w, item.h);
      } else if (item.type === "circle") {
        p.ellipse(item.x, item.y, item.w, item.h);
      } else if (item.type === "text") {
        p.noStroke();
        p.fill(...drawingPalette[item.color]);
        p.textSize(14);
        p.text(item.text || " ", item.x, item.y);
      }
      p.pop();
    };
    state.shapes.forEach(render);
    if (state.preview) render(state.preview);
    p.noStroke();
    Object.entries(drawingPalette).forEach(([name, color], index) => {
      p.fill(...color);
      p.rect(273, 8 + index * 20, 14, 14);
      if (name === state.colorName) {
        p.noFill();
        p.stroke(240, 165, 0);
        p.rect(271, 6 + index * 20, 18, 18);
        p.noStroke();
      }
    });
    p.pop();
  }, {
    label: "Interactive sketch, rectangle, circle, and text drawing canvas",
    setup: () => ({
      shapes: [],
      mode: "sketch",
      colorName: "black",
      preview: null,
      selected: null,
      point(p) {
        return [p.mouseX * 300 / p.width, p.mouseY * 180 / p.height];
      },
      pointerPressed(p) {
        const [x, y] = this.point(p);
        if (x >= 268 && y < 86) {
          this.colorName = Object.keys(drawingPalette)[Math.max(0, Math.min(3, Math.floor((y - 8) / 20)))] || "black";
          return false;
        }
        if (this.mode === "sketch") {
          this.preview = { type: "sketch", color: this.colorName, points: [[x, y]] };
          this.shapes.push(this.preview);
        } else if (this.mode === "text") {
          this.preview = { type: "text", color: this.colorName, x, y, text: "" };
        } else {
          this.preview = { type: this.mode, color: this.colorName, x, y, w: 0, h: 0 };
        }
        return false;
      },
      pointerDragged(p) {
        if (!this.preview) return false;
        const [x, y] = this.point(p);
        if (this.preview.type === "sketch") this.preview.points.push([x, y]);
        else if (this.preview.type !== "text") {
          this.preview.w = x - this.preview.x;
          this.preview.h = y - this.preview.y;
        }
        return false;
      },
      pointerReleased() {
        if (this.preview && this.preview.type !== "sketch" && this.preview.type !== "text") {
          this.shapes.push(this.preview);
        }
        this.preview = null;
        return false;
      },
      setMode(mode) {
        this.mode = mode;
        this.preview = null;
      },
      setColor(colorName) {
        this.colorName = colorName;
      },
      keyPressed(p) {
        const key = String(p.key || "").toLowerCase();
        if (key === "s" || key === "r" || key === "c" || key === "t") {
          this.setMode({ s: "sketch", r: "rect", c: "circle", t: "text" }[key]);
          return false;
        }
        if (this.mode === "text" && this.preview) {
          if (p.keyCode === p.ENTER || p.keyCode === p.RETURN) {
            if (this.preview.text) this.shapes.push(this.preview);
            this.preview = null;
          } else if (p.keyCode === p.BACKSPACE) {
            this.preview.text = this.preview.text.slice(0, -1);
          } else if (p.key && p.key.length === 1) {
            this.preview.text += p.key;
          }
          return false;
        }
        return undefined;
      },
      sync(_instance, card) {
        card.querySelectorAll("button[data-demo-mode]").forEach((button) => {
          button.setAttribute("aria-pressed", String(button.dataset.demoMode === this.mode));
        });
        card.querySelectorAll("button[data-demo-color]").forEach((button) => {
          button.setAttribute("aria-pressed", String(button.dataset.demoColor === this.colorName));
        });
      },
    }),
  });

  function makeStar(p, x, y) {
    const radius = p.random(8, 50);
    const minimum = 8;
    const maximum = 50;
    const lowColor = p.color(245, 245, 255);
    const middleColor = p.color(255, 225, 70);
    const highColor = p.color(235, 50, 40);
    const amount = (radius - minimum) / (maximum - minimum);
    const color = amount < 0.5
      ? p.lerpColor(lowColor, middleColor, amount * 2)
      : p.lerpColor(middleColor, highColor, (amount - 0.5) * 2);
    const planets = [];
    const count = Math.floor(p.random(1, 9));
    for (let i = 0; i < count; i += 1) {
      const orbit = p.random(2 * radius, 6 * radius);
      const planetColor = p.color(p.random(76, 256), p.random(76, 256), p.random(76, 256));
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
    p.background(8, 12, 20);
    state.stars.forEach((star) => {
      if (star !== state.selected) {
        star.planets.forEach((planet) => {
          p.push();
          p.translate(star.x, star.y);
          p.noFill();
          p.stroke(80, 91, 110, 75);
          p.ellipse(0, 0, planet.orbit * 0.54, planet.orbit * 0.54);
          p.push();
          p.rotate(-p.radians(planet.angle));
          p.translate(planet.orbit * 0.27, 0);
          p.noStroke();
          p.fill(planet.color);
          p.ellipse(0, 0, 5, 5);
          p.pop();
          p.pop();
        });
      }
      p.noStroke();
      if (star === state.selected) p.fill(40, 175, 95);
      else p.fill(star.color);
      p.ellipse(star.x, star.y, star.radius * 0.56, star.radius * 0.56);
    });
  }, {
    label: "Draggable stars with orbiting planets",
    setup: (p) => {
      const stars = [];
      for (let i = 0; i < 5; i += 1) {
        stars.push(makeStar(p, 32 + i * 58, 46 + (i % 2) * 75));
      }
      return {
        stars,
        selected: null,
        running: !reducedMotion,
        animated: true,
        fps: 30,
        point(p) {
          return [p.mouseX * 300 / p.width, p.mouseY * 180 / p.height];
        },
        pointerPressed(p) {
          const [x, y] = this.point(p);
          this.selected = this.stars.slice().reverse().find((star) => {
            const dx = x - star.x;
            const dy = y - star.y;
            return dx * dx + dy * dy <= (star.radius * 0.28 + 7) ** 2;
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
            this.stars.forEach((star) => star.planets.forEach((planet) => {
              planet.angle = (planet.angle + planet.speed) % 360;
            }));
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

  makeDemo("demo-blobs", (p, step, state) => {
    if (state.fieldDirty) state.rebuildField();
    const threshold = state.maxThreshold * (1 - step / 20);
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
    if (state.drawingCircle) {
      p.noFill();
      p.stroke(255, 255, 255, 180);
      p.ellipse(
        state.drawingCircle.x,
        state.drawingCircle.y,
        state.drawingCircle.radius * 2,
        state.drawingCircle.radius * 2,
      );
    }
  }, {
    primary: "blobs-control",
    label: "Interactive pixel-rendered implicit circles with adjustable density threshold",
    format: (value) => `${value} / 18`,
    setup: (p, card) => {
      const initialCircles = [
        [48, 52, 33], [91, 65, 38], [139, 55, 34],
        [48, 122, 34], [101, 128, 39], [148, 119, 32],
      ];
      const thresholdControl = card.querySelector("#blobs-control");
      if (reducedMotion) thresholdControl.value = "14";
      const image = p.createImage(300, 300);
      image.loadPixels();
      return {
        image,
        circles: initialCircles.map(([x, y, radius]) => ({ x, y, radius })),
        field: new Float32Array(300 * 300),
        fieldDirty: true,
        drawingCircle: null,
        maxThreshold: Math.exp(2),
        animated: !reducedMotion,
        fps: 6,
        manual: reducedMotion,
        point(p) {
          return [p.mouseX * 300 / p.width, p.mouseY * 300 / p.height];
        },
        rebuildField() {
          this.field.fill(0);
          for (let y = 0; y < 300; y += 1) {
            for (let x = 0; x < 300; x += 1) {
              let density = 0;
              this.circles.forEach((circle) => {
                const distance = Math.hypot(x - circle.x, 299 - y - circle.y);
                density += Math.exp(2 * (1 - distance / circle.radius));
              });
              this.field[y * 300 + x] = density;
            }
          }
          this.fieldDirty = false;
        },
        pointerPressed(p) {
          const [x, y] = this.point(p);
          this.drawingCircle = { x, y, radius: 1 };
          this.circles.push(this.drawingCircle);
          this.fieldDirty = true;
          return false;
        },
        controlChanged(control, instance) {
          this.manual = true;
          if (control.id === "blobs-control") {
            this.animated = false;
            instance.noLoop();
          }
        },
        pointerDragged(p) {
          if (this.drawingCircle) {
            const [x, y] = this.point(p);
            this.drawingCircle.radius = Math.max(
              1,
              Math.min(150, Math.hypot(x - this.drawingCircle.x, y - this.drawingCircle.y)),
            );
            this.fieldDirty = true;
          }
          return false;
        },
        pointerReleased() {
          if (this.drawingCircle?.radius < 4) {
            this.circles.pop();
            this.fieldDirty = true;
          }
          this.drawingCircle = null;
          return false;
        },
        keyPressed(p) {
          if (p.keyCode === p.ENTER || p.keyCode === p.RETURN) {
            this.circles.push({ x: 150, y: 150, radius: 25 });
            this.fieldDirty = true;
            return false;
          }
          return undefined;
        },
        action(action, instance) {
          if (action === "reset-blobs") {
            this.circles = initialCircles.map(([x, y, radius]) => ({ x, y, radius }));
            this.drawingCircle = null;
            this.fieldDirty = true;
            const control = card.querySelector("#blobs-control");
            if (reducedMotion) {
              control.value = "14";
              this.manual = true;
              this.animated = false;
              instance.noLoop();
            } else {
              control.value = "0";
              this.manual = false;
              this.animated = true;
              instance.frameRate(6);
              instance.loop();
            }
          }
        },
        afterDraw(p, sync) {
          if (!this.animated || this.manual) return;
          const control = card.querySelector("#blobs-control");
          const current = Number(control.value);
          if (current < 18) {
            control.value = String(current + 1);
            sync();
          } else {
            this.animated = false;
            p.noLoop();
          }
        },
      };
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
    const segment = Math.min(4, Math.floor((step % 50) / 10));
    const t = (step % 10) / 10;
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
      controlChanged() {
        this.manual = true;
      },
    }),
    afterDraw(p, sync) {
      if (this.animated && !this.manual) {
        const control = document.getElementById("color-control");
        control.value = String((Number(control.value) + 1) % 51);
        sync();
      }
    },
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
            const sx = Math.max(0, Math.min(width - 1, x + kx - radius));
            const sy = Math.max(0, Math.min(height - 1, y + ky - radius));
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
    const panels = [
      { image: state.original, label: "1 Original", x: 8, y: 7 },
      { image: state.blurred, label: "2 Gaussian blur", x: 154, y: 7 },
      { image: state.highpass, label: "3 High-pass", x: 8, y: 99 },
      { image: state.sobel, label: "4 Sobel edges", x: 154, y: 99 },
    ];
    p.textSize(9);
    p.textAlign(p.CENTER, p.CENTER);
    panels.forEach((panel, index) => {
      if (index >= stage) return;
      p.stroke(200);
      p.noFill();
      p.rect(panel.x, panel.y, 138, 82);
      p.noStroke();
      p.fill(...colors.ink);
      p.text(panel.label, panel.x + 69, panel.y + 8);
      p.image(panel.image, panel.x + 14, panel.y + 15, 110, 62);
    });
  }, {
    primary: "filter-control",
    label: "Four-stage synthetic image filtering demonstration",
    format: (value) => `${value} / 4`,
    setup: (p) => {
      const width = 48;
      const height = 40;
      const original = p.createImage(width, height);
      original.loadPixels();
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const offset = (y * width + x) * 4;
          let rgb = [242, 232, 210];
          if (x >= 5 && x <= 20 && y >= 7 && y <= 31) rgb = [185, 57, 48];
          if ((x - 34) ** 2 + (y - 13) ** 2 < 72) rgb = [44, 131, 173];
          if (x >= 25 && x <= 41 && y >= 25 && y <= 34) rgb = [232, 165, 55];
          if (x === 23 || y === 21) rgb = [40, 53, 65];
          original.pixels[offset] = rgb[0];
          original.pixels[offset + 1] = rgb[1];
          original.pixels[offset + 2] = rgb[2];
          original.pixels[offset + 3] = 255;
        }
      }
      original.updatePixels();

      const gaussian1D = [1, 6, 15, 20, 15, 6, 1];
      const gaussian = [];
      gaussian1D.forEach((y) => gaussian1D.forEach((x) => gaussian.push(x * y)));
      const blurred = p.createImage(width, height);
      blurred.loadPixels();
      blurred.pixels.set(convolve(original.pixels, width, height, gaussian, 7, 4096));
      blurred.updatePixels();
      const highKernel = [-1, -1, -1, -1, 9, -1, -1, -1, -1];
      const highpass = p.createImage(width, height);
      highpass.loadPixels();
      highpass.pixels.set(convolve(original.pixels, width, height, highKernel, 3, 1));
      highpass.updatePixels();
      const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
      const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
      const edgeX = convolve(original.pixels, width, height, sobelX, 3, 1, true);
      const edgeY = convolve(original.pixels, width, height, sobelY, 3, 1, true);
      const sobel = p.createImage(width, height);
      sobel.loadPixels();
      for (let i = 0; i < sobel.pixels.length; i += 4) {
        sobel.pixels[i] = Math.min(255, edgeX[i] + edgeY[i]);
        sobel.pixels[i + 1] = Math.min(255, edgeX[i + 1] + edgeY[i + 1]);
        sobel.pixels[i + 2] = Math.min(255, edgeX[i + 2] + edgeY[i + 2]);
        sobel.pixels[i + 3] = 255;
      }
      sobel.updatePixels();
      return { original, blurred, highpass, sobel };
    },
  });
})();
