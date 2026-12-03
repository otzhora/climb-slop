export function problemHoldIds(view, problemId) {
  return view.problems.find(problem => problem.id === problemId)?.holdIds ?? [];
}

export function addProblem(view, name, holdIds, id) {
  const trimmedName = name.trim();
  const available = new Set(view.holds.map(hold => hold.id));
  const validIds = [...new Set(holdIds)].filter(holdId => available.has(holdId));
  if (!trimmedName || !validIds.length) return undefined;
  const problem = { id, name: trimmedName, holdIds: validIds };
  view.problems.push(problem);
  return problem;
}

export function removeHoldFromProblems(view, holdId) {
  for (const problem of view.problems) {
    problem.holdIds = problem.holdIds.filter(id => id !== holdId);
  }
}
