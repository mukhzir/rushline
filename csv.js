const RushlineCsv = (() => {
  const header = ["dish", "arrival_min", "prep_min"];

  function minutes(value, name, minimum, maximum, line) {
    const digits = value.trim();
    const number = Number(digits);
    if (!/^\d+$/.test(digits) || number < minimum || number > maximum) {
      throw new Error(`Row ${line}: ${name} must be a whole number from ${minimum} to ${maximum}.`);
    }
    return number;
  }

  function parse(text) {
    if (typeof text !== "string") throw new TypeError("Expected CSV text.");
    if (text.length > 128 * 1024) throw new Error("CSV exceeds the 131,072-character limit.");

    // A final newline lets the same logic finish the last record at end of input.
    const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
    const tickets = [];
    let hasHeader = false;
    let line = 1;
    let rowStart = 1;
    let fields = [];
    let value = "";
    let state = "plain";

    function finishRow() {
      if (fields.length === 0 && state === "plain" && value.trim() === "") return;
      fields.push(value);
      if (!hasHeader) {
        if (fields.length !== header.length || header.some((name, i) => fields[i] !== name)) {
          throw new Error(`Row ${rowStart}: expected the header ${header.join(",")}.`);
        }
        hasHeader = true;
        return;
      }
      if (fields.length !== header.length) throw new Error(`Row ${rowStart}: expected 3 columns.`);
      if (tickets.length === 100) throw new Error(`Row ${rowStart}: at most 100 tickets are allowed.`);
      const dish = fields[0].trim();
      if (!dish) throw new Error(`Row ${rowStart}: dish cannot be empty.`);
      const arrival = minutes(fields[1], "arrival_min", 0, 240, rowStart);
      const prep = minutes(fields[2], "prep_min", 1, 60, rowStart);
      tickets.push({ id: tickets.length + 1, dish, arrival, prep });
    }

    for (let i = 0; i < source.length; i++) {
      const char = source[i];
      if (state === "quoted") {
        if (char !== '"') {
          value += char;
          if (char === "\n") line++;
        } else if (source[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          state = "closed";
        }
      } else if (char === "\n") {
        finishRow();
        fields = [];
        value = "";
        state = "plain";
        rowStart = ++line;
      } else if (char === ",") {
        fields.push(value);
        value = "";
        state = "plain";
      } else if (state === "closed") {
        throw new Error(`Row ${rowStart}: expected a comma or newline after the closing quote.`);
      } else if (char === '"') {
        if (value.length) throw new Error(`Row ${rowStart}: unexpected quote in an unquoted field.`);
        state = "quoted";
      } else {
        value += char;
      }
    }
    if (state === "quoted") throw new Error(`Row ${rowStart}: missing closing quote.`);
    if (!hasHeader) throw new Error(`Missing CSV header. Expected ${header.join(",")}.`);
    if (!tickets.length) throw new Error("Add at least one ticket below the header.");
    return tickets;
  }

  return { parse };
})();

if (typeof module !== "undefined") module.exports = RushlineCsv;
