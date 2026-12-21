function prepare(tasks) {
  const entries = new Map();
  for (const { id, needs = [], run } of tasks) {
    if (typeof id !== 'string' || !id || entries.has(id)) {
      throw new TypeError(`Expected a unique nonempty task ID, got ${String(id)}`);
    }
    if (typeof run !== 'function' || !Array.isArray(needs) || new Set(needs).size !== needs.length) {
      throw new TypeError(`Invalid run function or dependency list for "${id}"`);
    }
    entries.set(id, { id, needs: [...needs], run, dependents: [], remaining: needs.length });
  }

  const roots = [];
  for (const entry of entries.values()) {
    if (entry.remaining === 0) roots.push(entry);
    for (const dependency of entry.needs) {
      const parent = entries.get(dependency);
      if (!parent) throw new Error(`"${entry.id}" requires unknown task "${String(dependency)}"`);
      parent.dependents.push(entry);
    }
  }

  const visited = [...roots];
  const degrees = new Map([...entries.values()].map((entry) => [entry, entry.remaining]));
  for (const entry of visited) {
    for (const dependent of entry.dependents) {
      const count = degrees.get(dependent) - 1;
      degrees.set(dependent, count);
      if (count === 0) visited.push(dependent);
    }
  }
  if (visited.length !== entries.size) {
    const blocked = [...entries.values()].filter((entry) => degrees.get(entry) > 0);
    throw new Error(`Dependency cycle prevents scheduling: ${blocked.map((entry) => entry.id).join(', ')}`);
  }
  return { entries, roots };
}

export async function runTasks(tasks, { concurrency = 4 } = {}) {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
    throw new RangeError('concurrency must be a positive integer');
  }
  const { entries, roots } = prepare(tasks);
  const ready = [...roots];
  const results = new Map();
  let next = 0;
  let active = 0;

  await new Promise((resolve) => {
    function complete(entry, result) {
      results.set(entry.id, result);
      for (const dependent of entry.dependents) {
        dependent.remaining--;
        if (dependent.remaining === 0) ready.push(dependent);
      }
    }

    async function execute(entry) {
      try {
        const inputs = new Map(entry.needs.map((id) => [id, results.get(id).value]));
        complete(entry, { status: 'succeeded', value: await Promise.resolve().then(() => entry.run(inputs)) });
      } catch (error) {
        complete(entry, { status: 'failed', error });
      }
      active--;
      schedule();
    }

    function schedule() {
      while (active < concurrency && next < ready.length) {
        const entry = ready[next++];
        const blockedBy = entry.needs.filter((id) => results.get(id).status !== 'succeeded');
        if (blockedBy.length) {
          complete(entry, { status: 'skipped', blockedBy });
        } else {
          active++;
          void execute(entry);
        }
      }
      if (results.size === entries.size) resolve();
    }

    schedule();
  });

  return new Map([...entries.keys()].map((id) => [id, results.get(id)]));
}
