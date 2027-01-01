// Cooperatively yield between chunks, including on Safari without scheduler.yield.
export function yieldTask() {
  return globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
}
