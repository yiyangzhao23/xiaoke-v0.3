// Says each thing that was checked, and counts what was not right. A check goes
// on after a FAIL, and ends with the exit code of its tally.
export function tally() {
  let failed = 0;
  return {
    ok(name, good = true, more = "") {
      if (!good) failed++;
      console.log(good ? "ok  " : "FAIL", name, more);
    },
    failed: () => failed,
    code: () => (failed ? 1 : 0),
  };
}
