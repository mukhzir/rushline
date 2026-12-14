const byId = id => document.getElementById(id);
const svgNamespace = "http://www.w3.org/2000/svg";
let importedShift = null;
let selectionVersion = 0;

function sourceName() {
  const shift = byId("shift").value;
  return shift === "custom" ? importedShift.name : Rushline.shifts[shift].label;
}

function periodAndDay(minute) {
  const fromMidnight = 12 * 60 + minute;
  const period = fromMidnight % 1440 < 720 ? "AM" : "PM";
  const day = 1 + Math.floor(fromMidnight / 1440);
  return day === 1 ? period : period + " · day " + day;
}

function orderCount(tickets) {
  return tickets.length + (tickets.length === 1 ? " order" : " orders");
}

function svgElement(tag, attributes, text) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

function drawChart(baseline, selected, cooks, seek) {
  const plot = byId("plot");
  plot.replaceChildren();
  const left = 28, right = 585, top = 18, bottom = 186;
  const last = Math.max(baseline.end, selected.end);
  const steps = [15, 30, 60, 120, 180, 240, 360, 720, 1440, 2880];
  const timeStep = last <= 75 ? 15 : steps.find(step => step >= last / 4);
  const end = Math.max(timeStep, Math.ceil(last / timeStep) * timeStep);
  const elapsedHours = end >= 720;
  byId("axis-note").hidden = !elapsedHours;
  const tickSize = Math.max(1, Math.ceil(baseline.peak / 4));
  const maxQueue = Math.max(tickSize, Math.ceil(baseline.peak / tickSize) * tickSize);
  const x = minute => left + (right - left) * minute / end;
  const y = waiting => bottom - (bottom - top) * waiting / maxQueue;

  for (let q = 0; q <= maxQueue; q += tickSize) {
    plot.append(svgElement("line", { x1: left, x2: right, y1: y(q), y2: y(q), stroke: "#d7d9cc" }));
    plot.append(svgElement("text", { x: left - 9, y: y(q) + 4, "text-anchor": "end" }, q));
  }
  for (let t = 0; t <= end; t += timeStep) {
    const time = elapsedHours ? (t / 60) + "h" : Rushline.clock(t);
    plot.append(svgElement("text", { x: x(t), y: bottom + 24, "text-anchor": "middle" }, time));
  }

  function stepPath(line) {
    let path = "M " + x(0) + " " + y(0);
    for (const point of line) path += " H " + x(point.minute) + " V " + y(point.waiting);
    return path + " H " + x(end);
  }

  if (cooks > 1) {
    plot.append(svgElement("path", { d: stepPath(baseline.line), fill: "none", stroke: "#ad3828", "stroke-width": 2.5, "stroke-dasharray": "7 5" }));
  }
  plot.append(svgElement("path", { d: stepPath(selected.line), fill: "none", stroke: "#193d3b", "stroke-width": 3.5, "stroke-linejoin": "round" }));

  const guide = svgElement("line", {
    y1: top, y2: bottom, stroke: "#506362", "stroke-dasharray": "3 3", "stroke-width": 1.5,
  });
  const dot = svgElement("circle", { r: 6, fill: "#193d3b", stroke: "#fffdf6", "stroke-width": 2 });
  plot.append(guide, dot);
  const chart = byId("chart");
  chart.onclick = event => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(chart.getScreenCTM().inverse());
    const minute = Math.round((point.x - left) * end / (right - left));
    seek(Math.max(0, Math.min(minute, last)));
  };
  return (minute, waiting) => {
    guide.setAttribute("x1", x(minute));
    guide.setAttribute("x2", x(minute));
    dot.setAttribute("cx", x(minute));
    dot.setAttribute("cy", y(waiting));
  };
}

function bindReplay(baseline, selected, cooks, rows, keepMinute) {
  const slider = byId("minute");
  const jump = byId("jump-peak");
  const peak = Rushline.replayStart(selected);
  const time = minute => Rushline.clock(minute) + " " + periodAndDay(minute);
  // Keep the same time scale for every crew, even after a faster crew finishes.
  slider.max = baseline.end;
  byId("replay-end").textContent = time(baseline.end);
  jump.disabled = !selected.peak;
  jump.textContent = selected.peak ? "Jump to peak" : "No queue";
  const mark = drawChart(baseline, selected, cooks, seek);

  function nextAction({ counts, next, upcoming }) {
    if (next) {
      const number = String(next.id).padStart(2, "0");
      return "Next up · #" + number + " " + next.dish + " starts at " + time(next.start) + ".";
    }
    if (upcoming) return "No line. The next order arrives at " + time(upcoming.arrival) + ".";
    return counts.cooking ? "Every order has started cooking." : "All orders are ready.";
  }

  function seek(minute) {
    const moment = Rushline.atMinute(selected, minute);
    const { counts, states } = moment;
    const summary = counts.waiting + " waiting · " + counts.cooking + " cooking · " + counts.ready + " ready";
    slider.value = minute;
    slider.setAttribute("aria-valuetext", time(minute) + ", " + summary);
    byId("replay-clock").textContent = time(minute);
    byId("counts").textContent = summary;
    byId("next-ticket").textContent = nextAction(moment);
    byId("status-time").textContent = "At " + time(minute);
    rows.forEach((row, i) => {
      const cell = row.cells[2];
      if (cell.dataset.state === states[i]) return;
      cell.dataset.state = states[i];
      cell.textContent = states[i];
    });
    mark(minute, counts.waiting);
  }

  slider.oninput = () => seek(Number(slider.value));
  jump.onclick = () => {
    seek(peak);
    slider.focus();
  };
  seek(keepMinute ? Number(slider.value) : peak);
}

function renderStaffing(comparison, total) {
  const cards = comparison.crews.map(({ cooks, within }) => {
    const card = document.createElement("div");
    const label = document.createElement("dt");
    label.textContent = cooks === 1 ? "1 cook" : cooks + " cooks";
    const count = document.createElement("dd");
    count.textContent = within + " of " + total;
    const bar = document.createElement("span");
    bar.className = "crew-bar";
    bar.setAttribute("aria-hidden", "true");
    bar.style.setProperty("--within", (100 * within / total) + "%");
    count.append(bar);
    card.append(label, count);
    return card;
  });
  byId("crew-counts").replaceChildren(...cards);
  const minimum = comparison.minimumCooks;
  const required = comparison.required + " of " + total + " needed";
  byId("staffing-result").textContent = minimum
    ? "Smallest crew meeting the target: " + minimum + (minimum === 1 ? " cook" : " cooks") + " (" + required + ")."
    : "All four crew sizes fall short (" + required + ").";
}

function render(keepMinute = false) {
  const cooks = Number(byId("cooks").value);
  const shift = byId("shift").value;
  const tickets = shift === "custom" ? importedShift.tickets : Rushline.ticketsFor(shift);
  const plan = Rushline.compareCrews(tickets, Number(byId("wait-limit").value));
  const baseline = plan.crews[0].shift;
  const selected = plan.crews[cooks - 1].shift;
  renderStaffing(plan, tickets.length);
  const crew = cooks === 1 ? "1 cook" : cooks + " cooks";

  byId("mean").textContent = selected.mean.toFixed(1);
  byId("peak").textContent = selected.peak;
  byId("ticket-unit").textContent = selected.peak === 1 ? "ticket" : "tickets";
  byId("end").textContent = Rushline.clock(selected.end);
  byId("end-period").textContent = periodAndDay(selected.end);
  byId("ticket-count").textContent = orderCount(tickets);
  const legend = byId("legend");
  const current = document.createElement("span");
  current.textContent = crew;
  legend.replaceChildren(current);
  if (cooks > 1) {
    const reference = document.createElement("span");
    reference.className = "baseline";
    reference.textContent = "1-cook baseline";
    legend.append(reference);
  }
  let comparison = "This is the one-cook baseline. Add a cook to compare the same tickets.";
  if (cooks > 1) {
    const saved = baseline.mean - selected.mean;
    if (saved === 0) {
      comparison = "With " + crew + ", average wait stays the same as with one cook.";
    } else if (saved < 0.05) {
      comparison = "With " + crew + ", average wait falls by less than 0.1 minute versus one cook.";
    } else {
      comparison = "With " + crew + ", each ticket waits " + saved.toFixed(1)
        + " fewer minutes on average than with one cook.";
    }
  }
  byId("comparison").textContent = comparison;
  byId("chart-desc").textContent = sourceName() + ". With " + crew
    + ", the line peaks at " + selected.peak + " waiting. With one cook it peaks at " + baseline.peak + ".";

  function ticketTime(minute) {
    const time = Rushline.clock(minute);
    return shift === "custom" ? time + " " + periodAndDay(minute) : time;
  }
  const rows = selected.rows.map(row => {
    const tr = document.createElement("tr");
    const cells = [String(row.id).padStart(2, "0"), row.dish, "", ticketTime(row.arrival),
      row.cook, ticketTime(row.start), row.wait + " min", ticketTime(row.finish)];
    for (const value of cells) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    return tr;
  });
  byId("tickets").replaceChildren(...rows);
  bindReplay(baseline, selected, cooks, rows, keepMinute);
}

function importStatus(text, state = "ready") {
  const status = byId("import-status");
  status.dataset.state = state;
  status.textContent = text;
}

async function importFile(event) {
  const input = event.currentTarget;
  const file = input.files[0];
  if (!file) return;
  input.value = ""; // Allow the same file to be selected after it is edited.
  const version = ++selectionVersion;
  importStatus("Reading " + file.name + "…");
  try {
    if (file.size > 512 * 1024) throw new Error("The CSV file is too large. Use up to 100 orders.");
    const bytes = await file.arrayBuffer();
    if (version !== selectionVersion) return;
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new Error("Save the CSV as UTF-8 and try again.");
    }
    const tickets = RushlineCsv.parse(text);
    importedShift = { name: file.name, tickets };
    const option = byId("custom-option");
    option.disabled = false;
    option.hidden = false;
    byId("shift").value = "custom";
    render();
    importStatus("Showing " + file.name + " · " + orderCount(tickets) + ".");
  } catch (error) {
    if (version === selectionVersion) {
      importStatus("Could not import " + file.name + ". " + error.message + " Still showing " + sourceName() + ".", "error");
    }
  }
}

byId("shift-file").addEventListener("change", importFile);
byId("shift").addEventListener("change", () => {
  selectionVersion += 1; // A deliberate shift change takes priority over a pending file read.
  render();
  importStatus("Showing " + sourceName() + ".");
});
byId("cooks").addEventListener("change", () => render(true));
byId("wait-limit").addEventListener("change", () => render(true));
render();
