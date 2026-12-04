# Rushline

What happens when eight lunch orders hit the kitchen at once? Rushline replays 16 sample orders with different arrival patterns and crew sizes. The chart shows the queue as it forms. Open the ticket ledger to see exactly which cook handled each order and when.

[Try the live simulator](https://mukhzir.github.io/rushline/)

![Lunch wave with two cooks. The queue reaches six tickets and the kitchen finishes at 12:46 PM.](preview.png)

## Try a shift

Download or clone the project and open `index.html` in a browser. It works offline with no installation.

1. Select **Tour bus** and **1 cook**. Open **Order tickets** and find the eight orders stamped 12:12.
2. Switch to **2 cooks**. The dashed line keeps the original one-cook result on screen for comparison.
3. Try **Steady service**. The same dishes arrive farther apart. Compare the longest line across the two shifts.

## A sample result

For the built-in **Lunch wave**, changing only the crew produces the following results.

| Kitchen crew | Average wait before cooking | Most tickets waiting | Last order ready |
| --- | ---: | ---: | ---: |
| 1 cook | 24.1 min | 9 | 1:22 PM |
| 2 cooks | 6.6 min | 6 | 12:46 PM |

## How the simulation works

Tickets are served in arrival order. Each ticket goes to the first available cook, with the lower cook number breaking ties. Its start time is the later of the arrival time and the cook’s next free minute. The chart counts a ticket from arrival until cooking starts. Orders in progress have left the queue.

All three scenarios use the same dishes and prep times. Arrival times are illustrative, and each cook prepares one whole order at a time. The deterministic inputs let you repeat a staffing comparison exactly.

## Check the model

The simulation is in `simulation.js`; the browser controls and chart are in `app.js`. With Node.js 20 or later, run the checks from this folder.

```sh
node --test simulation.test.cjs
```

The checks cover simultaneous arrivals, cook handoffs, and the queue count against individual ticket records in all 12 scenario and staffing combinations.
