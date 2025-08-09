import { rand } from './utils.js';

const RANKS = ['2','3','4','5','6','7','8','9','T','J','Q','K','A'];
const SUITS = ['♠','♥','♦','♣'];

export function makeDeck() {
  const d = [];
  for (let r of RANKS) {
    for (let s of SUITS) {
      d.push({rank:r, suit:s});
    }
  }
  return d;
}
export function shuffle(array, rnd) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

export class Shoe {
  constructor({decks=6, penetration=0.75, seed=Date.now()}) {
    this.decks = decks;
    this.penetration = penetration;
    this.seedState = { value: seed|0 };
    this.cards = [];
    this.cutIndex = 0;
    this.reset();
  }
  rnd() { return rand(this.seedState); }
  reset() {
    this.cards = [];
    for (let i = 0; i < this.decks; i++) {
      this.cards.push(...makeDeck());
    }
    shuffle(this.cards, this.rnd.bind(this));
    const cutDepth = Math.floor(this.cards.length * this.penetration);
    this.cutIndex = this.cards.length - cutDepth;
    this.index = 0;
  }
  needShuffle() {
    return this.index >= this.cutIndex;
  }
  draw() {
    if (this.index >= this.cards.length) this.reset();
    return this.cards[this.index++];
  }
  peek(idx=0) {
    const p = this.index + idx;
    if (p >= this.cards.length) return null;
    return this.cards[p];
  }
}
