// SPDX-FileCopyrightText: Contributors to the Gardener project
// SPDX-License-Identifier: Apache-2.0

import type uPlot from "uplot";
import type { SamplePair, SampleStream } from "../api/types";

// buildPlotData turns a matrix into uPlot's column layout over the query time
// grid. The x axis has one slot per step from start to end, and each series
// gets a value column that is null wherever it has no sample. uPlot breaks a
// line only at null values, so a step without data shows as a gap, as in the
// Prometheus UI.
export function buildPlotData(
  series: SampleStream[],
  start: number,
  end: number,
  step: number,
): uPlot.AlignedData {
  const xs = gridTimestamps(start, end, step);
  const columns: (number | null)[][] = [xs];
  for (const s of series) {
    columns.push(sampleColumn(s.values, xs, step));
  }
  return columns as uPlot.AlignedData;
}

// slotTolerance is the fraction of a step by which a timestamp may miss a grid
// slot and still count as on it. It absorbs floating point rounding between
// the timestamps the server returns and the grid the browser computes.
const slotTolerance = 1 / 100;

// gridTimestamps returns every step from start up to and including end. Each
// slot is computed as start + i * step rather than by adding step repeatedly,
// so rounding does not accumulate and push the last slot past end.
function gridTimestamps(start: number, end: number, step: number): number[] {
  const slots = Math.floor((end - start) / step + slotTolerance) + 1;
  const xs: number[] = [];
  for (let i = 0; i < slots; i++) {
    xs.push(start + i * step);
  }
  return xs;
}

// sampleColumn walks the grid slots and the sorted samples together and puts
// each sample in the first slot it fits, leaving every other slot null. A
// sample that misses its slot by more than the tolerance moves to the next
// slot instead of being dropped.
function sampleColumn(values: SamplePair[], xs: number[], step: number): (number | null)[] {
  const col: (number | null)[] = new Array(xs.length).fill(null);
  let read = 0;
  for (let slot = 0; slot < xs.length; slot++) {
    if (read < values.length && fitsSlot(values[read][0], xs[slot], step)) {
      col[slot] = parseFloat(values[read][1]);
      read++;
    }
  }
  return col;
}

// fitsSlot reports whether a sample timestamp belongs in the slot at slotTime,
// that is whether it is not later than slotTime plus the tolerance.
function fitsSlot(timestamp: number, slotTime: number, step: number): boolean {
  return timestamp < slotTime + step * slotTolerance;
}
