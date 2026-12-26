/** Return the proportion of questions that have actually been checked in a saved or active run. */
export function runProgressPercent(run, questionCount) {
  const total = Math.max(0, Number(questionCount) || 0);
  if (!run || total === 0) return 0;
  if (run.completed) return 100;

  const checked = run.checked && typeof run.checked === 'object' ? run.checked : {};
  const order = Array.isArray(run.order) ? run.order : [];
  const checkedCount = order.length
    ? order.reduce((count, questionIndex) => count + (checked[questionIndex] ? 1 : 0), 0)
    : Object.values(checked).filter(Boolean).length;

  // Keep 100% reserved for a completed run, even when the final answer has been checked
  // but the user has not yet activated Finish.
  return Math.max(0, Math.min(99, Math.round((Math.min(total, checkedCount) / total) * 100)));
}

/** Validate the order and the per-question state before a saved run is resumed. */
export function isResumableRun(run, test) {
  if (!run || !test || run.testId !== test.id || !Array.isArray(run.order)) return false;
  if (run.completed || run.order.length !== test.questions.length || !run.order.length) return false;
  const seen = new Set();
  for (const index of run.order) {
    if (!Number.isInteger(index) || index < 0 || index >= test.questions.length || seen.has(index)) return false;
    seen.add(index);
  }
  return Number.isInteger(run.position) && run.position >= 0 && run.position < run.order.length;
}
