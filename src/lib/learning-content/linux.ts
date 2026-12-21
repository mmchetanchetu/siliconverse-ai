import type { LearningTopic } from './types';

export const linuxTopics: LearningTopic[] = [
  {
    slug: 'bash-scripting',
    name: 'Bash Scripting',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Reliable shell scripts for VLSI flows: quoting, variables, conditionals, loops, exit codes, functions and argument parsing.',
    keyConcepts: ['quoting and variables', 'test / [[ ]] conditions', 'loops and arrays', 'exit codes and set -euo pipefail', 'functions and getopts'],
    body: `## Overview

Bash is the glue of EDA flows and Linux environments. Well-written scripts are safe with weird filenames and spaces, fail fast, log clearly and are easy to re-run.

## Safety first

~~~bash
#!/usr/bin/env bash
set -euo pipefail   # exit on error, undefined variable, pipeline failure
IFS=$'\\n\\t'        # safer word splitting (or just avoid unquoted expansion)
~~~

- **Always quote expansions**: \`"$file"\`, \`"$@"\` (preserves arguments), \`"$(cmd)"\`.
- Use \`[[ ... ]]\` for tests (no word splitting, pattern matching with \`==\`), \`(( ... ))\` for arithmetic.
- Prefer \`$((10#$n))\` when parsing numbers with leading zeros (otherwise octal!).

## Control structures

~~~bash
if [[ -f "$log" && -s "$log" ]]; then
  echo "non-empty log: $log"
elif [[ -d "$log" ]]; then
  echo "it's a directory"
else
  echo "missing: $log" >&2
  exit 1
fi

for seed in 1 2 3; do
  simv +ntb_random_seed="$seed" > "sim_$seed.log" 2>&1 &
done
wait   # wait for all background jobs
~~~

## Arguments, functions, pipelines

- \`while getopts "d:n:" opt; do ...\` or manual \`$1\` parsing for CLI options.
- Functions return exit status; use \`local\` for variables and \`echo\`/\`printf\` to return data.
- Pipelines run in subshells unless \`shopt -s lastpipe\` — variables set inside a piped \`while read\` may not survive.
- Check \`$?\` or use \`set -e\`; \`trap 'cleanup' EXIT\` for cleanup.

## Common pitfalls

- Unquoted variables break on spaces/globs (\`rm -rf $dir/\` with empty \`dir\`!).
- Using \`[ $a = $b ]\` without quotes → syntax error when empty.
- Parsing \`ls\` output instead of globs or \`find -print0 | xargs -0\`.
- Relying on bashisms in \`#!/bin/sh\` scripts.

## Interview check

- What does \`set -euo pipefail\` do and why use it?
- How do you safely loop over files with spaces in their names?
- Why is \`for f in $(ls)\` considered bad practice?
`,
  },
  {
    slug: 'tcl-for-eda',
    name: 'Tcl for EDA',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Tcl scripting for EDA tools: everything is a string, substitution rules, lists, procs, collections and tool automation patterns.',
    keyConcepts: ['substitution rules ($, [], {})', 'lists and lindex/foreach', 'procs and variable scope', 'string/regexp', 'collections / get_* commands'],
    body: `## Overview

Tcl is the embedded command language of most EDA tools (Design Compiler, PrimeTime, Innovus, Vivado, Questa). Tools expose commands like \`get_cells\`, \`get_ports\`, \`get_timing_paths\` and Tcl glues them into scripts.

## Tcl fundamentals

- **Everything is a string**; numbers, lists and code are strings interpreted by commands.
- Substitution: \`$var\` variable, \`[command]\` command result, \`"..."\` allows substitution, \`{...}\` disables substitution (braces).
- **Lists** are strings with proper list syntax; use \`list\`, \`lappend\`, \`llength\`, \`lindex\`, \`lrange\`, \`foreach\`.
- **Arrays** are hash maps: \`set cfg(period) 2.0\`; access with \`$cfg(period)\`.
- \`proc name {args} { body }\`; local variables by default, global via \`global\` or \`::name\`; \`uplevel\`/\`upvar\` for caller scope.

~~~tcl
# Read a clock period from a variable and apply SDC-style constraints
set period 2.0
set clk [get_ports clk]
create_clock -name clk -period $period $clk

# Iterate over all sequential cells and report ref names
foreach_in_collection cell [get_cells -hier -filter "is_sequential==true"] {
  set ref [get_attribute $cell ref_name]
  lappend refs $ref
}
puts "Sequential cells: [llength $refs] refs: [lsort -unique $refs]"
~~~

## Tool-specific idioms

- Tool collections (\`get_cells\`, \`get_nets\`, \`get_pins\`) behave differently from plain Tcl lists — use \`foreach_in_collection\`, \`sizeof_collection\`, \`index_collection\`, or convert with \`get_object_name\`. Vivado uses plain lists (with \`get_cells -hier\`).
- Use \`expr {...}\` for arithmetic (e.g., \`set freq [expr {1000.0 / $period}]\`).
- \`catch {script} err\` for error handling; \`redirect file { ... }\` or \`redirect -variable out { ... }\` to capture tool output.
- \`regexp\` / \`regsub\` / \`string match\` for parsing reports.

## Common pitfalls

- Missing braces for \`expr\` or \`if\` expressions leading to double substitution and subtle bugs.
- Using \`set x [get_cells ...]\` in Synopsys tools and then \`lindex\` — handle collections properly.
- Spaces in paths break unquoted command calls (\`read_verilog $path\` with spaces).
- Forgetting that \`proc\` bodies run in local scope (variables from the script need \`global\` or arguments).

## Interview check

- What is the difference between \`"$x"\` and \`{$x}\` in Tcl?
- How do you iterate over a Synopsys collection?
- How would you wrap a tool command to log its runtime and result?
`,
  },
  {
    slug: 'perl-basics',
    name: 'Perl Basics',
    difficulty: 'beginner',
    estimatedMinutes: 14,
    summary: 'Perl for parsing EDA logs and text: scalars, arrays, hashes, regex, file handles and one-liners every engineer should know.',
    keyConcepts: ['scalars / arrays / hashes', 'regular expressions', 'file I/O and $_, $.', 'subroutines', 'one-liners and report parsing'],
    body: `## Overview

Perl remains common in legacy VLSI flows and log-parsing scripts. Its strength is text processing: regular expressions, hashes for counting/reporting, and concise one-liners to slice simulation and synthesis logs.

## Data types and syntax

- **Scalar** \`$x\`, **array** \`@a\`, **hash** \`%h\`; references (\`\\@a\`, \`\\%h\`) pass complex data.
- Sigils change with context: \`$a[0]\` first element, \`@a\` whole array, \`$h{key}\` hash value.
- Strings: double quotes interpolate, single quotes do not. String concat is \`.\`.

~~~perl
#!/usr/bin/env perl
use strict;
use warnings;

my %errors;                                  # error type -> count
open(my $fh, '<', $ARGV[0]) or die "cannot open $ARGV[0]: $!";
while (my $line = <$fh>) {
  if ($line =~ /^ERROR\\s+(\\w+):\\s*(.*)$/) {
    $errors{$1}++;
    print "line $. : $1 - $2\\n" if $errors{$1} <= 3;   # print first 3 of each
  }
}
close $fh;

for my $kind (sort { $errors{$b} <=> $errors{$a} } keys %errors) {
  printf "%6d  %s\\n", $errors{$kind}, $kind;
}
~~~

## Regex and handy idioms

- Matching: \`=~\` against \`m//\`, substitution \`s///\`, transliteration \`tr///\`.
- Captures \`$1, $2\`; named captures \`(?<name>...)\` → \`$+{name}\`.
- \`$. \` is the current line number of the last read file handle; \`$_\` is the default variable in loops.
- Command-line one-liners:
  - \`perl -ne 'print if /VIOLATED/' timing.rpt\` — filter lines.
  - \`perl -ane '$sum += $F[2] if $F[0] eq "slack"; END { print "$sum\\n" }' slack.rpt\` — sum columns.

## Common pitfalls

- Omitting \`use strict; use warnings;\` hides typos in variable names.
- Confusing numeric comparison (\`==\`, \`!=\`, \`<\`) with string comparison (\`eq\`, \`ne\`, \`lt\`).
- Reading a whole huge log into memory instead of line-by-line.
- Regex greediness: \`(.*)\` vs non-greedy \`(.*?)\`; \`\\s*\` in loops.

## Interview check

- How do Perl arrays and hashes differ in indexing and use cases?
- What does \`$line =~ /ERROR\\s+(\\d+)/\` capture and where does the match land?
- How would you write a one-liner to count unique module names in a report?
`,
  },
  {
    slug: 'makefiles-build-systems',
    name: 'Makefiles & Build Systems',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Make fundamentals for hardware/software projects: targets, prerequisites, pattern rules, variables and parallel builds.',
    keyConcepts: ['targets, prerequisites, recipes', 'pattern rules and wildcards', 'variables (=, :=, ?=)', 'phony targets', 'parallel make (-j) and incremental builds'],
    body: `## Overview

Make is the classic dependency-driven build tool, still used for RTL simulation flows, C firmware, documentation and test orchestration. A Makefile declares targets, their prerequisites and the commands to produce them; \`make\` rebuilds only what is out of date.

## Anatomy of a rule

~~~makefile
CC      ?= gcc
CFLAGS  := -O2 -Wall -Wextra
BUILD   := build
SRCS    := $(wildcard src/*.c)
OBJS    := $(patsubst src/%.c,$(BUILD)/%.o,$(SRCS))

.PHONY: all clean test
all: $(BUILD)/app

$(BUILD)/app: $(OBJS)
	$(CC) $(CFLAGS) -o $@ $^

$(BUILD)/%.o: src/%.c | $(BUILD)
	$(CC) $(CFLAGS) -c $< -o $@

$(BUILD):
	mkdir -p $@

clean:
	rm -rf $(BUILD)

test: all
	./$(BUILD)/app --self-test
~~~

- **Automatic variables**: \`$@\` target, \`$<\` first prerequisite, \`$^\` all prerequisites, \`$*\` stem in pattern rules.
- **Recipes must use tabs**, not spaces.
- **Variables**: \`=\` recursive (expanded when used), \`:=\` immediate, \`?=\` set if undefined, \`+=\` append.
- **Order-only prerequisites** after \`|\` (e.g., directory creation) don't force rebuilds when timestamps change.
- **Incremental builds** use file timestamps; header dependencies for C need \`-MMD -MP\` and \`-include $(DEPS)\`.

## RTL / verification flows

EDA flows often wrap per-test targets: \`make test TEST=uvm_smoke SEED=42\` or generate a Makefile per regression with pattern rules for \`compile\`, \`sim\`, \`cov\`, \`report\`. Use \`-j\` to parallelise independent sims and stamp files (touch after completion) instead of relying on tool outputs.

## Common pitfalls

- Spaces instead of tabs in recipes (\`missing separator\` error).
- Missing \`.PHONY\` for targets like \`all\`, \`clean\`, \`test\` that are not real files.
- Forgetting header/flow-script dependencies → stale incremental builds.
- Parallel \`make -j\` races on shared directories or log files.

## Interview check

- What is the difference between \`=\` and \`:=\` in Make?
- How do pattern rules and automatic variables work?
- Why do parallel builds sometimes fail on shared outputs, and how do you fix it?
`,
  },
  {
    slug: 'regression-flows',
    name: 'Regression Flows',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Designing VLSI verification regressions: test lists, seeds, job scheduling, result databases, triage, coverage merging and CI gating.',
    keyConcepts: ['test list and test matrix', 'seeds and random stability', 'job scheduler (LSF/SGE/GNU parallel)', 'result database and triage', 'coverage merge and sign-off'],
    body: `## Overview

A regression runs many tests × seeds × configurations (modes, corners, UVM verbosity) and distils results into pass/fail, coverage and trend data. The goal is fast, trustworthy feedback for every RTL change.

## Regression anatomy

1. **Test list** — tests tagged with features, domain, level (smoke, sanity, full, nightly) and expected runtime.
2. **Build once, run many** — compile the snapshot once, then run tests against the same executable/snapshot; record the exact RTL/verif revision.
3. **Seeds** — constrained-random tests run multiple seeds; \`+ntb_random_seed\` (or tool equivalent) ensures reproducibility. Log the seed for every run so failures can be replayed.
4. **Scheduler** — LSF/SGE/Slurm, GNU parallel or a custom Python launcher distributes jobs across machines, with per-test wall-clock limits and retries.
5. **Result database** — parse logs (\`UVM_ERROR\`, \`UVM_FATAL\`, assertion failures, $finish) into structured rows (test, seed, status, runtime, errors, revision).
6. **Triage** — classify new failures: RTL bug, testbench bug, infrastructure/tool issue, known issue. Compare against previous baseline to show only deltas.
7. **Coverage** — merge functional and code coverage across tests/seeds (e.g., \`urg\`), track holes against the verification plan.

## Good practices

- **Smoke/sanity gate** on every commit (minutes), nightly full regression (hours), weekly long runs/soak.
- Fail on \`UVM_ERROR > 0\` even if the simulator exits 0 — parse logs, don't trust exit codes alone.
- Track **flake rate**; quarantine unstable tests with an owner instead of ignoring failures.
- Pin tool versions and environment; same regression must give same results across machines.
- Artifact retention: logs and minimal reproducer for failures, waves only on demand.

## Common pitfalls

- Regressions whose pass/fail is decided by log scraping that misses assertions or hangs (use wall-clock timeouts).
- No baseline diff → engineers drown in known failures and miss new ones.
- Changing compile options between regression runs, invalidating comparisons.
- Running seeds without recording them → impossible to reproduce.

## Interview check

- What information do you store for every regression job and why?
- How would you build a fast commit gate plus a thorough nightly regression?
- How do you detect and triage flaky tests?
`,
  },
];
