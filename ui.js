/**
 * Screen rendering and interaction for the browser port.
 * The original JavaFX FXML screens are reproduced as HTML at a fixed
 * 1440x900 resolution that is scaled to fit the browser window.
 */
(function () {
  const D = window.GAME_DATA;
  const Game = window.Game;
  const stage = document.getElementById('stage');
  const audio = document.getElementById('bgm');
  let returnScreen = 'menu';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const nodeX = (c) => 103 + c * (1440 / 7);
  const nodeY = (r) => 48 + r * 90;

  function fit() {
    const scale = Math.min(window.innerWidth / 1440, window.innerHeight / 900);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }

  function cardHTML(card, opts) {
    opts = opts || {};
    const action = opts.action ? ` data-action="${opts.action}" data-uid="${card.uid}"` : '';
    const badges = [];
    if (card.damage) badges.push(`<span class="badge dmg">${card.damage} dmg</span>`);
    if (card.defence) badges.push(`<span class="badge def">${card.defence} block</span>`);
    return `<div class="card ${opts.cls || ''}"${action} title="${esc(card.description || card.name)}">
      <img src="${card.image}" alt="${esc(card.name)}">
      <span class="cost">${card.energyCost}</span>
      <span class="badges">${badges.join('')}</span>
      <span class="card-name">${esc(card.name)}</span>
    </div>`;
  }

  function potionSlot(i) {
    const p = Game.state.character.potions[i];
    const src = p ? p.image : 'NoPotion.png';
    const tip = p
      ? `${p.name}\nAttack +${p.attackBoost}\nBlock +${p.defenceBoost}\nHP +${p.hpBoost}\n(click to drink)`
      : 'Empty potion slot';
    return `<button class="potion" data-action="use-potion" data-index="${i}" title="${esc(tip)}">
      <img src="${src}" alt=""></button>`;
  }

  function topBar(withNav) {
    const ch = Game.state.character;
    return `<div class="topbar">
      <img class="topbar-bg" src="bar.png" alt="">
      <img class="heart" src="heart.png" alt="">
      <span class="hp-text">${ch.hp}/${ch.maxHp}</span>
      <div class="potions">${[0, 1, 2].map(potionSlot).join('')}</div>
      <img class="gold-icon" src="gold.png" alt="">
      <span class="gold-text">${ch.gold}</span>
      ${withNav ? `<button class="icon-btn" data-action="map" title="Map"><img src="map.png" alt=""></button>
      <button class="icon-btn" data-action="settings" title="Settings"><img src="settings.png" alt=""></button>` : ''}
    </div>
    <div class="relic-bar">${ch.relics.map((r) => `<div class="relic" title="${esc(r.name + '\nAttack +' + r.attackBoost + '\nBlock +' + r.defenceBoost + '\nHP +' + r.hpBoost + '\nEnergy +' + r.energyBoost)}"><img src="${r.image}" alt=""></div>`).join('')}</div>`;
  }

  function renderMenu() {
    stage.innerHTML = `<div class="screen menu">
      <img class="bg" src="MainMenuBackground.jpg" alt="">
      <div class="title">Slay the Spire</div>
      <div class="menu-items">
        <div class="menu-item" data-action="play">Play</div>
        <div class="menu-item" data-action="compendium">Compendium</div>
        <div class="menu-item" data-action="settings">Settings</div>
        <div class="menu-item" data-action="quit">Quit</div>
      </div>
      <div class="credit">Original JavaFX game: Bilkent CS 319, group 1A-SS — Gamze Burcu Ayhan, Ekin Doğaç Öztürk, Farid Mirzayev, Okan Alp Ünver, Nihat Bartu Serttaş<br>Browser port (EaglerSlayTheSpire): relesermton · Slay the Spire by Mega Crit Games</div>
    </div>`;
  }

  function renderSelect() {
    const info = (name) => {
      const c = D.characters[name];
      const relic = D.relics[0];
      return `<div class="sel-name">${esc(c.name)}</div>
        <div class="sel-stats">
          <img src="heart.png" alt=""><span class="sel-hp">HP: ${c.hp}</span>
          <img src="gold.png" alt=""><span class="sel-gold">Gold: ${c.gold}</span>
        </div>
        <div class="sel-desc">${esc(c.description)}</div>
        <div class="sel-relic"><img src="${relic.image}" alt=""><span>${esc(relic.name)}</span></div>`;
    };
    stage.innerHTML = `<div class="screen select">
      <img class="bg" id="portrait" src="${D.characters.Ironclad.portrait}" alt="">
      <div class="char-info" id="char-info">${info('Ironclad')}</div>
      <button class="back-btn" data-action="menu">← Back</button>
      <div class="char-buttons">
        ${['Ironclad', 'Defect', 'Watcher'].map((name) => {
          const img = name.toLowerCase() + 'Button.png';
          return `<button class="char-btn" data-char="${name}" data-action="select-char"><img src="${img}" alt="${name}"><span>${name}</span></button>`;
        }).join('')}
      </div>
    </div>`;
    document.querySelectorAll('[data-char]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        document.getElementById('char-info').innerHTML = info(btn.dataset.char);
        document.getElementById('portrait').src = D.characters[btn.dataset.char].portrait;
      });
    });
  }

  function renderMap() {
    const map = Game.state.map;
    const reach = Game.reachableNodes();
    const reachSet = new Set(reach.map((n) => `${n.r},${n.c}`));
    const ch = Game.state.character;
    let lines = '';
    for (let r = 1; r < 10; r++) {
      for (let c = 0; c < 7; c++) {
        if (!map.grid[r][c]) continue;
        for (let c2 = c - 1; c2 <= c + 1; c2++) {
          if (c2 >= 0 && c2 < 7 && map.grid[r - 1][c2]) {
            lines += `<line x1="${nodeX(c)}" y1="${nodeY(r)}" x2="${nodeX(c2)}" y2="${nodeY(r - 1)}"/>`;
          }
        }
      }
    }
    const icons = { combat: 'combatIcon.png', rest: 'restIcon.png', treasure: 'treasureIcon.png', shop: 'shopIcon.png', boss: 'monster.png', start: 'currentIcon.png' };
    const labels = { combat: 'Combat', rest: 'Rest', treasure: 'Treasure', shop: 'Shop', boss: 'BOSS', start: 'Start' };
    let nodes = '';
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 7; c++) {
        const n = map.grid[r][c];
        if (!n) continue;
        const key = `${r},${c}`;
        const isCurrent = map.current.r === r && map.current.c === c;
        const isReach = reachSet.has(key);
        const classes = ['map-node', n.visited ? 'visited' : '', isReach ? 'reachable' : '', isCurrent ? 'current' : '', n.type].join(' ');
        const action = isReach ? ` data-action="map-node" data-r="${r}" data-c="${c}"` : '';
        nodes += `<div class="${classes}"${action} style="left:${nodeX(c)}px;top:${nodeY(r)}px" title="${labels[n.type]}">
          <img src="${icons[n.type]}" alt="">
          <span class="node-label">${labels[n.type]}</span>
        </div>`;
      }
    }
    stage.innerHTML = `<div class="screen map">
      <img class="bg" src="mapBg1.png" alt="">
      <div class="map-panel">
        <div class="map-title">The Spire</div>
        <button class="text-btn" data-action="settings">Settings</button>
        <button class="text-btn" data-action="menu">Quit run</button>
      </div>
      <svg class="map-lines" width="1440" height="900">${lines}</svg>
      ${nodes}
      <div class="map-status">❤ ${ch.hp}/${ch.maxHp} &nbsp; · &nbsp; ⚜ ${ch.gold} gold &nbsp; · &nbsp; Click a glowing node to continue upward ↑</div>
    </div>`;
  }

  function renderCombat() {
    const s = Game.state;
    const ch = s.character;
    const m = s.monster;
    const c = s.combat;
    stage.innerHTML = `<div class="screen combat">
      <img class="bg" src="playBackground.jpg" alt="">
      ${topBar(true)}
      <div class="fighter player">
        <img src="${ch.image}" alt="">
        <div class="fighter-hp">${ch.hp} / ${ch.maxHp}</div>
        <div class="fighter-name">${esc(ch.name)}</div>
      </div>
      <div class="fighter enemy">
        <div class="intent" title="Damage next turn">⚔ ${m.attack}</div>
        <img src="${m.image}" alt="">
        <div class="fighter-hp">${m.hp} / ${m.maxHp}</div>
        <div class="fighter-name">${esc(m.name)} · Lv ${m.level}</div>
      </div>
      <div class="energy"><img src="energyImage.png" alt=""><span>${c.energy}/${c.maxEnergy}</span></div>
      <button class="pile draw" data-action="draw-pile" title="Draw pile"><img src="drawImage.png" alt=""><span class="count">${ch.draw.length}</span></button>
      <button class="pile discard" data-action="discard-pile" title="Discard pile"><img src="discardImage.png" alt=""><span class="count">${ch.discard.length}</span></button>
      <div class="hand">${c.hand.map((card) => cardHTML(card, { action: 'play-card' })).join('')}</div>
      <button class="end-turn" data-action="end-turn" title="End turn"><img src="endTurnImage.png" alt=""></button>
      <div class="combat-log">Turn ${c.turn} &nbsp;·&nbsp; Block ${c.defence} &nbsp;·&nbsp; Bonus damage +${c.attackBoost}</div>
    </div>`;
  }

  function renderResult(kind) {
    const r = Game.state.reward;
    const ch = Game.state.character;
    if (kind === 'victory') {
      stage.innerHTML = `<div class="screen result">
        <img class="bg" src="playBackground.jpg" alt="">
        <div class="result-panel">
          <h1>Victory!</h1>
          <p>${esc(r.message)}</p>
          <div class="reward-row"><img class="reward-img" src="${r.card ? r.card.image : 'earnGold.png'}" alt=""></div>
          <p class="reward-text">+${r.gold} gold${r.card ? ' · ' + esc(r.card.name) + ' added to your deck' : ''}</p>
          <button class="big-btn" data-action="result-continue">Continue</button>
        </div>
      </div>`;
    } else if (kind === 'win') {
      stage.innerHTML = `<div class="screen result">
        <img class="bg" src="bg.png" alt="">
        <div class="result-panel">
          <h1>The Spire is Conquered!</h1>
          <p>You reached the top and defeated the final guardian.</p>
          <p class="reward-text">${Game.state.character.hp} HP left · ${Game.state.character.gold} gold · ${Game.state.character.cards.length} cards</p>
          <button class="big-btn" data-action="new-run">New run</button>
        </div>
      </div>`;
    } else {
      stage.innerHTML = `<div class="screen result">
        <img class="bg" src="black.jpeg" alt="">
        <div class="result-panel">
          <h1 class="defeat">Game Over</h1>
          <p>The Spire claims another challenger.</p>
          <button class="big-btn" data-action="menu">Back to menu</button>
        </div>
      </div>`;
    }
  }

  function renderRest() {
    stage.innerHTML = `<div class="screen rest">
      <img class="bg" src="rest_background.jpg" alt="">
      <div class="center-panel">
        <img src="rest.png" alt="">
        <h1>Rest Site</h1>
        <p>${esc(Game.state.message)}</p>
        <button class="big-btn" data-action="rest-continue">Continue</button>
      </div>
    </div>`;
  }

  function renderTreasure() {
    const r = Game.state.reward;
    stage.innerHTML = `<div class="screen treasure">
      <img class="bg" src="bg.png" alt="">
      ${r ? `<div class="treasure-reward">
          <img class="reward-img" src="${r.image}" alt="">
          <p>${esc(r.text)}</p>
        </div>` : `<button class="chest" data-action="open-chest" title="Open chest"><img src="chest.png" alt="Chest"></button>
        <p class="chest-hint">Click the chest to open it</p>`}
      <button class="big-btn corner" data-action="treasure-continue">Continue →</button>
    </div>`;
  }

  function renderShop() {
    const s = Game.shopItems();
    const items = [
      ...s.cards.map((x, i) => ({ kind: 'cards', i, item: x, price: 50 })),
      ...s.potions.map((x, i) => ({ kind: 'potions', i, item: x, price: 30 })),
      ...s.relics.map((x, i) => ({ kind: 'relics', i, item: x, price: 100 })),
    ];
    stage.innerHTML = `<div class="screen shop">
      <img class="bg" src="treasure.jpg" alt="">
      <div class="shop-panel">
        <h1>The Merchant</h1>
        <p class="shop-gold">⚜ ${Game.state.character.gold} gold</p>
        ${Game.state.message ? `<p class="shop-msg">${esc(Game.state.message)}</p>` : ''}
        <div class="shop-grid">${items.map((e) => `<button class="shop-item" data-action="buy" data-kind="${e.kind}" data-index="${e.i}" title="${esc(e.item.description || e.item.name || '')}">
          <img src="${e.item.image}" alt=""><span>${esc(e.item.name)}</span><span class="price">${e.price} ⚜</span>
        </button>`).join('') || '<p class="shop-empty">Sold out!</p>'}</div>
        <button class="big-btn" data-action="leave-shop">Leave shop</button>
      </div>
    </div>`;
  }

  function renderPile(which) {
    const ch = Game.state.character;
    const cards = which === 'draw' ? ch.draw : ch.discard;
    stage.innerHTML = `<div class="screen pile">
      <img class="bg" src="bg.png" alt="">
      <div class="pile-panel">
        <h1>${which === 'draw' ? 'Draw Pile' : 'Discard Pile'} <small>(${cards.length} cards)</small></h1>
        <div class="pile-grid">${cards.length ? cards.map((c) => cardHTML(c)).join('') : '<p class="empty">This pile is empty.</p>'}</div>
        <button class="big-btn" data-action="pile-back">← Back to battle</button>
      </div>
    </div>`;
  }

  function renderCompendium() {
    stage.innerHTML = `<div class="screen comp">
      <img class="bg" src="ironcladPortrait.png" alt="">
      <div class="comp-menu">
        <h1>Compendium</h1>
        ${['Ironclad', 'Defect', 'Watcher'].map((n) => `<button class="big-btn" data-action="comp-list" data-kind="${n}">${n} Cards</button>`).join('')}
        <button class="big-btn" data-action="comp-list" data-kind="potions">Potions</button>
        <button class="big-btn" data-action="comp-list" data-kind="relics">Relics</button>
        <button class="text-btn" data-action="menu">← Back</button>
      </div>
    </div>`;
  }

  function renderCompList(kind) {
    let items;
    if (kind === 'potions') {
      items = D.potions.map((p) => ({ name: p.name, image: p.image, desc: `Attack +${p.attackBoost} · Block +${p.defenceBoost} · HP +${p.hpBoost}` }));
    } else if (kind === 'relics') {
      items = D.relics.map((r) => ({ name: r.name, image: r.image, desc: `Attack +${r.attackBoost} · Block +${r.defenceBoost} · HP +${r.hpBoost} · Energy +${r.energyBoost}` }));
    } else {
      items = D.cards.filter((c) => c.character === kind).map((c) => ({ name: c.name, image: c.image, desc: `${c.energyCost} energy · ${c.damage} damage · ${c.defence} block\n${c.description}` }));
    }
    stage.innerHTML = `<div class="screen comp">
      <img class="bg" src="bg.png" alt="">
      <div class="comp-list-panel">
        <h1>${esc(kind)} <small>(${items.length})</small></h1>
        <div class="comp-grid">${items.map((it) => `<div class="comp-item" title="${esc(it.desc)}"><img src="${it.image}" alt=""><span>${esc(it.name)}</span></div>`).join('')}</div>
        <button class="big-btn" data-action="comp-back">← Back</button>
      </div>
    </div>`;
  }

  function renderSettings() {
    const s = Game.state.settings;
    stage.innerHTML = `<div class="screen settings">
      <img class="bg" src="bg.png" alt="">
      <div class="settings-panel">
        <h1>Settings</h1>
        <label>Volume <input type="range" id="volume" min="0" max="100" value="${Math.round(s.volume * 100)}"></label>
        <label><input type="checkbox" id="mute" ${s.muted ? 'checked' : ''}> Mute</label>
        <label><input type="checkbox" id="music" ${audio && !audio.paused ? 'checked' : ''}> Music</label>
        <button class="big-btn" data-action="settings-back">Back</button>
        <button class="big-btn" data-action="quit">Quit to menu</button>
      </div>
    </div>`;
    document.getElementById('volume').addEventListener('input', (e) => {
      Game.state.settings.volume = e.target.value / 100;
      if (audio) audio.volume = Game.state.settings.volume;
      Game.state.settings.muted = false;
      document.getElementById('mute').checked = false;
    });
    document.getElementById('mute').addEventListener('change', (e) => {
      Game.state.settings.muted = e.target.checked;
      if (audio) audio.muted = e.target.checked;
    });
    document.getElementById('music').addEventListener('change', (e) => {
      if (!audio) return;
      if (e.target.checked) audio.play().catch(() => {});
      else audio.pause();
    });
  }

  const renderers = {
    menu: renderMenu,
    select: renderSelect,
    map: renderMap,
    combat: renderCombat,
    victory: () => renderResult('victory'),
    win: () => renderResult('win'),
    defeat: () => renderResult('defeat'),
    rest: renderRest,
    treasure: renderTreasure,
    shop: renderShop,
    'pile-draw': () => renderPile('draw'),
    'pile-discard': () => renderPile('discard'),
    compendium: renderCompendium,
    'comp-list': () => renderCompList(UI.compKind),
    settings: renderSettings,
  };

  const UI = {
    compKind: 'Ironclad',

    show(screen) {
      Game.state.screen = screen;
      (renderers[screen] || renderMenu)();
    },

    handle(action, data) {
      if (action === 'play') return this.show('select');
      if (action === 'menu') { Game.reset(); return this.show('menu'); }
      if (action === 'quit') { Game.reset(); return this.show('menu'); }
      if (action === 'compendium') return this.show('compendium');
      if (action === 'settings') { returnScreen = Game.state.screen; return this.show('settings'); }
      if (action === 'settings-back') return this.show(returnScreen);
      if (action === 'select-char') {
        Game.startRun(data.char);
        return this.show('map');
      }
      if (action === 'map') return this.show('map');
      if (action === 'map-node') {
        const route = Game.enterNode(+data.r, +data.c);
        if (route === 'rest') Game.rest();
        return this.show(route || 'map');
      }
      if (action === 'draw-pile') return this.show('pile-draw');
      if (action === 'discard-pile') return this.show('pile-discard');
      if (action === 'pile-back') return this.show('combat');
      if (action === 'play-card') {
        const result = Game.playCard(+data.uid);
        if (!result.ok) return;
        if (result.killed) {
          Game.finishCombat();
          return this.show('victory');
        }
        return this.show('combat');
      }
      if (action === 'end-turn') {
        const result = Game.endTurn();
        if (result.dead) return this.show('defeat');
        return this.show('combat');
      }
      if (action === 'use-potion') { Game.usePotion(+data.index); return this.show('combat'); }
      if (action === 'result-continue') {
        const final = Game.state.reward && Game.state.reward.final;
        Game.state.reward = null;
        return this.show(final ? 'win' : 'map');
      }
      if (action === 'new-run') { Game.reset(); return this.show('menu'); }
      if (action === 'rest-continue') return this.show('map');
      if (action === 'open-chest') { Game.openTreasure(); return this.show('treasure'); }
      if (action === 'treasure-continue') return this.show('map');
      if (action === 'leave-shop') { Game.state.message = ''; return this.show('map'); }
      if (action === 'buy') {
        const result = Game.buy(data.kind, +data.index);
        Game.state.message = result.ok ? `Bought ${result.item.name}!` : 'Not enough gold!';
        return this.show('shop');
      }
      if (action === 'comp-list') { this.compKind = data.kind; return this.show('comp-list'); }
      if (action === 'comp-back') return this.show('compendium');
    },

    init() {
      fit();
      window.addEventListener('resize', fit);
      stage.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action]');
        if (!el) return;
        if (audio && audio.paused && !Game.state.settings.muted) audio.play().catch(() => {});
        this.handle(el.dataset.action, el.dataset);
      });
      if (audio) audio.volume = Game.state.settings.volume;
      this.show('menu');
    },
  };

  window.UI = UI;
  UI.init();
})();
