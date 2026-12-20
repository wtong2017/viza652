(() => {
  const ns = "http://www.w3.org/2000/svg";
  const maroon = "#500000";
  const muted = "#b9a2a2";

  function shape(parent, tag, attributes) {
    const element = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    parent.append(element);
  }

  const demos = {
    sorting(svg, value) {
      const sizes = value ? [26, 34, 42, 50, 58] : [50, 26, 58, 34, 42];
      sizes.forEach((size, index) => shape(svg, "rect", {
        x: 4 + index * 59, y: 120 - size, width: size, height: size,
        fill: index % 2 ? muted : maroon
      }));
      return value ? "Sorted" : "Mixed";
    },
    polygon(svg, value) {
      const points = Array.from({ length: value }, (_, index) => {
        const angle = index * 2 * Math.PI / value - Math.PI / 2;
        return `${150 + 68 * Math.cos(angle)},${90 + 68 * Math.sin(angle)}`;
      }).join(" ");
      shape(svg, "polygon", { points, fill: "#eee2e2", stroke: maroon, "stroke-width": 3 });
      return String(value);
    },
    transform(svg, value) {
      shape(svg, "rect", { x: 105, y: 45, width: 90, height: 90, fill: "none", stroke: muted, "stroke-dasharray": "5 4" });
      shape(svg, "rect", { x: 105, y: 45, width: 90, height: 90, fill: maroon, opacity: ".8", transform: `rotate(${value} 150 90)` });
      return `${value}°`;
    },
    drawing(svg, value) {
      const points = [];
      for (let x = 25; x <= 25 + value * 2.5; x += 2.5) {
        const y = 90 + 38 * Math.sin((x - 25) / 35);
        points.push(`${x},${y}`);
      }
      shape(svg, "polyline", { points: points.join(" "), fill: "none", stroke: maroon, "stroke-width": 5, "stroke-linecap": "round", "stroke-linejoin": "round" });
      return `${value}%`;
    },
    orbit(svg, value) {
      const angle = value * Math.PI / 180;
      shape(svg, "ellipse", { cx: 150, cy: 90, rx: 100, ry: 58, fill: "none", stroke: muted, "stroke-width": 2 });
      shape(svg, "circle", { cx: 150, cy: 90, r: 22, fill: maroon });
      shape(svg, "circle", { cx: 150 + 100 * Math.cos(angle), cy: 90 + 58 * Math.sin(angle), r: 10, fill: "#a7802a" });
      return `${value}°`;
    },
    blobs(svg, value) {
      for (let y = 3; y < 180; y += 6) {
        for (let x = 3; x < 300; x += 6) {
          const field = [-1, 1].reduce((sum, side) => {
            const dx = x - (150 + side * value / 2);
            return sum + 1600 / Math.max(1, dx * dx + (y - 90) ** 2);
          }, 0);
          if (field >= 1) shape(svg, "rect", { x: x - 3, y: y - 3, width: 6, height: 6, fill: maroon });
        }
      }
      return String(value);
    },
    curve(svg, value) {
      shape(svg, "path", { d: `M 35 145 L 150 ${value} L 265 145`, fill: "none", stroke: muted, "stroke-dasharray": "5 4" });
      shape(svg, "path", { d: `M 35 145 Q 150 ${value} 265 145`, fill: "none", stroke: maroon, "stroke-width": 4 });
      [[35, 145], [150, value], [265, 145]].forEach(([cx, cy]) => shape(svg, "circle", { cx, cy, r: 5, fill: maroon }));
      return String(value);
    },
    procedural(svg, value) {
      const phase = value * Math.PI / 180;
      for (let i = 0; i < 9; i++) {
        const x = 30 + i * 30;
        const y = 90 + 42 * Math.sin(phase + i * .65);
        const radius = 8 + 4 * (1 + Math.cos(phase + i * .65));
        shape(svg, "circle", { cx: x, cy: y, r: radius, fill: i % 2 ? muted : maroon });
      }
      return `${value}°`;
    },
    color(svg, value) {
      [100, 65, 30].forEach((lightness, index) => shape(svg, "rect", {
        x: 48 + index * 70, y: 45, width: 70, height: 90,
        fill: `hsl(${value} 80% ${lightness}%)`
      }));
      return `${value}°`;
    },
    filter(svg, value) {
      const pixels = [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
        [0, 1, 0, 1, 1, 0, 1, 0],
        [0, 1, 0, 1, 1, 0, 1, 0],
        [0, 1, 1, 0, 0, 1, 1, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0]
      ];
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          let sum = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) sum += pixels[y + dy]?.[x + dx] ?? 0;
          }
          const darkness = pixels[y][x] * (1 - value / 100) + sum / 9 * value / 100;
          const shade = Math.round(255 * (1 - darkness));
          shape(svg, "rect", { x: 86 + x * 16, y: 26 + y * 16, width: 16, height: 16, fill: `rgb(${shade},${shade},${shade})` });
        }
      }
      return `${value}%`;
    }
  };

  for (const [name, render] of Object.entries(demos)) {
    const svg = document.getElementById(`demo-${name}`);
    const control = document.getElementById(`${name}-control`);
    const output = document.getElementById(`${name}-value`);
    const update = () => {
      svg.replaceChildren();
      output.textContent = render(svg, Number(control.value));
    };
    control.addEventListener("input", update);
    update();
    control.disabled = false;
  }
})();
