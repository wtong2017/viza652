(() => {
  const maroon = "#500000";
  const softMaroon = "#8b5656";
  const paper = "#f7f5f5";
  const neutral = "#b9a2a2";
  const amber = "#a7802a";
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  function makeDemo(id, label, formatValue, draw, setup = () => ({})) {
    const host = document.getElementById(id);
    const card = host?.closest(".demo-card");
    const control = card?.querySelector('input[type="range"]');
    const output = card?.querySelector("output");
    const hint = card?.querySelector(".demo-card-hint");
    if (!host || !control || !output || !hint) {
      throw new Error(`Missing p5 demo markup for ${id}`);
    }

    let instance;
    const update = () => {
      output.textContent = formatValue(Number(control.value));
      instance?.redraw();
    };
    control.addEventListener("input", update);
    update();

    const start = () => {
      instance = new window.p5((p) => {
        let state = {};
        p.setup = () => {
          p.pixelDensity(1);
          const width = Math.max(240, host.clientWidth);
          p.createCanvas(width, Math.round(width * 0.6));
          p.canvas.setAttribute("role", "img");
          p.canvas.setAttribute("tabindex", "0");
          p.canvas.setAttribute("aria-label", label);
          p.canvas.setAttribute("aria-describedby", hint.id);
          p.canvas.style.touchAction = "none";
          state = setup(p, reducedMotion, control);
          p.noLoop();
          p.redraw();
          if (state.animate) {
            p.frameRate(24);
            p.loop();
          }
        };
        p.draw = () => {
          p.background(paper);
          p.push();
          p.scale(p.width / 300, p.height / 180);
          draw(p, Number(control.value), state);
          p.pop();
        };
        p.windowResized = () => {
          const width = Math.max(240, host.clientWidth);
          if (Math.abs(width - p.width) > 1) {
            p.resizeCanvas(width, Math.round(width * 0.6));
            p.redraw();
          }
        };
        p.mousePressed = () => {
          const result = state.pointerPressed?.(p, control);
          if (result === false) return false;
        };
        p.mouseDragged = () => {
          if (state.pointerDragged?.(p, control) === false) return false;
        };
        p.keyPressed = () => {
          if (document.activeElement !== p.canvas) return;
          if (state.activate && (p.key === " " || p.key === "Enter")) {
            state.activate(p);
            return false;
          }
          const direction = p.keyCode === p.LEFT_ARROW || p.keyCode === p.DOWN_ARROW
            ? -1
            : p.keyCode === p.RIGHT_ARROW || p.keyCode === p.UP_ARROW
              ? 1
              : 0;
          if (direction) {
            const step = Number(control.step) || 1;
            control.value = String(Math.max(Number(control.min), Math.min(Number(control.max), Number(control.value) + direction * step)));
            control.dispatchEvent(new Event("input", { bubbles: true }));
            return false;
          }
        };
      }, host);
    };

    if (typeof window.p5 !== "function") {
      control.disabled = true;
      host.textContent = "The interactive sketch could not load. Check your connection and reload.";
      host.setAttribute("role", "status");
      return;
    }
    if (window.IntersectionObserver) {
      const observer = new window.IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        start();
      }, { rootMargin: "180px" });
      observer.observe(host);
    } else {
      start();
    }
  }

  makeDemo("demo-sorting", "Bars changing order during adjacent comparisons. Use the slider or arrow keys to step through sorting.", value => `${value} / 10`, (p, value) => {
    const values = [72, 34, 88, 48, 60];
    const comparisons = [];
    for (let pass = values.length - 1; pass > 0; pass--) {
      for (let index = 0; index < pass; index++) comparisons.push(index);
    }
    for (let step = 0; step < Math.min(value, comparisons.length); step++) {
      const index = comparisons[step];
      if (values[index] > values[index + 1]) [values[index], values[index + 1]] = [values[index + 1], values[index]];
    }
    p.noStroke();
    values.forEach((height, index) => {
      const compareIndex = comparisons[value] ?? -1;
      p.fill(index === compareIndex || index === compareIndex + 1 ? amber : index % 2 ? softMaroon : maroon);
      p.rect(19 + index * 56, 145 - height, 38, height, 3);
      p.fill("#393333");
      p.textAlign(p.CENTER);
      p.textSize(11);
      p.text(String(height), 38 + index * 56, 160);
    });
  });

  makeDemo("demo-polygon", "A regular polygon with an adjustable number of sides. Use the slider or arrow keys.", value => String(value), (p, sides) => {
    p.translate(150, 88);
    p.noFill();
    p.stroke(neutral);
    p.strokeWeight(1);
    p.circle(0, 0, 140);
    p.noStroke();
    p.fill("#eee2e2");
    p.stroke(maroon);
    p.strokeWeight(3);
    p.beginShape();
    for (let index = 0; index < sides; index++) {
      const angle = -p.HALF_PI + index * p.TWO_PI / sides;
      p.vertex(Math.cos(angle) * 67, Math.sin(angle) * 67);
    }
    p.endShape(p.CLOSE);
    p.noStroke();
    p.fill(amber);
    for (let index = 0; index < sides; index++) {
      const angle = -p.HALF_PI + index * p.TWO_PI / sides;
      p.circle(Math.cos(angle) * 67, Math.sin(angle) * 67, 7);
    }
  });

  makeDemo("demo-transform", "A square rotated around its center, with its original orientation outlined. Use the slider or arrow keys.", value => `${value}°`, (p, degrees) => {
    p.stroke("#ded7d7");
    p.strokeWeight(1);
    for (let x = 30; x <= 270; x += 30) p.line(x, 28, x, 152);
    for (let y = 30; y <= 150; y += 30) p.line(24, y, 276, y);
    p.push();
    p.translate(150, 90);
    p.noFill();
    p.stroke(neutral);
    p.strokeWeight(2);
    p.rectMode(p.CENTER);
    p.rect(0, 0, 78, 78);
    p.rotate(p.radians(degrees));
    p.noStroke();
    p.fill(maroon);
    p.rect(0, 0, 78, 78);
    p.pop();
    p.noStroke();
    p.fill(amber);
    p.circle(150, 90, 6);
  });

  makeDemo("demo-drawing", "A drawing pad. Draw with a pointer or touch, adjust brush size, or focus the canvas and press Enter to clear.", value => `${value} px`, (p, brush, state) => {
    p.stroke(maroon);
    p.strokeWeight(brush);
    p.strokeCap(p.ROUND);
    p.noFill();
    for (const stroke of state.strokes) {
      if (stroke.length < 2) {
        p.point(stroke[0].x, stroke[0].y);
      } else {
        p.beginShape();
        stroke.forEach(point => p.vertex(point.x, point.y));
        p.endShape();
      }
    }
  }, () => ({
    strokes: [],
    pointerPressed(p) {
      if (p.mouseX < 0 || p.mouseX > p.width || p.mouseY < 0 || p.mouseY > p.height) return;
      this.strokes.push([{ x: p.mouseX * 300 / p.width, y: p.mouseY * 180 / p.height }]);
      p.redraw();
      return false;
    },
    pointerDragged(p) {
      if (p.mouseX < 0 || p.mouseX > p.width || p.mouseY < 0 || p.mouseY > p.height) return false;
      this.strokes.at(-1)?.push({ x: p.mouseX * 300 / p.width, y: p.mouseY * 180 / p.height });
      p.redraw();
      return false;
    },
    activate(p) {
      this.strokes = [];
      p.redraw();
    }
  }));

  makeDemo("demo-orbit", "Three bodies revolving on orbital paths. The slider changes starting angle; press Space or Enter on the canvas to pause or resume.", value => `${value}°`, (p, value, state) => {
    const angle = p.radians(value) + state.offset;
    p.push();
    p.translate(150, 90);
    p.noFill();
    p.stroke(neutral);
    p.strokeWeight(1);
    p.ellipse(0, 0, 210, 98);
    p.ellipse(0, 0, 148, 66);
    p.ellipse(0, 0, 94, 38);
    p.noStroke();
    p.fill(maroon);
    p.circle(0, 0, 28);
    p.fill(amber);
    p.circle(Math.cos(angle) * 105, Math.sin(angle) * 49, 13);
    p.fill(softMaroon);
    p.circle(Math.cos(angle * 1.6 + 1.1) * 74, Math.sin(angle * 1.6 + 1.1) * 33, 9);
    p.fill("#666666");
    p.circle(Math.cos(angle * 0.7 - 0.6) * 47, Math.sin(angle * 0.7 - 0.6) * 19, 6);
    p.pop();
    if (state.running) state.offset += 0.012;
  }, (p, prefersReducedMotion, control) => ({
    offset: 0,
    running: !prefersReducedMotion,
    get animate() { return this.running; },
    pointerPressed(p) {
      if (p.mouseX < 0 || p.mouseX > p.width || p.mouseY < 0 || p.mouseY > p.height) return;
      this.running = !this.running;
      this.running ? p.loop() : p.noLoop();
      return false;
    },
    activate(p) {
      this.running = !this.running;
      this.running ? p.loop() : p.noLoop();
    }
  }));

  makeDemo("demo-blobs", "Two merging implicit fields. Adjust their separation with the slider or arrow keys.", value => String(value), (p, separation, state) => {
    const image = state.image;
    image.loadPixels();
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const px = x * 2;
        const py = y * 2;
        const dx = px - 150;
        const first = 580 / ((dx + separation / 2) ** 2 + (py - 90) ** 2 + 1);
        const second = 580 / ((dx - separation / 2) ** 2 + (py - 90) ** 2 + 1);
        const field = first + second;
        const index = (y * image.width + x) * 4;
        const blend = p.constrain((field - 0.52) / 0.42, 0, 1);
        image.pixels[index] = p.lerp(247, 80, blend);
        image.pixels[index + 1] = p.lerp(245, 0, blend);
        image.pixels[index + 2] = p.lerp(245, 0, blend);
        image.pixels[index + 3] = 255;
      }
    }
    image.updatePixels();
    p.image(image, 0, 0, 300, 180);
  }, p => ({ image: p.createImage(150, 90) }));

  makeDemo("demo-curve", "A quadratic Bézier curve and its control polygon. Move the control point with the slider or arrow keys.", value => String(value), (p, controlY) => {
    p.stroke(neutral);
    p.strokeWeight(2);
    p.line(35, 145, 150, controlY);
    p.line(150, controlY, 265, 145);
    p.noFill();
    p.stroke(maroon);
    p.strokeWeight(4);
    p.bezier(35, 145, 150, controlY, 150, controlY, 265, 145);
    p.noStroke();
    p.fill(amber);
    p.circle(150, controlY, 12);
    p.fill(maroon);
    p.circle(35, 145, 8);
    p.circle(265, 145, 8);
  });

  makeDemo("demo-procedural", "A repeated animated wave pattern. Adjust its phase with the slider or arrow keys.", value => `${value}°`, (p, degrees) => {
    const phase = p.radians(degrees);
    p.noFill();
    p.stroke(maroon);
    p.strokeWeight(3);
    p.beginShape();
    for (let index = 0; index <= 60; index++) {
      const x = 15 + index * 4.5;
      const y = 90 + Math.sin(phase + index * 0.16) * 42;
      p.curveVertex(x, y);
    }
    p.endShape();
    p.noStroke();
    for (let index = 0; index < 9; index++) {
      const x = 30 + index * 30;
      const y = 90 + Math.sin(phase + index * 0.65) * 42;
      const size = 8 + (1 + Math.cos(phase + index * 0.65)) * 4;
      p.fill(index % 2 ? neutral : amber);
      p.circle(x, y, size);
    }
  });

  makeDemo("demo-color", "Three color swatches at different lightness values. Adjust hue with the slider or arrow keys.", value => `${value}°`, (p, hue) => {
    p.colorMode(p.HSB, 360, 100, 100);
    [88, 62, 34].forEach((lightness, index) => {
      const x = 42 + index * 76;
      p.noStroke();
      p.fill(hue, 70, lightness);
      p.rect(x, 44, 64, 92, 3);
      p.fill(0, 0, 25);
      p.textAlign(p.CENTER);
      p.textSize(11);
      p.text(`${lightness}%`, x + 32, 154);
    });
    p.colorMode(p.RGB, 255);
  });

  makeDemo("demo-filter", "A pixel motif beside its box-blurred version. Adjust blur strength with the slider or arrow keys.", value => `${value}%`, (p, strength) => {
    const source = [
      [0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 1, 1, 0, 0, 1, 1, 0], [0, 1, 0, 1, 1, 0, 1, 0],
      [0, 1, 0, 1, 1, 0, 1, 0], [0, 1, 1, 0, 0, 1, 1, 0],
      [0, 0, 1, 1, 1, 1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]
    ];
    p.noStroke();
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) neighbors += source[y + dy]?.[x + dx] ?? 0;
        }
        const original = source[y][x];
        const blurred = neighbors / 9;
        const shade = Math.round(255 * (1 - (original * (1 - strength / 100) + blurred * strength / 100)));
        p.fill(original ? maroon : "#ffffff");
        p.rect(36 + x * 15, 44 + y * 15, 15, 15);
        p.fill(shade);
        p.rect(174 + x * 15, 44 + y * 15, 15, 15);
      }
    }
    p.fill("#393333");
    p.textAlign(p.CENTER);
    p.textSize(11);
    p.text("Original", 96, 176);
    p.text("Box blur", 234, 176);
  });
})();
