import type { LearningTopic } from './types';

export const pythonTopics: LearningTopic[] = [
  {
    slug: 'python-basics',
    name: 'Python Basics',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Core Python for engineers: data types, containers, control flow, functions, files and the standard library basics.',
    keyConcepts: ['lists / dicts / sets / tuples', 'functions and comprehensions', 'file and path handling (pathlib)', 'exceptions and with', 'modules and virtual environments'],
    body: `## Overview

Python is the most used automation language in VLSI and EDA. Its readable syntax, huge standard library and ecosystem (NumPy, pandas, matplotlib, cocotb, pyverilog) make it ideal for log parsing, regression management and data analysis.

## Data types and containers

| Type | Mutable | Notes |
|---|---|---|
| \`int\`, \`float\`, \`bool\`, \`str\` | No | Arbitrary-precision ints |
| \`list\` | Yes | Ordered sequence, \`append\`, slicing |
| \`tuple\` | No | Hashable if elements are; good for records |
| \`dict\` | Yes | Key → value map (insertion-ordered since 3.7) |
| \`set\` | Yes | Unique items, O(1) membership |

## Control flow and functions

~~~python
from pathlib import Path

def parse_slack(log_path: str) -> list[float]:
    slacks: list[float] = []
    for line in Path(log_path).read_text().splitlines():
        if "slack" in line.lower():
            slacks.append(float(line.rsplit(None, 1)[-1]))
    return slacks

# Comprehensions and f-strings
violations = [s for s in parse_slack("timing.rpt") if s < 0]
print(f"{len(violations)} violating paths, worst = {min(violations, default=0):.3f} ns")
~~~

- **Functions** use \`def\`, return via \`return\`; default args are evaluated once (never use mutable defaults like \`[]\`).
- **Exceptions**: \`try/except/finally\`, raise specific exceptions, avoid bare \`except:\`.
- **Context managers**: \`with open(...) as f:\` ensures cleanup; many resources support \`with\`.
- **Modules**: \`import x\`, \`from x import y\`; run scripts with \`if __name__ == "__main__":\`. Use virtual environments (\`python -m venv .venv\`) to isolate packages.

## Common pitfalls

- Indentation errors / mixing tabs and spaces.
- Mutating a list while iterating over it.
- Using \`==\` for \`None\` (use \`is None\`).
- Building paths with string concatenation instead of \`pathlib.Path\`.

## Interview check

- What is the difference between a list, tuple, set and dict?
- How do you read a file safely and handle a missing file?
- Why should default arguments not be mutable?
`,
  },
  {
    slug: 'regression-automation',
    name: 'Regression Automation',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Automating simulation regressions in Python: test discovery, parallel workers, tool invocation, log parsing, results reports and CI integration.',
    keyConcepts: ['subprocess orchestration', 'test matrix generation', 'concurrent.futures workers', 'log parsing and pass/fail rules', 'HTML/CSV reports and CI'],
    body: `## Overview

Python regression runners replace fragile shell/Make wrappers with readable, testable code. They compile once, fan out simulations across cores/servers, parse results into structured data, and publish dashboards and reports.

## Runner architecture

1. **Config** — YAML/JSON/TOML defining tests, seeds, plusargs, tool commands, timeouts and expected failures.
2. **Build step** — run compile/vcs/xrun/questa once; check exit code and log for compile errors.
3. **Job generation** — Cartesian product tests × seeds × configs into job objects with unique run directories.
4. **Execution** — worker pool runs jobs with \`subprocess.run\`, per-job timeout, stdout/stderr redirected to files.
5. **Parsing** — extract \`UVM_ERROR\`, \`UVM_FATAL\`, violations, pass/fail per test from logs.
6. **Reporting** — write results to CSV/JSON/SQLite and an HTML summary with failure links; exit non-zero on new failures for CI.

~~~python
import re, subprocess
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

def run_job(job: dict) -> dict:
    run_dir = Path(job["dir"]); run_dir.mkdir(parents=True, exist_ok=True)
    cmd = ["xrun", "-R", job["snapshot"], f"+UVM_TESTNAME={job['test']}",
           f"+ntb_random_seed={job['seed']}"] + job.get("plusargs", [])
    log = run_dir / "sim.log"
    try:
        with log.open("w") as out:
            subprocess.run(cmd, cwd=run_dir, stdout=out, stderr=subprocess.STDOUT,
                           timeout=job.get("timeout", 1800), check=False)
    except subprocess.TimeoutExpired:
        return {**job, "status": "TIMEOUT"}
    text = log.read_text(errors="replace")
    errors = len(re.findall(r"UVM_(?:ERROR|FATAL)\\s", text))
    passed = errors == 0 and "UVM Report Summary" in text
    return {**job, "status": "PASS" if passed else "FAIL", "errors": errors}

with ThreadPoolExecutor(max_workers=8) as pool:
    results = [f.result() for f in as_completed([pool.submit(run_job, j) for j in jobs])]
~~~

## Reliability practices

- **Never trust exit code alone** — some simulators return 0 with UVM errors; parse the report.
- Record metadata per job: revision, tool version, seed, start/end time, runtime, host, command line.
- Retry infrastructure failures once; distinguish them from test failures.
- Keep a baseline results file to compute **new vs known failures** (delta reporting).
- Write JUnit XML or JSON for CI integration; guard runners with unit tests on log parsers.

## Common pitfalls

- Shell=True with untrusted strings → injection and quoting bugs; pass argument lists instead.
- Unbounded thread pools or jobs writing to the same directory.
- Parsing logs without handling encoding errors or giant lines.
- Blocking \`subprocess.run\` without timeout → hung simulations stall the regression.

## Interview check

- How would you structure a parallel regression runner in Python?
- What rules decide PASS/FAIL for a UVM simulation log?
- How do you handle timeouts and crashed jobs?
`,
  },
  {
    slug: 'data-analysis',
    name: 'Data Analysis',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Turning reports and runs into insight: CSV/JSON parsing, pandas tables, grouping, aggregating, plotting and coverage/PPA trend analysis.',
    keyConcepts: ['CSV/JSON ingestion', 'pandas DataFrame operations', 'groupby and aggregation', 'matplotlib/seaborn plots', 'PPA and regression trend analysis'],
    body: `## Overview

Engineering decisions need summaries, not raw logs. Python's data stack (csv/json, pandas, matplotlib) turns simulation results, timing reports, power runs and coverage into tables and charts that reveal trends and outliers.

## From files to tables

~~~python
import csv, json
from pathlib import Path
import pandas as pd

rows = []
for path in Path("results").glob("*.json"):
    d = json.loads(path.read_text())
    rows.append({
        "test": d["test"], "seed": d["seed"], "status": d["status"],
        "runtime_s": d["runtime"], "uvm_errors": d["errors"],
        "coverage_pct": d.get("coverage", 0.0),
    })
df = pd.DataFrame(rows)

# Per-test pass rate and runtime summary
summary = (df.assign(passed=df.status.eq("PASS"))
             .groupby("test")
             .agg(runs=("seed", "count"), pass_rate=("passed", "mean"),
                  avg_runtime=("runtime_s", "mean"))
             .sort_values("pass_rate"))
print(summary.head(10))

# Save a filtered CSV and a chart
df[df.status != "PASS"].to_csv("failures.csv", index=False)
summary["pass_rate"].plot(kind="barh", figsize=(8, 10), title="Pass rate by test")
~~~

- **pandas** handles missing values, dtype conversion, joins on keys, \`groupby\`, \`pivot_table\`, rolling windows and time series.
- **Visualisation**: matplotlib for static plots; seaborn/plotly for statistical/HTML output. Always label axes and units.
- **PPA tracking**: join timing/area/power tables by block and revision; plot WNS/TNS, cell count, leakage and dynamic power over commits.
- **Statistical rigour**: for random regressions, report pass rate over N seeds (confidence intervals), not one seed; watch for outliers/skew (use median + p95 for runtime).

## Common pitfalls

- Mixing units (ps vs ns, mW vs W) when merging reports from different tools.
- Silently dropping failed rows during merges (use \`how="left"\` + indicator, check row counts).
- Plotting raw data with unreadable scales — aggregate first.
- \`SettingWithCopyWarning\` from chained assignment; use \`.loc\` or \`.assign\`.

## Interview check

- How would you compute pass rate and average runtime per test from a regression results table?
- How do you find tests whose runtime regressed versus the previous week?
- Why report median/p95 runtime rather than only the mean?
`,
  },
];
