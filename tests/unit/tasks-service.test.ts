import { describe, expect, it } from "vitest";
import {
  computeFractionalPosition,
  formatDurationSeconds,
  hasDependencyCycle,
} from "@/modules/tasks/service";

describe("tasks domain service", () => {
  it("prevents direct and transitive dependency cycles while allowing valid DAG edges", () => {
    const edges = [
      { task_id: "B", depends_on_task_id: "A" },
      { task_id: "C", depends_on_task_id: "B" },
    ];

    // Adding A depends on C closes cycle A -> C -> B -> A
    expect(hasDependencyCycle(edges, "A", "C")).toBe(true);
    // Direct self loop
    expect(hasDependencyCycle(edges, "A", "A")).toBe(true);
    // Valid DAG edge: D depends on C
    expect(hasDependencyCycle(edges, "D", "C")).toBe(false);
    // Valid DAG edge: C depends on A (diamond)
    expect(hasDependencyCycle(edges, "C", "A")).toBe(false);
  });

  it("computes clean fractional Kanban ordering positions", () => {
    expect(computeFractionalPosition(undefined, undefined)).toBe(1000);
    expect(computeFractionalPosition(undefined, 1000)).toBe(500);
    expect(computeFractionalPosition(2000, undefined)).toBe(3000);
    expect(computeFractionalPosition(1000, 2000)).toBe(1500);
  });

  it("formats elapsed focus seconds into HH:MM:SS", () => {
    expect(formatDurationSeconds(0)).toBe("00:00:00");
    expect(formatDurationSeconds(1458)).toBe("00:24:18");
    expect(formatDurationSeconds(3661)).toBe("01:01:01");
  });
});
