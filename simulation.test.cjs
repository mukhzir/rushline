const test = require("node:test");
const assert = require("node:assert/strict");
const { ticketsFor, simulate, compareCrews, shifts, clock, replayStart, atMinute } = require("./simulation.js");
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

test("tour bus peak and cook handoffs use the same half-open intervals as the queue", () => {
  const shift = simulate(ticketsFor("bus"), 2);
  assert.equal(replayStart(shift), 13);
  const peak = atMinute(shift, 13);
  assert.deepEqual(peak.counts, { upcoming: 4, waiting: 8, cooking: 2, ready: 2 });
  assert.equal(peak.next.id, 5);
  assert.equal(peak.upcoming.id, 13);
  const handoff = atMinute(shift, 15);
  assert.deepEqual(handoff.states.slice(2, 6), ["ready", "ready", "cooking", "cooking"]);
  assert.equal(handoff.next.id, 7);
  assert.equal(handoff.counts.waiting, 6);
});

test("every replay minute agrees with chart steps, staffing capacity and ticket totals", () => {
  for (const name of Object.keys(shifts)) {
    const tickets = ticketsFor(name);
    const end = simulate(tickets, 1).end;
    for (const cooks of [1, 2, 3, 4]) {
      const shift = simulate(tickets, cooks);
      for (let t = 0; t <= end; t++) {
        const point = shift.line.findLast(point => point.minute <= t);
        const { counts, next } = atMinute(shift, t);
        assert.equal(counts.waiting, point.waiting);
        assert.equal(Boolean(next), counts.waiting > 0);
        assert.ok(counts.cooking <= cooks);
        assert.equal(counts.cooking + counts.ready + counts.waiting + counts.upcoming, tickets.length);
        assert.equal(counts.ready, shift.rows.filter(row => row.finish <= t).length);
      }
    }
  }
});

test("a tied peak opens at the earliest minute and a quiet shift opens at its first arrival", () => {
  const shift = simulate([3, 3, 8, 8].map(arrival => ({ arrival, prep: 2 })), 1);
  assert.equal(replayStart(shift), 3);
  const quiet = simulate([{ arrival: 90, prep: 3 }], 1);
  assert.equal(replayStart(quiet), 90);
  assert.equal(atMinute(quiet, 89).states[0], "upcoming");
  assert.equal(atMinute(quiet, 90).states[0], "cooking");
  assert.equal(atMinute(quiet, 93).states[0], "ready");
  assert.equal(atMinute(quiet, 94).upcoming, null);
  assert.equal(replayStart(simulate([], 2)), 0);
  for (const t of [-1, 1.5, NaN]) assert.throws(() => atMinute(quiet, t), RangeError);
});

test("imported tickets keep their original IDs and still replay after midnight", () => {
  const csv = "dish,arrival_min,prep_min\nLate,240,60\n" + "Early,0,60\n".repeat(13);
  const shift = simulate(parse(csv), 1);
  const midnight = atMinute(shift, 720);
  assert.equal(midnight.next.id, 1);
  assert.deepEqual(midnight.counts, { upcoming: 0, waiting: 1, cooking: 1, ready: 12 });
  assert.equal(atMinute(shift, 840).counts.ready, 14);
});
