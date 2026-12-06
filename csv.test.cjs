const test = require("node:test");
const assert = require("node:assert/strict");
const { parse } = require("./csv.js");

const header = "dish,arrival_min,prep_min";

test("reads BOM and CRLF, keeping file order, duplicate arrivals, and sequential IDs", () => {
  const csv = '\uFEFF' + header + '\r\nRamen,240,60\r\n"Soup, red",0,1\r\n"Chef\'s ""special""",0,06';
  assert.deepEqual(parse(csv), [
    { id: 1, dish: "Ramen", arrival: 240, prep: 60 },
    { id: 2, dish: "Soup, red", arrival: 0, prep: 1 },
    { id: 3, dish: 'Chef\'s "special"', arrival: 0, prep: 6 },
  ]);
});

test("skips whitespace-only lines and preserves newlines within quoted dishes", () => {
  const csv = `\n${header}\n \t\n"Herbs\r\n& rice", 7 , 3 \n\n`;
  assert.deepEqual(parse(csv), [{ id: 1, dish: "Herbs\n& rice", arrival: 7, prep: 3 }]);
});

test("reports blank or incorrect headers, missing tickets, and ragged records", () => {
  assert.throws(() => parse(""), /missing CSV header/i);
  assert.throws(() => parse("\narrival_min,dish,prep_min\n0,Pizza,4"), /Row 2:.*header/);
  assert.throws(() => parse(`${header},extra`), /Row 1:.*header/);
  assert.throws(() => parse(`${header}\n\n`), /at least one ticket/);
  for (const row of ["Salad,4", "Salad,4,3,"]) {
    assert.throws(() => parse(`${header}\n${row}`), /Row 2: expected 3 columns/);
  }
  assert.throws(() => parse(`${header}\n" ",1,2`), /Row 2: dish/);
});

test("requires whole decimal minutes in range and cites the physical line", () => {
  for (const arrival of ["", "-1", "241", "1.5", "0x10", "1e2", "NaN"]) {
    assert.throws(() => parse(`${header}\n"Two\nlines",1,1\nPasta,${arrival},4`),
      /Row 4: arrival_min.*0 to 240/);
  }
  for (const prep of ["", "0", "61", "-2", "3.5"]) {
    assert.throws(() => parse(`${header}\nPasta,0,${prep}`), /Row 2: prep_min.*1 to 60/);
  }
});

test("rejects unclosed quotes, stray quotes, and text after a quoted field", () => {
  for (const row of ['"Unclosed,4,3', 'Bad"quote,4,3', '"Salad"x,4,3']) {
    assert.throws(() => parse(`${header}\n\n${row}`), /Row 3:.*quot/i);
  }
});

test("enforces the file and row limits while permitting a long valid schedule", () => {
  const longestShift = Array(100).fill("Stew,240,60");
  const csv = [header, ...longestShift].join("\n");
  assert.equal(parse(csv).length, 100);
  assert.throws(() => parse(csv + "\nLast,0,1"), /Row 102:.*100 tickets/);
  assert.throws(() => parse("a".repeat(128 * 1024 + 1)), /character limit/);
});
