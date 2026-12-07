const test = require("node:test");
const assert = require("node:assert/strict");
const { ticketsFor, simulate, compareCrews, shifts, clock } = require("./simulation.js");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { parse } = require("./csv.js");

test("the downloadable CSV reproduces the documented one- and two-cook shifts", () => {
  const tickets = parse(readFileSync(join(__dirname, "sample-shift.csv"), "utf8"));
  assert.equal(tickets.length, 8);
  for (const [cooks, mean, peak, end] of [[1, 12.375, 5, 44], [2, 2.125, 2, 23]]) {
    const result = simulate(tickets, cooks);
    assert.deepEqual([result.mean, result.peak, result.end], [mean, peak, end]);
  }
});

test("an arrival at a handoff does not create a phantom queue", () => {
  const result = simulate([{ arrival: 0, prep: 4 }, { arrival: 4, prep: 3 }], 1);
  assert.equal(result.peak, 0);
  assert.equal(result.mean, 0);
  assert.equal(result.end, 7);
});

test("a group arrival fills free cooks and the remaining tickets wait in order", () => {
  const tickets = [4, 6, 2, 3].map((prep, id) => ({ arrival: 3, prep, id }));
  const result = simulate(tickets, 2);
  assert.deepEqual(result.rows.map(row => row.start), [3, 3, 7, 9]);
  assert.deepEqual(result.rows.map(row => row.cook), [1, 2, 1, 1]);
  assert.equal(result.peak, 2);
  assert.equal(result.mean, 2.5);
  assert.equal(result.end, 12);
});

test("every chart matches the waiting intervals in the ticket ledger", () => {
  for (const shift of Object.keys(shifts)) {
    const tickets = ticketsFor(shift);
    let previousMean = Infinity;
    for (const cooks of [1, 2, 3, 4]) {
      const result = simulate(tickets, cooks);
      assert.equal(result.rows.length, 16);
      assert.ok(result.mean <= previousMean);
      previousMean = result.mean;
      for (const point of result.line) {
        assert.equal(point.waiting, result.rows.filter(r => r.arrival <= point.minute && r.start > point.minute).length);
      }
    }
  }
});

test("empty shifts, invalid staffing, and clock rollover", () => {
  assert.deepEqual(simulate([], 1), { rows: [], line: [{ minute: 0, waiting: 0 }], end: 0, peak: 0, mean: 0 });
  assert.throws(() => simulate([], 0), RangeError);
  assert.equal(clock(59), "12:59");
  assert.equal(clock(60), "1:00");
});

test("wait limit includes tickets that start exactly on the boundary", () => {
  const tickets = [0, 0].map(arrival => ({ arrival, prep: 5 }));
  assert.equal(compareCrews(tickets, 4).minimumCooks, 2);
  assert.equal(compareCrews(tickets, 5).minimumCooks, 1);
});

test("use exact ticket counts for the 90 percent target", () => {
  function shiftWithLateTickets(onTime, late) {
    return Array.from({ length: onTime + late }, (_, i) => ({ arrival: Math.min(i, onTime - 1), prep: 1 }));
  }
  assert.equal(compareCrews(shiftWithLateTickets(9, 1), 0).minimumCooks, 1);
  const almost = compareCrews(shiftWithLateTickets(89, 10), 0);
  assert.equal(almost.required, 90);
  assert.equal(almost.crews[0].within, 89);
  assert.equal(almost.minimumCooks, 2);
  assert.equal(compareCrews([], 5).minimumCooks, null);
});

test("compare all four crews on the same lunch and tour bus tickets", () => {
  const lunch = compareCrews(ticketsFor("lunch"), 5);
  assert.deepEqual(lunch.crews.map(crew => crew.within), [3, 6, 14, 16]);
  assert.equal(lunch.minimumCooks, 4);
  const bus = compareCrews(ticketsFor("bus"), 5);
  assert.deepEqual(bus.crews.map(crew => crew.within), [4, 6, 9, 12]);
  assert.equal(bus.minimumCooks, null);
  assert.equal(compareCrews(ticketsFor("bus"), 10).minimumCooks, 4);
});
