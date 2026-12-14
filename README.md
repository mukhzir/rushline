# Rushline

What happens when eight lunch orders hit the kitchen at once? Rushline replays built-in lunch shifts or a CSV of your own tickets with one to four cooks. Click the chart to see which orders are waiting, cooking, or ready at any minute.

[Try the live simulator](https://mukhzir.github.io/rushline/)

![The imported eight-ticket sample with two cooks. The kitchen reaches a peak of two tickets waiting and finishes at 12:23 PM.](preview.png)

## Try a shift

Download or clone the project and open `index.html` in a browser. It works offline with no installation.

1. Select **Tour bus** and **1 cook**. Open **Order tickets** and find the eight orders stamped 12:12.
2. Switch to **2 cooks**. The dashed line keeps the original one-cook result on screen for comparison.
3. Try **Steady service**. The same dishes arrive farther apart. Compare the longest line across the two shifts.

## Replay the peak

Select **Tour bus** and **2 cooks**, then **Jump to peak**. At 12:13 PM, eight tickets are waiting, two are cooking, and two are ready. Move the slider forward two minutes. Both cooks finish at 12:15 and immediately start the turkey melt and pasta bowl. The line drops to six.

Click the chart or use the slider’s arrow keys to move by a minute. Open **Order tickets** to follow a particular dish. Change the crew to compare the same moment with more or fewer cooks. The timeline runs from noon through the last one-cook order so you can see how early a larger crew finishes.

A new shift opens at the first minute of its longest line. If nobody waits, it opens at the first arrival. Tickets that start at the selected minute already count as cooking, and tickets that finish then count as ready.

## How many cooks hit a wait target?

Select **Lunch wave** and leave the wait limit at **5 minutes**. With three cooks, 14 of 16 tickets start cooking within the limit. The shift needs 15 on time to reach 90%, so a fourth cook makes the difference. On **Tour bus**, even four cooks only start 12 of 16 within five minutes. Change the limit to ten minutes and all 16 qualify with four cooks.

The staffing comparison replays the same tickets for each crew, including imported shifts. A ticket counts if cooking begins at or before the limit. The chart and ledger continue to show the crew you chose under **Kitchen crew**.

## Bring your own tickets

Download the sample from the simulator, then select it in the file picker. Its eight orders wait an average of **12.4 minutes with one cook** and **2.1 minutes with two**. The last order is ready at 12:44 PM or 12:23 PM, respectively. Edit the arrival times or prep times in the file and import it again to see what changes. [Sample CSV](sample-shift.csv)

```csv
dish,arrival_min,prep_min
Tomato soup,0,4
Turkey melt,0,7
"Tacos, salsa verde",3,6
```

Use the header shown above. Each row represents one ticket. Arrival is a whole number of minutes after noon (0–240), and prep is a whole number of minutes of work (1–60). The simulator accepts up to 100 tickets per file. Tickets with the same arrival time enter the queue in file order. The browser reads the file locally and drops it when you reload the page.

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

The simulation is in `simulation.js`, CSV validation is in `csv.js`, and the browser controls and chart are in `app.js`. With Node.js 20 or later, run the checks from this folder.

```sh
node --test simulation.test.cjs csv.test.cjs
```

The checks cover the CSV format, invalid ticket data, simultaneous arrivals, cook handoffs, and the queue count against individual ticket records in all 12 built-in scenario and staffing combinations.

The replay tests compare every minute with the chart for all 12 combinations. For the browser checks, run `python3 -m http.server 8765 --bind 127.0.0.1` in the project folder and open [the replay checks](http://127.0.0.1:8765/tests/replay.html). GitHub Actions runs them in Chrome at desktop and phone widths.
