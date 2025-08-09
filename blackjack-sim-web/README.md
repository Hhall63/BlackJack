# Blackjack Strategy Simulator (Static Web App)

This is a fully client-side blackjack simulator you can open in any modern browser. It lets you configure table rules, load a grid strategy (CSV/JSON) or a custom function, add side bets (Perfect Pairs, 21+3, or a custom JSON), and run 10,000+ hands using a web worker.

## Quick start
1. Download this folder and open `index.html` in Chrome/Edge/Firefox. No server is required.
2. Set the rules in the Rules panel.
3. Load a strategy: upload a CSV or JSON mapping, paste a custom function, or click the built-in "Never risk bust on hit".
4. Toggle side bets and tweak payouts, or upload a custom side bet JSON from the `examples` folder.
5. Enter the number of hands and click Run. Results will appear below with win/loss/push, EV per hand, 95% CI, action counts, state frequencies, and side bet ROI.
6. Use the Download button to save the JSON results.

## Strategy formats
- **CSV** headers must be: `type,player,2,3,4,5,6,7,8,9,10,A` with rows for `hard`, `soft`, and `pair`. Actions: `H`, `S`, `D`, `Dh`, `Ds`, `P`, `R`.
- **JSON** structure:
```json
{
  "hard": {"8":{"2":"H","3":"H","4":"H","5":"H","6":"H","7":"H","8":"H","9":"H","10":"H","A":"H"}},
  "soft": {"13":{"2":"H","3":"H","4":"H","5":"Dh","6":"Dh","7":"H","8":"H","9":"H","10":"H","A":"H"}},
  "pair": {"2":{"2":"P","3":"P","4":"P","5":"P","6":"P","7":"P","8":"H","9":"H","10":"H","A":"H"}}
}
```

Or paste a function into the UI:
```js
function decide(state, rules, helpers) {
  // state: {playerCards, dealerUp, canSplit, canDouble, canSurrender}
  // return one of 'H','S','D','Dh','Ds','P','R'
  const t = helpers.handTotals(state.playerCards).total;
  if (state.canSplit && state.playerCards[0].rank === '8') return 'P';
  if (state.canDouble && t===11) return 'D';
  return t >= 12 ? 'S' : 'H';
}
```

## Side bets
- Built-ins: **Perfect Pairs** and **21+3** with editable payouts.
- Custom JSON uses simple conditions, sample files in `examples/`.

## Notes
- Insurance is always off.
- Recommendations are not included in this minimal version; the `states` table helps you target adjustments (frequent states with lopsided actions are good candidates). You can extend `simulator.js` to run micro-sims for counterfactual actions if desired.
- This is a single-player, heads-up game with a finite shoe and cut card. No card counting or variable betting is implemented.
