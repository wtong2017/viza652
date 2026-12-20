(() => {
  const firstDay = "2026-08-24";
  const lastDay = "2026-12-03";
  const markers = new Map([
    ["2026-08-24", { kind: "term", label: "First day of classes" }],
    ["2026-09-07", { kind: "holiday", label: "Labor Day — no classes" }],
    ["2026-11-25", { kind: "holiday", label: "Reading day — no classes" }],
    ["2026-11-26", { kind: "holiday", label: "Thanksgiving — no classes" }],
    ["2026-11-27", { kind: "holiday", label: "Thanksgiving — no classes" }],
    ["2026-12-01", { kind: "redefined", label: "Redefined day — Friday schedule" }],
    ["2026-12-03", { kind: "term", label: "Last day of classes" }],
    ["2026-12-04", { kind: "holiday", label: "Reading day — no classes" }]
  ]);
  const dateFromKey = key => new Date(`${key}T00:00:00Z`);
  const dateKey = date => date.toISOString().slice(0, 10);
  const weeklyTopics = [
    "Introduction to Python", "Introduction to Processing",
    "Coordinates, vectors and trigonometry", "Affine transformations",
    "Matrices and linear algebra", "Interactive graphics",
    "3D transformations and projections", "Parametric and implicit functions",
    "Lines and curves", "Interpolation", "Procedural generation and animation",
    "Pixels and color", "Raster and vector graphics",
    "Image filtering and convolution", "Review and Maya scripting"
  ];
  function topicFor(date) {
    const week = Math.floor((dateFromKey(date) - dateFromKey(firstDay)) / (7 * 24 * 60 * 60 * 1000));
    return weeklyTopics[week];
  }
  const escapeCalendarText = text => text.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const meetings = [];
  for (const date = dateFromKey(firstDay); date <= dateFromKey(lastDay); date.setUTCDate(date.getUTCDate() + 1)) {
    const key = dateKey(date);
    const marker = markers.get(key);
    if ([2, 4].includes(date.getUTCDay()) && marker?.kind !== "holiday" && marker?.kind !== "redefined") {
      meetings.push(key);
    }
  }

  function calendarFile(now = new Date()) {
    const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VIZA 652//Fall 2026//EN",
      "CALSCALE:GREGORIAN", "X-WR-CALNAME:VIZA 652 Fall 2026",
      "BEGIN:VTIMEZONE", "TZID:America/Chicago",
      "BEGIN:DAYLIGHT", "DTSTART:19700308T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
      "TZOFFSETFROM:-0600", "TZOFFSETTO:-0500", "TZNAME:CDT", "END:DAYLIGHT",
      "BEGIN:STANDARD", "DTSTART:19701101T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
      "TZOFFSETFROM:-0500", "TZOFFSETTO:-0600", "TZNAME:CST", "END:STANDARD", "END:VTIMEZONE"
    ];
    for (const date of meetings) {
      const day = date.replace(/-/g, "");
      lines.push(
        "BEGIN:VEVENT", `UID:viza652-${day}@wtong2017.github.io`, `DTSTAMP:${stamp}`,
        `DTSTART;TZID=America/Chicago:${day}T100500`,
        `DTEND;TZID=America/Chicago:${day}T113500`,
        "SUMMARY:VIZA 652", "LOCATION:2PKR 2R",
        `DESCRIPTION:2024 syllabus suggestion (not a confirmed Fall 2026 topic): ${escapeCalendarText(topicFor(date))}`,
        "END:VEVENT"
      );
    }
    lines.push("END:VCALENDAR");
    return `${lines.map(line => {
      const parts = [line.slice(0, 75)];
      for (let offset = 75; offset < line.length; offset += 74) parts.push(` ${line.slice(offset, offset + 74)}`);
      return parts.join("\r\n");
    }).join("\r\n")}\r\n`;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { meetings, markers, calendarFile, topicFor };
  }
  if (typeof document === "undefined") return;

  const grid = document.getElementById("calendar-grid");
  const heading = document.getElementById("calendar-month");
  const previous = document.getElementById("calendar-previous");
  const next = document.getElementById("calendar-next");
  const meetingDates = new Set(meetings);
  let month = 7;

  function render() {
    const first = new Date(Date.UTC(2026, month, 1));
    const days = new Date(Date.UTC(2026, month + 1, 0)).getUTCDate();
    const rows = document.createDocumentFragment();
    heading.textContent = first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    for (let week = 0; week < Math.ceil((first.getUTCDay() + days) / 7); week++) {
      const row = document.createElement("tr");
      for (let weekday = 0; weekday < 7; weekday++) {
        const day = week * 7 + weekday - first.getUTCDay() + 1;
        const cell = document.createElement("td");
        if (day < 1 || day > days) {
          cell.className = "calendar-offterm";
          cell.setAttribute("aria-hidden", "true");
        } else {
          const date = new Date(Date.UTC(2026, month, day));
          const key = dateKey(date);
          const marker = markers.get(key);
          cell.dataset.date = key;
          if (key < firstDay || key > lastDay) cell.classList.add("calendar-offterm");
          const time = document.createElement("time");
          time.dateTime = key;
          time.className = "calendar-day";
          time.textContent = String(day);
          cell.append(time);
          if (marker) {
            const label = document.createElement("span");
            label.className = `calendar-marker calendar-marker-${marker.kind}`;
            label.textContent = marker.label;
            cell.append(label);
          }
          if (meetingDates.has(key)) {
            const event = document.createElement("span");
            event.className = "calendar-event";
            event.textContent = "VIZA 652 · 10:05–11:35 a.m. · 2PKR 2R";
            const topic = document.createElement("span");
            topic.className = "calendar-event-topic";
            topic.textContent = `Suggested topic: ${topicFor(key)}`;
            event.append(topic);
            cell.append(event);
          }
        }
        row.append(cell);
      }
      rows.append(row);
    }
    grid.replaceChildren(rows);
    previous.disabled = month === 7;
    next.disabled = month === 11;
  }

  previous.addEventListener("click", () => { if (month > 7) { month--; render(); } });
  next.addEventListener("click", () => { if (month < 11) { month++; render(); } });
  document.getElementById("calendar-download").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([calendarFile()], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "viza652-fall-2026.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
})();
