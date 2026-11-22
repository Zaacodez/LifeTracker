export type DependencyEdge = {
  task_id: string;
  depends_on_task_id: string;
};

/**
 * Checks whether adding an edge (taskId depends on dependsOnTaskId) introduces a cycle.
 * Returns true when dependsOnTaskId can already reach taskId in the dependency graph.
 */
export function hasDependencyCycle(
  existingEdges: readonly DependencyEdge[],
  taskId: string,
  dependsOnTaskId: string,
): boolean {
  if (taskId === dependsOnTaskId) return true;

  const adjacency = new Map<string, string[]>();
  for (const edge of existingEdges) {
    const list = adjacency.get(edge.task_id) ?? [];
    list.push(edge.depends_on_task_id);
    adjacency.set(edge.task_id, list);
  }

  const visited = new Set<string>();
  const stack: string[] = [dependsOnTaskId];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const neighbors = adjacency.get(current) ?? [];
    for (const next of neighbors) {
      if (!visited.has(next)) {
        stack.push(next);
      }
    }
  }

  return false;
}

/**
 * Computes fractional Kanban position between optional previous and next card positions.
 */
export function computeFractionalPosition(prevPos?: number, nextPos?: number): number {
  if (prevPos === undefined && nextPos === undefined) return 1000;
  if (prevPos === undefined && nextPos !== undefined) return nextPos / 2;
  if (prevPos !== undefined && nextPos === undefined) return prevPos + 1000;
  return (prevPos! + nextPos!) / 2;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}
