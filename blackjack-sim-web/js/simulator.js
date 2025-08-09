import { Shoe } from './shoe.js';
import { handTotals, isBlackjack, isPair, canSplit, isBust, clone } from './hand.js';
import { evaluatePerfectPairs, evaluate21plus3, evaluateCustomSidebet } from './sidebets.js';

function val(rank) {
  if (rank==='A') return 11;
  if (rank==='K'||rank==='Q'||rank==='J'||rank==='T') return 10;
  return parseInt(rank,10);
}
function total(cards) { return handTotals(cards).total; }
function soft(cards) { return handTotals(cards).soft; }

function canDouble(cards, rules) {
  const t = total(cards);
  if (rules.doubleRules === 'any') return true;
  if (rules.doubleRules === 'hard_9_10_11') {
    if (soft(cards)) return false;
    return t===9 || t===10 || t===11;
  }
  if (rules.doubleRules === '9_10_11') {
    return t===9 || t===10 || t===11;
  }
  return true;
}

function canSurrender(rules, dealerUp, stage) {
  // stage: 'early' or 'late'
  if (rules.surrender === 'none') return false;
  if (stage === 'early') {
    if (rules.surrender === 'early_any') return true;
    if (rules.surrender === 'early_10') return (val(dealerUp.rank)===10);
    if (rules.surrender === 'early_a') return (dealerUp.rank==='A');
    return false;
  } else {
    return (rules.surrender === 'late');
  }
}

function dealerShouldHit(cards, rules) {
  const t = total(cards);
  const s = soft(cards);
  if (t < 17) return true;
  if (t === 17 && s && rules.dealerHitsSoft17) return true;
  return false;
}

function initialDeal(shoe) {
  const p1 = shoe.draw();
  const d1 = shoe.draw();
  const p2 = shoe.draw();
  const d2 = shoe.draw();
  return { player:[p1,p2], dealer:[d1,d2] };
}

function peekBlackjack(dealer, shoe) {
  // not needed: we already have both dealer cards; just check
  return isBlackjack(dealer);
}

function payoutBlackjack(rules) {
  return rules.blackjackPayout ?? 1.5;
}

function actionFor(state, strategy, rules, helpers) {
  let a = 'H';
  if (typeof strategy === 'function') {
    a = strategy(state, rules, helpers) || 'H';
  } else if (strategy && typeof strategy.decide === 'function') {
    a = strategy.decide(state, rules, helpers) || 'H';
  }
  return a;
}

export function simulateHands(config) {
  const {
    rules,
    strategy,
    sidebets,
    hands,
    seed,
    progress,
    recommendations // boolean to run micro-tests
  } = config;

  const shoe = new Shoe({decks:rules.decks, penetration:rules.penetration, seed});
  // metrics
  let outcomes = []; // total profit per initial hand
  let wins=0, losses=0, pushes=0;
  let acts = {H:{sum:0,n:0}, S:{sum:0,n:0}, D:{sum:0,n:0}, P:{sum:0,n:0}, R:{sum:0,n:0}};
  const stateStats = {}; // key: state string, track {sum, n, alt}
  const sideStats = {}; // per side bet -> {sum, n}
  const helpers = {
    canDouble: (cards)=>canDouble(cards,rules),
    isPair,
    handTotals,
  };

  if (sidebets) {
    for (let sb of sidebets) sideStats[sb.name] = {sum:0, n:0, wager: sb.wager||1};
  }

  for (let i=0;i<hands;i++) {
    if (shoe.needShuffle()) shoe.reset();
    const deal = initialDeal(shoe);
    const playerHands = [{cards: deal.player, bet: 1, surrendered:false, completed:false, dbl:false, splits:0, cameFromSplit:false}];
    const dealer = deal.dealer;
    const dealerUp = dealer[0];
    let profit = 0;

    // Early surrender check
    let earlySurrenderTaken = false;
    if (canSurrender(rules, dealerUp, 'early')) {
      const a = actionFor({playerCards:playerHands[0].cards, dealerUp, canSplit:canSplit(playerHands[0].cards), canDouble:canDouble(playerHands[0].cards,rules)}, strategy, rules, helpers);
      if (a === 'R') {
        // take early surrender: lose half bet, hand ends
        acts.R.n++; acts.R.sum -= 0.5;
        profit -= 0.5;
        earlySurrenderTaken = true;
      }
    }

    // Side bets evaluated at initial deal
    if (sidebets && !earlySurrenderTaken) {
      for (let sb of sidebets) {
        const name = sb.name;
        const wager = sb.wager ?? 1;
        let win = 0;
        if (sb.kind === 'perfect_pairs') {
          win = evaluatePerfectPairs(playerHands[0].cards[0], playerHands[0].cards[1], sb.payouts || [5,10,25]);
        } else if (sb.kind === '21+3') {
          win = evaluate21plus3(playerHands[0].cards[0], playerHands[0].cards[1], dealerUp, sb.payouts || [5,10,30,40]);
        } else if (sb.kind === 'custom') {
          win = evaluateCustomSidebet(sb.definition, playerHands[0].cards[0], playerHands[0].cards[1], dealerUp);
        }
        profit -= wager; // place side bet
        profit += win;
        sideStats[name].n += 1;
        sideStats[name].sum += (win - wager);
      }
    }

    // Dealer peek for blackjack
    let dealerHasBJ = false;
    if (!earlySurrenderTaken) {
      if (rules.dealerPeek && (dealerUp.rank==='A' || val(dealerUp.rank)===10)) {
        dealerHasBJ = peekBlackjack(dealer);
      }

      // If dealer has blackjack
      if (dealerHasBJ) {
        const playerHasBJ = isBlackjack(playerHands[0].cards);
        if (playerHasBJ) {
          // push main bet
          pushes += 1;
        } else {
          // no-peek behavior doesn't matter here since we peeked
          losses += 1;
          profit -= 1;
        }
        outcomes.push(profit);
        if (progress && (i%1000===0)) progress(i+1, hands);
        continue;
      }
    }

    // If no peek and dealer maybe later reveals blackjack, we handle at showdown by rule
    const noPeek = !rules.dealerPeek && (dealerUp.rank==='A' || val(dealerUp.rank)===10);

    // If player has blackjack and dealer doesn't (or no-peek still unknown), pay later
    const playerHasBJInitially = isBlackjack(playerHands[0].cards);

    // Play out player hands unless early surrender taken
    if (!earlySurrenderTaken) {
      for (let hIndex=0; hIndex<playerHands.length; hIndex++) {
        const hand = playerHands[hIndex];
        while (!hand.completed) {
          const canSplitNow = canSplit(hand.cards) && (hand.splits < rules.maxSplits) && (hand.cards[0].rank === hand.cards[1].rank) && (hand.cards.length === 2) && ( (hand.cards[0].rank==='A' && rules.resplitAces) || (hand.cards[0].rank!=='A') );
          const canDoubleNow = (hand.cards.length===2) && canDouble(hand.cards, rules) && (!hand.cameFromSplit || rules.doubleAfterSplit);
          const canSurrenderNow = (hand.cards.length===2) && (rules.surrenderAfterSplit ? true : !hand.cameFromSplit) && canSurrender(rules, dealerUp, 'late');

          const stateKey = () => {
            const t = handTotals(hand.cards);
            const type = isPair(hand.cards) ? 'pair' : (t.soft ? 'soft' : 'hard');
            const up = dealerUp.rank==='A'?'A':dealerUp.rank;
            const pval = type==='pair'?hand.cards[0].rank:(t.total);
            return `${type}:${pval}|up:${up}`;
          };

          const a = actionFor({
            playerCards: hand.cards,
            dealerUp,
            canSplit: canSplitNow,
            canDouble: canDoubleNow,
            canSurrender: canSurrenderNow
          }, strategy, rules, {canDouble: (cards)=>canDouble(cards, rules), handTotals});

          // track state frequency for recommendations
          const key = stateKey();
          stateStats[key] = stateStats[key] || {sum:0,n:0, actions:{}};
          stateStats[key].actions[a] = (stateStats[key].actions[a]||0)+1;

          if (a === 'R' && canSurrenderNow) {
            hand.completed = true;
            hand.surrendered = true;
            profit -= 0.5 * hand.bet;
            acts.R.n++; acts.R.sum -= 0.5 * hand.bet;
            break;
          }
          if (a === 'P' && canSplitNow) {
            // Split into two hands
            const c1 = hand.cards[0];
            const c2 = hand.cards[1];
            const h1 = {cards:[c1, shoe.draw()], bet: hand.bet, surrendered:false, completed:false, dbl:false, splits:hand.splits+1, cameFromSplit:true};
            const h2 = {cards:[c2, shoe.draw()], bet: hand.bet, surrendered:false, completed:false, dbl:false, splits:hand.splits+1, cameFromSplit:true};
            // Aces split handling
            if (c1.rank==='A' && !rules.hitSplitAces) {
              // Usually one card and stand
              h1.completed = true;
              h2.completed = true;
            }
            acts.P.n++; // EV attribution for split will be at the end via profit
            // replace current hand with h1, insert h2 next
            playerHands.splice(hIndex,1,h1);
            playerHands.splice(hIndex+1,0,h2);
            // continue with h1, then loop naturally to h2
            continue;
          }
          if ((a === 'D' || a === 'Dh' || a === 'Ds') && canDoubleNow) {
            hand.cards.push(shoe.draw());
            hand.dbl = true;
            hand.bet *= 2;
            hand.completed = true; // double takes one card then stand
            acts.D.n++;
            break;
          }
          if (a === 'Ds' && !canDoubleNow) {
            hand.completed = true; // stand
            acts.S.n++;
            break;
          }
          if (a === 'Dh' && !canDoubleNow) {
            hand.cards.push(shoe.draw());
            if (isBust(hand.cards)) hand.completed = true;
            acts.H.n++;
            continue;
          }
          if (a === 'S') {
            hand.completed = true;
            acts.S.n++;
            break;
          }
          // default = Hit
          hand.cards.push(shoe.draw());
          if (isBust(hand.cards)) {
            hand.completed = true;
          }
          acts.H.n++;
        }
      }

      // Dealer plays if any hand still contesting
      let anyActive = playerHands.some(h=>!h.surrendered && !isBust(h.cards) && !isBlackjack(h.cards));
      if (anyActive) {
        // if no-peek and dealer has BJ, handle OBO or lose-all
        const dealerIsBJ = isBlackjack(dealer);
        if (noPeek && dealerIsBJ) {
          // If rule is lose only original, then doubles and splits lose only original portions?
          // We implement: lose only 1 unit per original hand (not per double/split) if noPeekLoseOnlyOriginal=true,
          // else lose full bets on the table.
          const loseOnlyOriginal = rules.noPeekLoseOnlyOriginal;
          let loss = 0;
          if (loseOnlyOriginal) {
            // count original hands (pre-splits)
            loss = 1; // exactly one original hand
          } else {
            // lose everything on table for non-blackjack player hands
            for (let h of playerHands) loss += h.bet;
          }
          profit -= loss;
          losses += 1;
          outcomes.push(profit);
          if (progress && (i%1000===0)) progress(i+1, hands);
          continue;
        }

        while (dealerShouldHit(dealer, rules)) {
          dealer.push(shoe.draw());
        }
      }

      // Settle
      const dealerT = total(dealer);
      const dealerBust = dealerT > 21;

      // If player had natural BJ and dealer not BJ, pay now
      if (playerHasBJInitially && !isBlackjack(dealer)) {
        profit += payoutBlackjack(rules);
        wins += 1;
      } else {
        // For each hand
        let roundWin=false, roundLoss=false, roundPush=false;
        for (let h of playerHands) {
          if (h.surrendered) {
            roundLoss = true; // we count surrender as loss in W/L, but EV already accounted
            continue;
          }
          const pT = total(h.cards);
          const pBust = pT > 21;

          if (isBlackjack(h.cards) && !isBlackjack(dealer)) {
            profit += payoutBlackjack(rules) * h.bet; // rare for split hands unless allowed, but we'll allow if it happens
            roundWin = true;
            continue;
          }
          if (pBust) {
            profit -= h.bet;
            roundLoss = true;
            continue;
          }
          if (dealerBust) {
            profit += h.bet;
            roundWin = true;
            continue;
          }
          if (pT > dealerT) {
            profit += h.bet;
            roundWin = true;
          } else if (pT < dealerT) {
            profit -= h.bet;
            roundLoss = true;
          } else {
            roundPush = true;
          }
        }
        if (roundWin && !roundLoss) wins += 1;
        else if (roundLoss && !roundWin) losses += 1;
        else pushes += 1; // if mix, count as push for W/L tracking, EV is correct
      }
    }

    // accumulate per-state EV using final profit (per initial hand)
    // naive attribution: attribute full profit to most frequent state encountered in that round
    // track by first decision state to prioritize opening decisions
    // For now, skip complex attribution and only count first state encountered
    // (worker collects per-state frequencies earlier via stateStats.actions)
    outcomes.push(profit);
    // add profit equally to each visited state proportionally later? Simpler: add to overall sum now
    if (progress && (i%1000===0)) progress(i+1, hands);
  }

  // Summaries
  const n = outcomes.length;
  const mean = outcomes.reduce((a,b)=>a+b,0)/n;
  const sd = Math.sqrt(Math.max(outcomes.reduce((a,b)=>a+b*b,0)/n - mean*mean, 0));
  // 95% CI
  const se = sd / Math.sqrt(n);
  const m = 1.959964 * se;
  const ci = [mean - m, mean + m];

  // Action EVs
  for (let k of Object.keys(acts)) {
    if (acts[k].n===0) continue;
    acts[k].ev = acts[k].sum / acts[k].n;
  }

  // Side bet ROI
  const sides = Object.keys(sideStats).map(name => {
    const v = sideStats[name];
    const roi = v.sum / max1(v.n * (v.wager||1));
    return {name, n:v.n, profit:v.sum, roi};
  });

  // Build state summary: frequency only; recommendations will use micro-sim if requested
  const states = Object.keys(stateStats).map(k => ({
    state:k, n: Object.values(stateStats[k].actions).reduce((a,b)=>a+b,0),
    actions: stateStats[k].actions
  })).sort((a,b)=>b.n-a.n).slice(0,80);

  return {
    n,
    wins, losses, pushes,
    evPerHand: mean,
    sd, ci,
    actions: acts,
    states,
    sides
  };
}

function max1(x){ return Math.max(1e-9, x); }
