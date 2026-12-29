/* Short output: one line per failed check with what was wrong, then totals. */
export default class BriefReporter {
  counts = {};
  onTestEnd(test, result) {
    this.counts[result.status] = (this.counts[result.status] || 0) + 1;
    if (result.status === "passed" || (result.retry < test.retries)) return;
    const project = test.parent.project()?.name;
    const text = (result.error?.message || "").replace(/\u001b\[[0-9;]*m/g, "");
    const received = text.split("\n").filter((line) => /^\s*\+ +"/.test(line)).slice(0, 6).map((line) => line.trim());
    console.log(`FAILED ${project} | ${test.title}\n   ${(received.length ? received : [text.slice(0, 600)]).join("\n   ")}`);
  }
  onEnd() {
    console.log(JSON.stringify(this.counts));
  }
}
