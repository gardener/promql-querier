// SPDX-FileCopyrightText: Contributors to the Gardener project
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import type { SampleStream } from "../api/types";
import { buildPlotData } from "./plotData";

function stream(values: [number, string][]): SampleStream {
  return { metric: {}, values };
}

describe("buildPlotData", () => {
  it("spans the grid from start to end by step regardless of the data", () => {
    const [xs] = buildPlotData([stream([[20, "1"]])], 0, 50, 10);
    expect(xs).toEqual([0, 10, 20, 30, 40, 50]);
  });

  it("leaves null slots where a window has no samples so the line breaks", () => {
    const data = buildPlotData(
      [
        stream([
          [0, "1"],
          [10, "2"],
          [40, "5"],
          [50, "6"],
        ]),
      ],
      0,
      50,
      10,
    );
    expect(data[1]).toEqual([1, 2, null, null, 5, 6]);
  });

  it("aligns disjoint series onto the shared grid with null where each has no sample", () => {
    const data = buildPlotData([stream([[0, "1"]]), stream([[20, "9"]])], 0, 20, 10);
    expect(data[0]).toEqual([0, 10, 20]);
    expect(data[1]).toEqual([1, null, null]);
    expect(data[2]).toEqual([null, null, 9]);
  });

  it("keeps the last slot when adding the step repeatedly would overshoot end", () => {
    // 0.1 + 0.1 + 0.1 is 0.30000000000000004, which is greater than 0.3.
    const [xs] = buildPlotData([], 0, 0.3, 0.1);
    expect(xs).toHaveLength(4);
    expect(xs[3]).toBeCloseTo(0.3);
  });

  it("places a sample sitting within step/100 before a slot on that slot", () => {
    const data = buildPlotData([stream([[10.05, "2"]])], 0, 20, 10);
    expect(data[1]).toEqual([null, 2, null]);
  });

  it("moves a sample that misses its slot to the next slot instead of dropping it", () => {
    const data = buildPlotData([stream([[10.5, "2"]])], 0, 20, 10);
    expect(data[1]).toEqual([null, null, 2]);
  });

  it("keeps every sample even when samples are spaced wider than the step", () => {
    // last_over_time(...[10h:12h]) style: samples far apart on a fine grid. Both
    // samples must appear; the slots between them stay null so the line breaks.
    const data = buildPlotData(
      [
        stream([
          [0, "1"],
          [40, "9"],
        ]),
      ],
      0,
      40,
      10,
    );
    expect(data[1]).toEqual([1, null, null, null, 9]);
  });

  it("renders a non-numeric value as NaN so uPlot treats it as a gap", () => {
    const data = buildPlotData([stream([[0, "NaN"]])], 0, 10, 10);
    expect(data[1]![0]).toBeNaN();
  });
});
