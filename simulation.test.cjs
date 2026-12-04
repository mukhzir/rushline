const test = require("node:test");
const assert = require("node:assert/strict");
const { ticketsFor, simulate, shifts, clock } = require("./simulation.js");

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
