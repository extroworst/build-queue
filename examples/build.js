import { setTimeout } from 'node:timers/promises';
import { runTasks } from '../index.js';

const report = await runTasks([
  { id: 'assets', run: async () => { await setTimeout(80); return ['logo.png', 'style.css']; } },
  { id: 'pages', run: async () => { await setTimeout(40); return ['index.html', 'about.html']; } },
  {
    id: 'manifest',
    needs: ['assets', 'pages'],
    run: (inputs) => ({ files: [...inputs.get('assets'), ...inputs.get('pages')].sort() }),
  },
], { concurrency: 2 });

console.log(JSON.stringify(Object.fromEntries(report), null, 2));
