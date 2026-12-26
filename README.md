# Build Queue

[![Test](https://github.com/extroworst/build-queue/actions/workflows/test.yml/badge.svg)](https://github.com/extroworst/build-queue/actions/workflows/test.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Run JavaScript tasks in dependency order, without making independent work wait.**

Build Queue is a small, dependency-free Node.js task scheduler. Declare what each task needs, set a concurrency limit, and receive a structured report of successes, failures and skipped tasks.

## Quick start

Requires Node.js 22 or later. No dependency installation is needed.

```sh
git clone https://github.com/extroworst/build-queue.git
cd build-queue
node examples/build.js
```

### Example: build a site manifest

```mermaid
flowchart TD
    A[Prepare assets] --> C[Generate manifest]
    B[Prepare pages] --> C
```

Assets and pages can run independently. The manifest starts only when both finish. The example prints:

```json
{
  "assets": {"status": "succeeded", "value": ["logo.png", "style.css"]},
  "pages": {"status": "succeeded", "value": ["index.html", "about.html"]},
  "manifest": {
    "status": "succeeded",
    "value": {"files": ["about.html", "index.html", "logo.png", "style.css"]}
  }
}
```

## JavaScript API

```js
import { runTasks } from './index.js';

const report = await runTasks([
  { id: 'read', run: async () => ['Ada', 'Lin'] },
  { id: 'count', needs: ['read'], run: (inputs) => inputs.get('read').length },
], { concurrency: 2 });

console.log(report.get('count'));
// { status: 'succeeded', value: 2 }
```

Each task requires a unique nonempty string ID and a `run` callback. The optional `needs` array lists prerequisite IDs. Callbacks receive a `Map` of their direct dependencies' resolved values. The default concurrency limit is 4.

The scheduler validates IDs, dependency references and cycles before it runs any callbacks. Independent tasks continue if another branch fails; tasks blocked by failed or skipped prerequisites are skipped.

| Status | Additional field |
| --- | --- |
| `succeeded` | `value`: callback result |
| `failed` | `error`: thrown value or rejection |
| `skipped` | `blockedBy`: direct prerequisites that did not succeed |

The returned `Map` preserves task declaration order, even if tasks finish in a different order.

## Where it helps

- Coordinate asset generation and build manifests.
- Run asynchronous data-processing steps with dependencies.
- Organize lightweight local automation without adding a workflow service.

## Design and limitations

The scheduler tracks unresolved dependencies, records reverse edges and uses a FIFO ready queue. Each task and dependency edge is processed a bounded number of times, so scheduling overhead is linear in graph size. Concurrency limits pending callbacks; CPU-bound JavaScript needs worker threads for parallel execution.

Results live in memory for one run. This is a local utility, not a durable or distributed job queue: it does not persist tasks, retry failed work automatically, or recover jobs after a process exits.

## Tests and contributing

```sh
node --test
```

The suite covers concurrency limits, prerequisite outputs, failure propagation, independent branches, cycles, and bad task IDs or references. GitHub Actions runs tests on Node.js 22 and 24.

Found a bug or a workflow this could support? Open an issue with a minimal reproducible example.

Released under the [MIT license](LICENSE). This is an AI-assisted portfolio project.
