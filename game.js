/**
 * Core game state and rules, ported from the original JavaFX project.
 * All game data comes from data.js (generated from the original JSON files).
 */
(function () {
  const D = window.GAME_DATA;
  let nextUid = 1;

  const clone = (obj) => JSON.parse(JSON.stringify(obj));
  const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  // Monster stats follow the original Monster.initialMonster() ranges, but are
  // softened so a full 10-floor run is actually winnable with the original cards.
  const MONSTER_STATS = {
    1: { hp: [50, 100], attack: [2, 5] },
    2: { hp: [90, 140], attack: [5, 9] },
    3: { hp: [130, 180], attack: [8, 12] },
    4: { hp: [170, 220], attack: [10, 14] },
    5: { hp: [200, 260], attack: [12, 16] },
  };

  const MAP_ROWS = 10;
  const MAP_COLS = 7;

  const Game = {
    state: {
      screen: 'menu',
      character: null,
      pools: null,
      monster: null,
      combat: null,
      map: null,
      reward: null,
      message: '',
      settings: { volume: 0.5, muted: false },
    },

    reset() {
      this.state.screen = 'menu';
      this.state.character = null;
      this.state.pools = null;
      this.state.monster = null;
      this.state.combat = null;
      this.state.map = null;
      this.state.reward = null;
      this.state.message = '';
    },

    makeCard(template) {
      return Object.assign(clone(template), { uid: nextUid++ });
    },

    /** Create a fresh run for the chosen character. */
    startRun(charName) {
      const base = D.characters[charName];
      const startingRelic = clone(D.relics[0]); // Burning Blood
      const char = {
        name: base.name,
        image: base.image,
        description: base.description,
        hp: base.hp,
        maxHp: base.hp,
        gold: base.gold,
        baseEnergy: base.energy,
        cards: [],
        draw: [],
        discard: [],
        potions: [],
        relics: [startingRelic],
      };

      const pools = {
        cards: D.cards.filter((c) => c.character === charName).map(clone),
        potions: D.potions.map(clone),
        relics: D.relics.slice(1).map(clone),
      };

      // Original game gives the player the first 15 cards of their character.
      for (let i = 0; i < 15 && pools.cards.length; i++) {
        char.cards.push(this.makeCard(pools.cards.shift()));
      }
      char.potions.push(clone(pools.potions.shift()));
      char.potions.push(clone(pools.potions.shift()));

      this.state.character = char;
      this.state.pools = pools;
      this.state.map = this.generateMap();
      this.state.reward = null;
      this.state.message = '';
      return char;
    },

    generateMap() {
      const grid = [];
      for (let r = 0; r < MAP_ROWS; r++) grid.push(new Array(MAP_COLS).fill(null));

      const nodeType = (r) => {
        if (r === 0) return 'boss';
        if (r === MAP_ROWS - 1) return 'start';
        if (r === 3 || r === 7) return 'rest';
        const roll = Math.random();
        return roll < 0.55 ? 'combat' : roll < 0.72 ? 'rest' : roll < 0.88 ? 'treasure' : 'shop';
      };

      // Build a guaranteed connected path from the start to the boss. Each
      // step moves at most one column, so consecutive rows are always linked.
      let col = 3;
      for (let r = MAP_ROWS - 1; r >= 0; r--) {
        grid[r][col] = { type: nodeType(r), visited: r === MAP_ROWS - 1 };
        if (r > 0) col = Math.max(0, Math.min(MAP_COLS - 1, col + randInt(-1, 1)));
      }

      // Scatter extra nodes so the player has a choice of route each floor.
      for (let r = MAP_ROWS - 2; r >= 1; r--) {
        const extra = randInt(1, 3);
        const cols = shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, extra);
        cols.forEach((c) => {
          if (!grid[r][c]) grid[r][c] = { type: nodeType(r), visited: false };
        });
      }

      // Drop any node that cannot eventually reach the boss, so no choice
      // can strand the player on a dead end.
      grid[0].forEach((n) => { if (n) n.good = true; });
      for (let r = 1; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
          const n = grid[r][c];
          if (!n) continue;
          const leadsUp = [-1, 0, 1].some((dc) => {
            const c2 = c + dc;
            return c2 >= 0 && c2 < MAP_COLS && grid[r - 1][c2] && grid[r - 1][c2].good;
          });
          if (!leadsUp) grid[r][c] = null;
          else n.good = true;
        }
      }

      return { grid, current: { r: MAP_ROWS - 1, c: 3 } };
    },

    /** Nodes on the next row up that can be reached from the current node. */
    reachableNodes() {
      const map = this.state.map;
      if (!map) return [];
      const r = map.current.r - 1;
      if (r < 0) return [];
      const result = [];
      for (let c = 0; c < MAP_COLS; c++) {
        if (map.grid[r][c] && Math.abs(c - map.current.c) <= 1) {
          result.push({ r, c, node: map.grid[r][c] });
        }
      }
      return result;
    },

    enterNode(r, c) {
      const map = this.state.map;
      const node = map.grid[r][c];
      if (!node) return null;
      map.current = { r, c };
      node.visited = true;
      this.state.reward = null;
      this.state.message = '';

      if (node.type === 'combat' || node.type === 'boss') {
        const level = node.type === 'boss' ? 5 : r <= 7 ? 1 : r <= 4 ? 2 : 3;
        this.startCombat(level);
        return 'combat';
      }
      if (node.type === 'rest') return 'rest';
      if (node.type === 'treasure') return 'treasure';
      if (node.type === 'shop') return 'shop';
      return 'map';
    },

    startCombat(level) {
      const stats = MONSTER_STATS[level] || MONSTER_STATS[1];
      const template = choice(D.monsters.filter((m) => m.level === level)) || D.monsters[0];
      const hp = randInt(stats.hp[0], stats.hp[1]);
      this.state.monster = {
        name: ['Cultist', 'Jaw Worm', 'Gremlin', 'Sentry', 'The Champ'][level - 1] || 'Monster',
        level,
        image: template.image,
        hp,
        maxHp: hp,
        attack: randInt(stats.attack[0], stats.attack[1]),
        attackRange: stats.attack,
      };

      const char = this.state.character;
      const energyBoost = char.relics.reduce((sum, r) => sum + (r.energyBoost || 0), 0);
      const maxEnergy = Math.min(6, char.baseEnergy + energyBoost);
      char.draw = shuffle(char.cards.map((c) => clone(c)));
      char.discard = [];

      this.state.combat = {
        maxEnergy,
        energy: maxEnergy,
        hand: [],
        defence: 0,
        attackBoost: 0,
        turn: 1,
      };
      this.drawCards(5);
    },

    relicBonus(key) {
      return this.state.character.relics.reduce((sum, r) => sum + (r[key] || 0), 0);
    },

    drawCards(n) {
      const char = this.state.character;
      const hand = this.state.combat.hand;
      for (let i = 0; i < n; i++) {
        if (!char.draw.length) {
          if (!char.discard.length) break;
          char.draw = shuffle(char.discard);
          char.discard = [];
        }
        hand.push(char.draw.pop());
      }
    },

    canPlayCard(uid) {
      const c = this.state.combat;
      const card = c.hand.find((x) => x.uid === uid);
      return !!card && c.energy >= card.energyCost;
    },

    playCard(uid) {
      const c = this.state.combat;
      const char = this.state.character;
      const monster = this.state.monster;
      const index = c.hand.findIndex((x) => x.uid === uid);
      if (index < 0 || c.energy < c.hand[index].energyCost) return { ok: false };

      const card = c.hand.splice(index, 1)[0];
      c.energy -= card.energyCost;
      const damage = card.damage + c.attackBoost + this.relicBonus('attackBoost');
      c.defence += card.defence + this.relicBonus('defenceBoost');
      char.discard.push(card);
      monster.hp = Math.max(0, monster.hp - damage);

      return { ok: true, damage, killed: monster.hp <= 0 };
    },

    finishCombat() {
      const monster = this.state.monster;
      const char = this.state.character;
      const gold = 15 + monster.level * 10;
      char.gold += gold;
      const cardPool = this.state.pools.cards;
      const card = cardPool.length ? this.makeCard(cardPool.splice(0, 1)[0]) : null;
      if (card) char.cards.push(card);
      this.state.reward = {
        gold, card, final: monster.level === 5,
        message: 'Victory! You defeated the ' + monster.name + '.',
      };
      this.state.combat = null;
      this.state.monster = null;
      return this.state.reward;
    },

    endTurn() {
      const c = this.state.combat;
      const char = this.state.character;
      const monster = this.state.monster;
      const incoming = monster.attack;
      const blocked = Math.min(c.defence, incoming);
      const taken = incoming - blocked;
      char.hp = Math.max(0, char.hp - taken);
      char.discard.push(...c.hand);
      c.hand = [];
      c.defence = 0;
      c.attackBoost = 0;
      c.energy = c.maxEnergy;
      c.turn += 1;
      monster.attack = randInt(monster.attackRange[0], monster.attackRange[1]);
      this.drawCards(5);
      return { taken, blocked, dead: char.hp <= 0 };
    },

    usePotion(index) {
      const char = this.state.character;
      const p = char.potions[index];
      if (!p) return false;
      char.hp = Math.min(char.maxHp, char.hp + p.hpBoost);
      if (this.state.combat) {
        this.state.combat.attackBoost += p.attackBoost;
        this.state.combat.defence += p.defenceBoost;
      }
      char.potions.splice(index, 1);
      return true;
    },

    rest() {
      const char = this.state.character;
      const healed = Math.min(char.maxHp - char.hp, Math.round(char.maxHp * 0.15));
      char.hp += healed;
      this.state.message = 'You rested and recovered ' + healed + ' HP.';
      return healed;
    },

    openTreasure() {
      const char = this.state.character;
      const pools = this.state.pools;
      const roll = Math.random();
      let reward;
      if (roll < 0.4 && pools.cards.length) {
        const item = this.makeCard(pools.cards.shift());
        char.cards.push(item);
        reward = { type: 'card', item, image: item.image, text: 'You found the card ' + item.name + '!' };
      } else if (roll < 0.6 && pools.potions.length) {
        const item = pools.potions.shift();
        char.potions.push(item);
        reward = { type: 'potion', item, image: item.image, text: 'You found a ' + item.name + '!' };
      } else if (roll < 0.8 && pools.relics.length) {
        const item = pools.relics.shift();
        char.relics.push(item);
        reward = { type: 'relic', item, image: item.image, text: 'You found the relic ' + item.name + '!' };
      } else {
        char.gold += 150;
        reward = { type: 'gold', image: 'earnGold.png', text: 'You found 150 gold!' };
      }
      this.state.reward = reward;
      return reward;
    },

    shopItems() {
      return {
        cards: this.state.pools.cards.slice(0, 5),
        potions: this.state.pools.potions.slice(0, 2),
        relics: this.state.pools.relics.slice(0, 2),
      };
    },

    buy(kind, index) {
      const char = this.state.character;
      const pool = this.state.pools[kind];
      const prices = { cards: 50, potions: 30, relics: 100 };
      const price = prices[kind];
      if (!pool || !pool[index] || char.gold < price) return { ok: false };
      char.gold -= price;
      const item = pool.splice(index, 1)[0];
      if (kind === 'cards') char.cards.push(this.makeCard(item));
      else char[kind].push(item);
      return { ok: true, item };
    },

    gameOver() {
      const hp = this.state.character.hp;
      this.state.reward = null;
      return hp <= 0;
    },
  };

  window.Game = Game;
})();
