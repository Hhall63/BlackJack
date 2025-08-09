import { simulateHands } from './simulator.js';
import { GridStrategy, neverBustStrategy, makeStrategyFromCode } from './strategy.js';

self.onmessage = async (e) => {
  const { cmd, payload } = e.data;
  if (cmd === 'run') {
    const { rules, strategySpec, sidebets, hands, seed } = payload;
    // Build strategy
    let strategy = null;
    if (strategySpec.type === 'grid') {
      strategy = new GridStrategy(strategySpec.grid);
    } else if (strategySpec.type === 'func') {
      strategy = makeStrategyFromCode(strategySpec.code);
    } else if (strategySpec.type === 'neverBust') {
      strategy = neverBustStrategy();
    }
    const res = simulateHands({
      rules, strategy, sidebets, hands, seed,
      progress: (done, total) => {
        if ((done % 1000) === 0) {
          self.postMessage({type:'progress', done, total});
        }
      }
    });
    self.postMessage({type:'done', result: res});
  }
};
