const byId = id => document.getElementById(id);
const svgNamespace = "http://www.w3.org/2000/svg";

function svgElement(tag, attributes, text) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

function drawChart(baseline, selected, cooks) {
  const plot = byId("plot");
  plot.replaceChildren();
  const left = 28, right = 585, top = 18, bottom = 186;
  const end = Math.max(15, Math.ceil(baseline.end / 15) * 15);
  const tickSize = Math.max(1, Math.ceil(baseline.peak / 4));
  const maxQueue = Math.max(tickSize, Math.ceil(baseline.peak / tickSize) * tickSize);
  const x = minute => left + (right - left) * minute / end;
  const y = waiting => bottom - (bottom - top) * waiting / maxQueue;

  for (let q = 0; q <= maxQueue; q += tickSize) {
    plot.append(svgElement("line", { x1: left, x2: right, y1: y(q), y2: y(q), stroke: "#d7d9cc" }));
    plot.append(svgElement("text", { x: left - 9, y: y(q) + 4, "text-anchor": "end" }, q));
  }
  const timeStep = end > 75 ? 30 : 15;
  for (let t = 0; t <= end; t += timeStep) {
    plot.append(svgElement("text", { x: x(t), y: bottom + 24, "text-anchor": "middle" }, Rushline.clock(t)));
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
}

function render() {
  const cooks = Number(byId("cooks").value);
  const shift = byId("shift").value;
  const tickets = Rushline.ticketsFor(shift);
  const baseline = Rushline.simulate(tickets, 1);
  const selected = Rushline.simulate(tickets, cooks);
  const crew = cooks === 1 ? "1 cook" : cooks + " cooks";

  byId("mean").textContent = selected.mean.toFixed(1);
  byId("peak").textContent = selected.peak;
  byId("ticket-unit").textContent = selected.peak === 1 ? "ticket" : "tickets";
  byId("end").textContent = Rushline.clock(selected.end);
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
  const saved = (baseline.mean - selected.mean).toFixed(1);
  byId("comparison").textContent = cooks === 1
    ? "This is the one-cook baseline. Add a cook to compare the same tickets."
    : "With " + crew + ", each ticket waits " + saved + " fewer minutes on average than with one cook.";
  byId("chart-desc").textContent = Rushline.shifts[shift].label + ". With " + crew
    + ", the line peaks at " + selected.peak + " waiting. With one cook it peaks at " + baseline.peak + ".";
  drawChart(baseline, selected, cooks);

  const rows = selected.rows.map(row => {
    const tr = document.createElement("tr");
    const cells = [String(row.id).padStart(2, "0"), row.dish, Rushline.clock(row.arrival),
      row.cook, Rushline.clock(row.start), row.wait + " min", Rushline.clock(row.finish)];
    for (const value of cells) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    return tr;
  });
  byId("tickets").replaceChildren(...rows);
}

byId("shift").addEventListener("change", render);
byId("cooks").addEventListener("change", render);
render();
