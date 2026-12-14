/* Inputs and outputs use minutes after noon. Ticket order breaks arrival ties. */
const Rushline = (() => {
  const shifts = {
    lunch: {
      label: "Lunch wave",
      arrivals: [0, 3, 6, 8, 9, 10, 10, 11, 12, 13, 15, 17, 20, 24, 28, 34],
    },
    steady: {
      label: "Steady service",
      arrivals: [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60],
    },
    bus: {
      label: "Tour bus",
      arrivals: [0, 4, 8, 12, 12, 12, 12, 12, 12, 12, 12, 13, 18, 22, 28, 33],
    },
  };

  const menu = [
    ["Grilled cheese", 5], ["Tomato soup", 3], ["Fish tacos", 7],
    ["House salad", 3], ["Turkey melt", 6], ["Pasta bowl", 8],
    ["Falafel wrap", 5], ["Rice bowl", 4],
  ];

  function ticketsFor(shift) {
    return shifts[shift].arrivals.map((arrival, i) => {
      const [dish, prep] = menu[i % menu.length];
      return { id: i + 1, dish, arrival, prep };
    });
  }

  function simulate(tickets, cooks) {
    if (!Number.isInteger(cooks) || cooks < 1) throw new RangeError("Choose at least one cook");
    const available = Array(cooks).fill(0);
    const rows = [...tickets].sort((a, b) => a.arrival - b.arrival).map(ticket => {
      const cook = available.indexOf(Math.min(...available));
      const start = Math.max(ticket.arrival, available[cook]);
      const finish = start + ticket.prep;
      available[cook] = finish;
      return { ...ticket, cook: cook + 1, start, finish, wait: start - ticket.arrival };
    });

    // Each wait spans [arrival, start). Combining simultaneous changes avoids
    // counting tickets that begin cooking at the instant another ticket arrives.
    const changes = new Map([[0, 0]]);
    for (const row of rows) {
      changes.set(row.arrival, (changes.get(row.arrival) || 0) + 1);
      changes.set(row.start, (changes.get(row.start) || 0) - 1);
    }
    const end = Math.max(...available);
    if (!changes.has(end)) changes.set(end, 0);
    let waiting = 0;
    const line = [...changes].sort(([a], [b]) => a - b).map(([minute, change]) => {
      waiting += change;
      return { minute, waiting };
    });
    return {
      rows, line, end,
      peak: Math.max(...line.map(point => point.waiting)),
      mean: rows.length ? rows.reduce((sum, row) => sum + row.wait, 0) / rows.length : 0,
    };
  }

  function replayStart(shift) {
    // With no queue, show the first arrival even if the shift starts after noon.
    if (!shift.peak) return shift.rows[0]?.arrival ?? 0;
    return shift.line.find(point => point.waiting === shift.peak).minute;
  }

  function atMinute(shift, minute) {
    if (!Number.isInteger(minute) || minute < 0) throw new RangeError("Choose a whole minute after noon");
    const counts = { upcoming: 0, waiting: 0, cooking: 0, ready: 0 };
    const states = shift.rows.map(row => {
      // A start or finish at this minute has already happened.
      const state = minute < row.arrival ? "upcoming"
        : minute < row.start ? "waiting"
        : minute < row.finish ? "cooking" : "ready";
      counts[state]++;
      return state;
    });
    const next = shift.rows[states.indexOf("waiting")] ?? null;
    const upcoming = shift.rows[states.indexOf("upcoming")] ?? null;
    return { counts, states, next, upcoming };
  }

  function compareCrews(tickets, maxWait) {
    if (!Number.isInteger(maxWait) || maxWait < 0) throw new RangeError("Choose a nonnegative wait in minutes");
    const required = Math.ceil(9 * tickets.length / 10);
    const crews = [1, 2, 3, 4].map(cooks => {
      const shift = simulate(tickets, cooks);
      const within = shift.rows.filter(row => row.wait <= maxWait).length;
      return { cooks, shift, within };
    });
    const first = crews.find(crew => tickets.length > 0 && crew.within >= required);
    return { crews, required, minimumCooks: first ? first.cooks : null };
  }

  function clock(minute) {
    const hour = (12 + Math.floor(minute / 60)) % 12 || 12;
    return hour + ":" + String(minute % 60).padStart(2, "0");
  }

  return { shifts, ticketsFor, simulate, compareCrews, replayStart, atMinute, clock };
})();

if (typeof module !== "undefined") module.exports = Rushline;
