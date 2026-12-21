# Build Queue

Run JavaScript build or data-processing tasks with dependencies. Independent tasks can run concurrently. A failed task skips its dependents while independent work continues.

## Try it

Requires Node.js 22 or later. From the repository root:

```sh
node examples/build.js
node --test
```

The demo prepares assets and pages concurrently, then combines their filenames into a build manifest.

## JavaScript API

```js
import { runTasks } from './index.js';

const report = await runTasks([
  { id: 'read', run: async () => ['Ada', 'Lin'] },
  { id: 'count', needs: ['read'], run: (inputs) => inputs.get('read').length },
], { concurrency: 2 });

console.log(report.get('count')); // { status: 'succeeded', value: 2 }
```

`runTasks` validates IDs, dependency references, and cycles before invoking any callbacks. The returned `Map` preserves task declaration order. A task receives a `Map` of its direct dependencies' resolved values.

| Status | Additional field |
| --- | --- |
| `succeeded` | `value` holds the callback result |
| `failed` | `error` holds the callback's thrown value or rejection |
| `skipped` | `blockedBy` lists direct prerequisites that did not succeed |

## Design

The scheduler tracks unresolved dependencies and uses a FIFO ready queue. Each task and dependency edge is processed a bounded number of times, so scheduling overhead is linear in graph size. The concurrency limit applies to pending callbacks. CPU-bound JavaScript needs worker threads for parallel execution. Task results stay in memory for the lifetime of the run.
