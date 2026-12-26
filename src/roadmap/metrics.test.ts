import { expect, it } from "vitest";
import {
  average,
  latest,
  milestoneState,
  nextMilestone,
  shiftDay,
  type MetricRow,
} from "./metrics";
import type { Milestone } from "./plan";

const visits = (day: string, value: number): MetricRow => ({
  metric: "visits",
  day,
  value,
});

const march: Milestone = {
  day: "2027-03-31",
  target: 40,
  met: "",
  missed: "",
};

it("shiftDay crosses months", () => {
  expect(shiftDay("2027-03-01", -1)).toBe("2027-02-28");
});

it("average keeps the days of its window and the days that have a value", () => {
  const rows = [
    visits("2027-03-20", 500),
    visits("2027-03-29", 30),
    visits("2027-03-31", 50),
    { metric: "games-finished", day: "2027-03-31", value: 900 },
  ];
  expect(average(rows, "visits", "2027-03-31")).toBe(40);
  expect(average(rows, "visits", "2027-01-31")).toBeNull();
});

it("latest reads the most recent day whatever the row order", () => {
  expect(
    latest([visits("2027-01-02", 8), visits("2027-01-01", 5)], "visits"),
  ).toBe(8);
});

it("a milestone is judged once its day has passed", () => {
  const rows = [visits("2027-03-31", 40)];
  expect(milestoneState(march, rows, "visits", "2027-03-31")).toBe("upcoming");
  expect(milestoneState(march, rows, "visits", "2027-04-01")).toBe("met");
  expect(
    milestoneState(march, [visits("2027-03-31", 39)], "visits", "2027-04-01"),
  ).toBe("missed");
  expect(milestoneState(march, [], "visits", "2027-04-01")).toBe("unknown");
});

it("nextMilestone is the first one not passed", () => {
  const june = { ...march, day: "2027-06-30", target: 80 };
  expect(nextMilestone([march, june], "2027-04-01")).toBe(june);
  expect(nextMilestone([march, june], "2027-07-01")).toBeNull();
});
