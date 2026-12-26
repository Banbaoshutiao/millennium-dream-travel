/* ==========================================================================
   梦维行 · 千禧年之梦 — game logic / audio / input / persistence
   Vanilla JS, no build step. Works on desktop (WASD + Z/X/C) and touch.
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants & tiny helpers
     ------------------------------------------------------------------------ */
  const STORE_KEY = 'dreamwalk.millennium.v1';
  const WORLD = { w: 1600, h: 900 };
  const VIEW_BASE_H = 540;
  const SPAWN = { x: 800, y: 600, facing: 'down' };
  const PLAYER = { radius: 10.5, offsetY: 6, walkSpeed: 138, runSpeed: 224 };
  const NPC = {
    x: 895, y: 550, colX: 895, colY: 542, colR: 16,
    interactR: 82, drawW: 36, drawH: 64
  };
  // The cyan "A" pad under the painted SHOP sign, and the red "B" patch
  // where PAC stands. Keep these footprints in world coordinates so the
  // interaction prompts move with the map camera.
  const SHOP_ZONE = { x: 536, y: 413, w: 50, h: 46 };
  // The painted A pad sits just above the walkable sidewalk. Treat the strip
  // directly in front of it as part of the doorway so the player can reach it
  // with their feet, just as they would step onto the mat of a real shop.
  const SHOP_TRIGGER = { x: SHOP_ZONE.x - 8, y: SHOP_ZONE.y, w: SHOP_ZONE.w + 16, h: 102 };
  const PAC = {
    x: 640, y: 550, colX: 640, colY: 542, colR: 16,
    interactR: 88, drawW: 38, drawH: 92, srcX: 482, srcY: 15, srcW: 375, srcH: 915
  };
  const FACING_ROW = { down: 0, left: 1, up: 2, right: 3 };
  const FACINGS = ['down', 'left', 'up', 'right'];
  const WALK_BOUNDS = { minX: 66, maxX: 1534, minY: 496, maxY: 808 };
  const FRAME_COLUMNS = [0, 1, 2, 1];

  // Solid feet-level footprints (world units). They are deliberately a little
  // smaller than the painted props so squeezing between them still feels good.
  const RECT_COLLIDERS = [
    { x: 438, y: 498, w: 86, h: 26 },   // bicycle parked by the kerb
    { x: 594, y: 492, w: 22, h: 30 },   // bus-stop sign pole
    { x: 307, y: 482, w: 24, h: 26 },   // fire hydrant
    { x: 1320, y: 474, w: 48, h: 50 },  // green postbox
    { x: 1501, y: 466, w: 50, h: 68 },  // vending machine
    { x: 1376, y: 677, w: 140, h: 68 }, // parked taxi
    { x: 388, y: 793, w: 68, h: 25 },   // left bench
    { x: 1158, y: 793, w: 68, h: 25 }   // right bench
  ];
  const LAMP_GLOWS = [
    { x: 399, y: 288 }, { x: 1073, y: 288 }, { x: 1503, y: 288 }
  ];
  const MAIN_SCRIPT = [
    { speaker: '测试人物', text: '欢迎来到这里，孩子。我知道你现在十分茫然自己为何会来到这..但为此我也无法解释原因' },
    { speaker: '旁白', text: '你静静的看着他的脸，尽管他脸上什么都没有' },
    { speaker: '测试人物', text: '......' },
    { speaker: '测试人物', text: '四处走走吧孩子，梦还很长' }
  ];
  // 完成心愿后再与行商交谈，仍然重复这段梦中的开场。
  const AFTER_SCRIPT = MAIN_SCRIPT;
  const OBJECTIVE_OPEN = '走近站在网吧门口的那个人，按 Z 与「测试人物」交谈。';
  const OBJECTIVE_DONE = '心愿已了。随便逛逛吧，梦溪街的灯会为你亮到天亮。';

  const SHOP_GREETING = '随便看看吧孩子......看看有什么想要的';
  const SHOP_ITEMS = [
    {
      id: 'osmanthus-candy', category: 'item', name: '月桂糖块', en: 'OSMANTHUS CANDY',
      price: 20, glyph: '◆', description: '入口是淡淡的桂花甜味，适合带走路上吃。'
    },
    {
      id: 'firefly-soda', category: 'item', name: '萤火汽水', en: 'FIREFLY SODA',
      price: 35, glyph: '▣', description: '冰凉的橘子汽水，瓶身映着夜市微光。'
    },
    {
      id: 'night-charm', category: 'equipment', name: '夜行护符', en: 'NIGHT CHARM',
      price: 60, glyph: '✦', description: '一枚刻着弯月的旧护符，夜里会泛出微光。'
    },
    {
      id: 'stardust-clip', category: 'equipment', name: '星屑发夹', en: 'STARDUST CLIP',
      price: 80, glyph: '✧', description: '像把一小角星空别在发间，是夜市限定的小玩意。'
    }
  ];
  const SHOP_CATEGORY_LABELS = { item: '物品', equipment: '装备' };
  const SHOP_TALK = {
    chat: [
      { speaker: '旁白', text: '你询问商人他来这里多久了' },
      { speaker: '商人', text: '很久很久了....不过在这里，时间其实毫无意义' }
    ],
    joke: [
      { speaker: '旁白', text: '你尝试和他开玩笑' },
      { speaker: '商人', text: '......' },
      { speaker: '旁白', text: '你注意到他的眼睛出现了弧度' }
    ],
    jokeEmpty: [
      { speaker: '旁白', text: '你想不出来什么笑话了' }
    ],
    flirt: [
      { speaker: '旁白', text: '这不是什么好点子' },
      { speaker: '旁白', text: '但你还是照做了' },
      { speaker: '商人', text: '...' },
      { speaker: '商人', text: '......' },
      { speaker: '商人', text: '.....................................' },
      { speaker: '旁白', text: '你注意到他的眼睛看向了别的地方' }
    ],
    flirtAgain: [
      { speaker: '旁白', text: '别再这么整了' }
    ]
  };
  const PAC_FIRST_SCRIPT = [
    { speaker: 'PAC', text: '旅行者，想来买一些东西吗？' },
    { speaker: 'PAC', text: '什么？没有钱？' },
    { speaker: 'PAC', text: '我这里正好有一些' },
    { speaker: '旁白', text: '你获得了100G' },
    { speaker: 'PAC', text: '去吧，去我身后的店里看看有什么想要的' }
  ];
  const PAC_AFTER_SCRIPT = [
    { speaker: 'PAC', text: '去吧，去我身后的店里看看有什么想要的' }
  ];
  // Once the first gift has been spent, a purse below 100 G counts as short
  // on money. PAC tops it up again instead of repeating the old closing line.
  const PAC_REFILL_THRESHOLD = 100;
  const PAC_REFILL_SCRIPT = [
    { speaker: 'PAC', text: '什么？钱不够？好吧再给你一些' },
    { speaker: '旁白', text: '你又获得了100G' }
  ];
  const SHOP_CONFIRM_SCRIPT = [{
    speaker: '商人',
    text: '是否进入商店',
    choices: [
      { label: '进去看看', action: 'shop-enter' },
      { label: '再去逛逛', action: 'shop-decline' }
    ]
  }];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const pad2 = n => String(n).padStart(2, '0');
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const num = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ------------------------------------------------------------------------
     DOM
     ------------------------------------------------------------------------ */
  const app = $('#app');
  const bootScreen = $('#screen-boot');
  const homeScreen = $('#screen-home');
  const gameScreen = $('#screen-game');
  const homeMenu = $('.home-menu');
  const homeNewBtn = $('.menu-item[data-action="new"]');
  const homeExitBtn = $('.menu-item[data-action="exit"]');
  const btnContinue = $('#btn-continue');
  const continueNote = $('#continue-note');
  const landscapeToggles = $$('.landscape-toggle');
  const musicToggle = $('#music-toggle');
  const musicToggleLabel = $('#music-toggle-label');
  const gameSound = $('#game-sound');
  const gameSettings = $('#game-settings');
  const objectiveCard = $('#objective-card');
  const objectiveText = $('#objective-text');
  const gameViewport = $('#game-viewport');
  const gameCanvas = $('#game-canvas');
  const interactPrompt = $('#interact-prompt');
  const interactPromptText = $('span', interactPrompt);
  const gameToast = $('#game-toast');
  const dialogueLayer = $('#dialogue-layer');
  const dialoguePortraitHero = $('#dialogue-portrait-hero');
  const dialoguePortraitNpc = $('#dialogue-portrait-npc');
  const dialogueBox = $('#dialogue-box');
  const dialogueSpeaker = $('#dialogue-speaker');
  const dialogueText = $('#dialogue-text');
  const dialogueChoices = $('#dialogue-choices');
  const dialogueProgress = $('#dialogue-progress');
  const nextLabel = $('.next-label', dialogueLayer);
  const touchControls = $('#touch-controls');
  const joystick = $('#joystick');
  const joystickKnob = $('#joystick-knob');
  const cgModal = $('#cg-modal');
  const cgPanel = $('.cg-panel', cgModal);
  const cgNote = $('#cg-note');
  const cgWatch = $('#cg-watch');
  const cgSkip = $('#cg-skip');
  const bagModal = $('#bag-modal');
  const bagPanel = $('.bag-panel', bagModal);
  const bagClose = $('#bag-close');
  const bagNotice = $('#bag-notice');
  const firstBagItem = $('.bag-item', bagModal);
  const bagMoney = $('#bag-money');
  const bagInventory = $('#bag-inventory');
  const bagInventoryTitle = $('#bag-inventory-title');
  const bagInventoryCount = $('#bag-inventory-count');
  const bagInventoryList = $('#bag-inventory-list');
  const shopLayer = $('#shop-layer');
  const shopMoney = $('#shop-money');
  const shopMenuMain = $('#shop-menu-main');
  const shopMenuDialogue = $('#shop-menu-dialogue');
  const shopMenuGoods = $('#shop-menu-goods');
  const shopGoodsList = $('#shop-goods-list');
  const shopSpeaker = $('#shop-speaker');
  const shopDialogue = $('#shop-dialogue');
  const shopDialogueText = $('#shop-dialogue-text');
  const shopTalkNext = $('#shop-talk-next');
  const settingsModal = $('#settings-modal');
  const settingsPanel = $('.settings-panel', settingsModal);
  const settingsClose = $('#settings-close');
  const settingsDone = $('#settings-done');
  const settingsReset = $('#settings-reset');
  const deviceOptions = $('.device-options', settingsModal);
  const musicRange = $('#music-volume');
  const musicOut = $('#music-volume-out');
  const sfxRange = $('#sfx-volume');
  const sfxOut = $('#sfx-volume-out');
  const voiceToggle = $('#voice-toggle');
  const motionToggle = $('#motion-toggle');
  const exitScreen = $('#exit-screen');
  const exitMessage = $('#exit-message');
  const exitReturn = $('#exit-return');
  const toast = $('#toast');
  const ctx = gameCanvas.getContext('2d', { alpha: false });
  const panelList = [settingsPanel, cgPanel, bagPanel];

  /* ------------------------------------------------------------------------
     Persistent state
     ------------------------------------------------------------------------ */
  function readStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function writeStore() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ version: 1, settings, game }));
    } catch (err) {
      /* Storage can be unavailable in private modes; the game still runs. */
    }
  }

  function normalizeSettings(raw) {
    const s = { device: 'auto', music: 70, sfx: 62, voice: true, motion: true, muted: false };
    if (!raw || typeof raw !== 'object') return s;
    if (['auto', 'pc', 'mobile'].includes(raw.device)) s.device = raw.device;
    s.music = clamp(Math.round(num(raw.music, 70)), 0, 100);
    s.sfx = clamp(Math.round(num(raw.sfx, 62)), 0, 100);
    s.voice = raw.voice !== false;
    s.motion = raw.motion !== false;
    s.muted = raw.muted === true;
    return s;
  }

  function makeDefaultGame() {
    return {
      started: false, completed: false, progress: 0, talking: false,
      x: SPAWN.x, y: SPAWN.y, facing: SPAWN.facing,
      money: 0, inventory: { items: {}, equipment: {} },
      pacGiftClaimed: false, jokeCount: 0, flirted: false
    };
  }

  function normalizeGame(raw) {
    const g = makeDefaultGame();
    if (!raw || typeof raw !== 'object') return g;
    g.started = raw.started === true;
    g.completed = raw.completed === true;
    g.progress = clamp(Math.floor(num(raw.progress, 0)), 0, MAIN_SCRIPT.length);
    g.talking = raw.talking === true;
    g.x = clamp(num(raw.x, SPAWN.x), WALK_BOUNDS.minX, WALK_BOUNDS.maxX);
    g.y = clamp(num(raw.y, SPAWN.y), WALK_BOUNDS.minY, WALK_BOUNDS.maxY);
    g.facing = FACINGS.includes(raw.facing) ? raw.facing : SPAWN.facing;
    g.money = clamp(Math.floor(num(raw.money, 0)), 0, 99999999);
    ['items', 'equipment'].forEach(bucket => {
      const source = raw.inventory && raw.inventory[bucket];
      if (!source || typeof source !== 'object') return;
      Object.keys(source).forEach(id => {
        const category = bucket === 'items' ? 'item' : 'equipment';
        const item = SHOP_ITEMS.find(entry => entry.id === id && entry.category === category);
        const qty = Math.floor(num(source[id], 0));
        if (item && qty > 0) g.inventory[bucket][id] = Math.min(qty, 99);
      });
    });
    g.pacGiftClaimed = raw.pacGiftClaimed === true;
    g.jokeCount = clamp(Math.floor(num(raw.jokeCount, 0)), 0, 3);
    g.flirted = raw.flirted === true;
    if (!g.started) return makeDefaultGame();
    if (g.completed || g.progress >= MAIN_SCRIPT.length) {
      g.completed = true;
      g.progress = MAIN_SCRIPT.length;
      g.talking = false;
    }
    if (!canStand(g.x, g.y)) {
      g.x = SPAWN.x;
      g.y = SPAWN.y;
      g.facing = SPAWN.facing;
    }
    return g;
  }

  const loadedStore = readStore();
  let settings = normalizeSettings(loadedStore && loadedStore.settings);
  let game = normalizeGame(loadedStore && loadedStore.game);

  /* ------------------------------------------------------------------------
     Runtime state
     ------------------------------------------------------------------------ */
  let appScreen = 'boot';
  const modal = { current: null, previousFocus: null };
  let settingsReturnToBag = false;
  const player = { x: game.x, y: game.y, facing: game.facing, moving: false, walkTime: 0 };
  const cam = { x: 0, y: 0 };
  const view = { w: 960, h: 540, cssW: 960, cssH: 540, scaleX: 1, scaleY: 1, dpr: 1 };
  const input = { keys: new Set(), touch: { x: 0, y: 0, run: false } };
  const dialogue = {
    active: false, lines: [], index: 0, after: false,
    chars: [], fullText: '', shown: 0, full: false, clock: 0, portrait: null
  };
  const shopState = { panel: 'main', talk: null };
  const audio = { unlocked: false, activeTrack: null };
  let joystickPointer = null;
  let viewportOrientation = '';
  let lastAppHeight = 0;
  let cgLoading = false;
  let cgTimerNote = 0;
  let cgTimerEnter = 0;
  let resumeTimer = 0;
  let flashTimer = 0;
  let gameToastTimer = 0;
  let globalToastTimer = 0;
  let lastFarHint = -9999;
  let lastTypeSound = 0;
  let saveClock = 0;
  let lastFrame = performance.now();

  /* ------------------------------------------------------------------------
     Images
     ------------------------------------------------------------------------ */
  const mapImage = new Image();
  const heroImage = new Image();
  const npcImage = new Image();
  const pacImage = new Image();

  function loadImage(image, src) {
    return new Promise(resolve => {
      let settled = false;
      const done = ok => {
        if (settled) return;
        settled = true;
        if (!ok) console.warn('Image could not be loaded:', src);
        resolve(ok);
      };
      image.addEventListener('load', () => done(true), { once: true });
      image.addEventListener('error', () => done(false), { once: true });
      image.src = src;
      if (image.complete && image.naturalWidth > 0) done(true);
    });
  }

  function imageReady(image) {
    return !!(image && image.complete && image.naturalWidth > 0);
  }

  /* ------------------------------------------------------------------------
     Collision, movement & camera
     ------------------------------------------------------------------------ */
  function canStand(x, y) {
    if (x < WALK_BOUNDS.minX || x > WALK_BOUNDS.maxX ||
        y < WALK_BOUNDS.minY || y > WALK_BOUNDS.maxY) return false;
    const px = x;
    const py = y - PLAYER.offsetY;
    for (let i = 0; i < RECT_COLLIDERS.length; i++) {
      const r = RECT_COLLIDERS[i];
      const nx = clamp(px, r.x, r.x + r.w);
      const ny = clamp(py, r.y, r.y + r.h);
      const dx = px - nx;
      const dy = py - ny;
      if (dx * dx + dy * dy < PLAYER.radius * PLAYER.radius) return false;
    }
    const dxN = px - NPC.colX;
    const dyN = py - NPC.colY;
    const keep = NPC.colR + PLAYER.radius;
    if (dxN * dxN + dyN * dyN < keep * keep) return false;
    const dxP = px - PAC.colX;
    const dyP = py - PAC.colY;
    const keepPac = PAC.colR + PLAYER.radius;
    if (dxP * dxP + dyP * dyP < keepPac * keepPac) return false;
    return true;
  }

  function npcDistance() {
    return Math.hypot(player.x - NPC.colX, (player.y - PLAYER.offsetY) - NPC.colY);
  }

  function pacDistance() {
    return Math.hypot(player.x - PAC.colX, (player.y - PLAYER.offsetY) - PAC.colY);
  }

  function inShopZone(x = player.x, y = player.y) {
    return x >= SHOP_TRIGGER.x && x <= SHOP_TRIGGER.x + SHOP_TRIGGER.w &&
      y >= SHOP_TRIGGER.y && y <= SHOP_TRIGGER.y + SHOP_TRIGGER.h;
  }

  function cameraTarget() {
    return {
      x: clamp(player.x - view.w * 0.5, 0, Math.max(0, WORLD.w - view.w)),
      y: clamp(player.y - view.h * 0.58, 0, Math.max(0, WORLD.h - view.h))
    };
  }

  function updateCamera(dt, snap = false) {
    const target = cameraTarget();
    if (snap) {
      cam.x = target.x;
      cam.y = target.y;
      return;
    }
    const k = 1 - Math.exp(-7 * Math.max(0, dt));
    cam.x += (target.x - cam.x) * k;
    cam.y += (target.y - cam.y) * k;
    cam.x = clamp(cam.x, 0, Math.max(0, WORLD.w - view.w));
    cam.y = clamp(cam.y, 0, Math.max(0, WORLD.h - view.h));
  }

  function resizeGame() {
    if (appScreen !== 'game') return;
    const rect = gameViewport.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    const bw = Math.max(1, Math.round(rect.width * dpr));
    const bh = Math.max(1, Math.round(rect.height * dpr));
    if (gameCanvas.width !== bw) gameCanvas.width = bw;
    if (gameCanvas.height !== bh) gameCanvas.height = bh;

    let vh = VIEW_BASE_H;
    let vw = VIEW_BASE_H * (rect.width / rect.height);
    if (vw > WORLD.w) {
      vw = WORLD.w;
      vh = WORLD.w * (rect.height / rect.width);
    }
    if (vh > WORLD.h) {
      vh = WORLD.h;
      vw = WORLD.h * (rect.width / rect.height);
    }
    view.w = vw;
    view.h = vh;
    view.cssW = rect.width;
    view.cssH = rect.height;
    view.scaleX = rect.width / vw;
    view.scaleY = rect.height / vh;
    view.dpr = dpr;
    cam.x = clamp(cam.x, 0, Math.max(0, WORLD.w - vw));
    cam.y = clamp(cam.y, 0, Math.max(0, WORLD.h - vh));
  }

  function updatePlayer(dt) {
    if (appScreen !== 'game' || modal.current || dialogue.active) {
      player.moving = false;
      return;
    }
    let ix = 0;
    let iy = 0;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) ix -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) ix += 1;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) iy -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) iy += 1;
    if (Math.hypot(input.touch.x, input.touch.y) > 0.12) {
      ix += input.touch.x;
      iy += input.touch.y;
    }
    let length = Math.hypot(ix, iy);
    if (length < 0.05) {
      player.moving = false;
      return;
    }
    if (length > 1) {
      ix /= length;
      iy /= length;
      length = 1;
    }
    if (Math.abs(ix) > Math.abs(iy) + 0.05) {
      player.facing = ix < 0 ? 'left' : 'right';
    } else if (Math.abs(iy) > 0.05) {
      player.facing = iy < 0 ? 'up' : 'down';
    }

    const sprint = input.keys.has('KeyC') || input.keys.has('ShiftLeft') ||
      input.keys.has('ShiftRight') || input.touch.run;
    const speed = sprint ? PLAYER.runSpeed : PLAYER.walkSpeed;
    const dx = ix * speed * dt;
    const dy = iy * speed * dt;
    let moved = false;
    if (dx !== 0 && canStand(player.x + dx, player.y)) {
      player.x += dx;
      moved = true;
    }
    if (dy !== 0 && canStand(player.x, player.y + dy)) {
      player.y += dy;
      moved = true;
    }
    player.moving = moved;
    if (moved) player.walkTime += dt * (sprint ? 1.35 : 1);
    // The renderer and collision use the live player object; persist the same
    // coordinates so Continue resumes exactly where the player last stood.
    game.x = player.x;
    game.y = player.y;
    game.facing = player.facing;
  }

  /* ------------------------------------------------------------------------
     Device mode / objective / UI sync
     ------------------------------------------------------------------------ */
  function isMobileMode() {
    if (settings.device === 'mobile') return true;
    if (settings.device === 'pc') return false;
    try {
      return window.matchMedia('(pointer: coarse)').matches ||
        window.innerWidth <= 820 || window.innerHeight > window.innerWidth * 1.15;
    } catch (err) {
      return window.innerWidth <= 820;
    }
  }

  function updateDeviceMode() {
    const mobile = isMobileMode();
    gameScreen.classList.toggle('device-mobile', mobile);
    syncLandscapeToggle(mobile);
  }

  // Keep the fixed shell in sync with the visible viewport, not just the
  // layout viewport. This avoids the bottom controls slipping behind a mobile
  // browser's address bar and makes rotation safe-area changes take effect.
  function syncAppHeight() {
    const visibleHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const nextHeight = Math.round(visibleHeight > 0 ? visibleHeight : window.innerHeight);
    if (nextHeight > 0 && Math.abs(nextHeight - lastAppHeight) > 0.5) {
      lastAppHeight = nextHeight;
      document.documentElement.style.setProperty('--app-height', `${nextHeight}px`);
    }
    const nextOrientation = window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait';
    if (nextOrientation !== viewportOrientation) {
      const changed = viewportOrientation !== '';
      viewportOrientation = nextOrientation;
      document.documentElement.dataset.orientation = nextOrientation;
      if (changed) clearGameInput();
    }
    syncLandscapeToggle();
  }

  function syncLandscapeToggle(mobile = isMobileMode()) {
    const root = document.documentElement;
    const canFullscreen = Boolean(root.requestFullscreen || root.webkitRequestFullscreen);
    let coarsePointer = false;
    try { coarsePointer = window.matchMedia('(pointer: coarse)').matches; } catch (err) { /* ignore */ }
    const isFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const label = isFullscreen ? '退出全屏' : (window.innerWidth < window.innerHeight ? '横屏游玩' : '全屏游玩');
    landscapeToggles.forEach(toggle => {
      toggle.hidden = !(canFullscreen && (mobile || coarsePointer));
      const labelEl = $('.landscape-toggle-label', toggle);
      if (labelEl && labelEl.textContent !== label) labelEl.textContent = label;
      toggle.setAttribute('aria-label', isFullscreen
        ? '退出全屏'
        : (window.innerWidth < window.innerHeight
          ? '横屏游玩：尝试全屏并锁定横屏'
          : '全屏游玩：进入全屏，横屏更舒适'));
      toggle.title = label;
    });
  }

  async function toggleLandscapeMode() {
    const root = document.documentElement;
    const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
    if (fullscreenElement) {
      if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        try { screen.orientation.unlock(); } catch (err) { /* ignore */ }
      }
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try {
          const result = exit.call(document);
          if (result && typeof result.then === 'function') await result;
        } catch (err) { /* ignore */ }
      }
      syncLandscapeToggle();
      return;
    }
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request) {
      showToast('请旋转手机为横屏；也可以从浏览器菜单开启全屏', 3000);
      return;
    }
    try {
      const result = request.call(root, { navigationUI: 'hide' });
      if (result && typeof result.then === 'function') await result;
    } catch (err) {
      showToast('横屏需要全屏权限；请直接旋转手机，或从浏览器菜单开启全屏', 3200);
      return;
    }
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
      try { await screen.orientation.lock('landscape'); } catch (err) { /* manual rotation still works */ }
    }
    if (window.innerWidth < window.innerHeight) showToast('请把手机旋转为横屏', 2600);
    else showToast('已进入全屏，横屏游玩更舒适', 2200);
    syncLandscapeToggle();
  }

  function applyMotion() {
    document.documentElement.classList.toggle('reduce-motion', !settings.motion);
  }

  function syncHomeProgress() {
    const exists = game.started === true;
    btnContinue.disabled = !exists;
    btnContinue.setAttribute('aria-disabled', String(!exists));
    if (!exists) continueNote.textContent = '暂无梦迹';
    else if (game.completed) continueNote.textContent = '心愿已了';
    else if (game.progress > 0) continueNote.textContent = `梦迹 ${pad2(game.progress)} / ${pad2(MAIN_SCRIPT.length)}`;
    else continueNote.textContent = '梦迹尚新';
  }

  function updateObjective() {
    objectiveCard.classList.toggle('is-complete', game.completed);
    objectiveText.textContent = game.completed ? OBJECTIVE_DONE : OBJECTIVE_OPEN;
  }

  function syncSettingsUI() {
    const effective = settings.device === 'auto' ? (isMobileMode() ? 'mobile' : 'pc') : settings.device;
    $$('.device-option', settingsModal).forEach(btn => {
      const selected = btn.dataset.device === effective;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-checked', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    });
    musicRange.value = String(settings.music);
    musicOut.value = String(settings.music);
    musicOut.textContent = String(settings.music);
    sfxRange.value = String(settings.sfx);
    sfxOut.value = String(settings.sfx);
    sfxOut.textContent = String(settings.sfx);
    voiceToggle.checked = settings.voice;
    motionToggle.checked = settings.motion;
  }

  function setDevice(device) {
    settings.device = device;
    writeStore();
    syncSettingsUI();
    updateDeviceMode();
    sfx('ui');
  }

  function resetSettings() {
    settings = normalizeSettings(null);
    applyMotion();
    updateDeviceMode();
    syncSettingsUI();
    writeStore();
    syncAudio(true);
    showToast('已恢复默认设置。', 1800);
    sfx('ui');
  }

  /* ------------------------------------------------------------------------
     Audio: three local tracks + tiny synthesized UI sounds
     ------------------------------------------------------------------------ */
  function makeTrack(src, preload) {
    const track = new Audio();
    track.preload = preload;
    track.loop = true;
    track.volume = 0;
    track._blockedUntil = 0;
    track._playPending = false;
    track.src = src;
    return track;
  }

  const tracks = {
    home: makeTrack('assets/audio/home-theme.ogg', 'auto'),
    city: makeTrack('assets/audio/city.ogg', 'metadata'),
    shop: makeTrack('assets/audio/shop.ogg', 'metadata')
  };
  const TRACK_BASE_VOLUME = { home: 0.55, city: 0.42, shop: 0.42 };
  const trackTargets = { home: 0, city: 0, shop: 0 };
  let actx = null;

  function isAudioOn() {
    return audio.unlocked && !settings.muted;
  }

  function ensureAudioContext() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { actx = new AC(); } catch (err) { actx = null; }
    }
    if (actx && actx.state === 'suspended') {
      const p = actx.resume();
      if (p && p.catch) p.catch(() => {});
    }
    return actx;
  }

  function tryPlayTrack(track) {
    if (!track.paused || track._playPending) return;
    const now = performance.now();
    if (track._blockedUntil && now < track._blockedUntil) return;
    try {
      const p = track.play();
      if (p && typeof p.then === 'function') {
        track._playPending = true;
        p.then(() => {
          track._playPending = false;
          track._blockedUntil = 0;
        }).catch(() => {
          track._playPending = false;
          track._blockedUntil = performance.now() + 900;
        });
      }
    } catch (err) {
      track._blockedUntil = now + 900;
    }
  }

  function syncAudio(retry = false) {
    const on = isAudioOn();
    let desired = null;
    if (on && appScreen === 'home') desired = 'home';
    else if (on && appScreen === 'game') {
      // The shop track owns the visit; closing the shop returns to the street.
      desired = modal.current === 'shop' ? 'shop' : 'city';
    }
    const master = clamp(settings.music / 100, 0, 1);
    const previous = audio.activeTrack;
    audio.activeTrack = desired;
    Object.keys(tracks).forEach(name => {
      const track = tracks[name];
      if (desired === name) {
        trackTargets[name] = TRACK_BASE_VOLUME[name];
        if (retry) track._blockedUntil = 0;
        if (previous !== name) {
          // A fresh visit starts the home/shop loop from its beginning. The
          // street resumes where it paused when the player comes back out.
          if (name === 'home' || name === 'shop' || previous === 'home') {
            try { track.currentTime = 0; } catch (err) { /* ignore */ }
          }
          track.volume = clamp(TRACK_BASE_VOLUME[name] * master, 0, 1);
        }
        tryPlayTrack(track);
      } else {
        // Music is strictly exclusive: never overlap two tracks, even during
        // a transition. The desired loop is the only one left unpaused.
        trackTargets[name] = 0;
        track.volume = 0;
        track._blockedUntil = 0;
        if (track.paused === false) {
          try { track.pause(); } catch (err) { /* ignore */ }
        }
      }
    });
    updateAudioUI();
  }

  function updateAudioUI() {
    const on = isAudioOn();
    musicToggle.classList.toggle('is-playing', on);
    musicToggle.classList.toggle('is-muted', !on);
    musicToggle.setAttribute('aria-pressed', String(on));
    musicToggleLabel.textContent = on ? '原声播放中' : '点击开启原声';
    gameSound.classList.toggle('is-muted', !on);
    gameSound.setAttribute('aria-pressed', String(on));
    gameSound.setAttribute('aria-label', on ? '切换音乐（正在播放）' : '切换音乐（点击开启）');
  }

  function updateTracks(now) {
    const master = clamp(settings.music / 100, 0, 1);
    Object.keys(tracks).forEach(name => {
      const track = tracks[name];
      const target = trackTargets[name] * master;
      const diff = target - track.volume;
      if (target <= 0.0001) {
        track.volume = 0;
        if (!track.paused) {
          try { track.pause(); } catch (err) { /* ignore */ }
        }
        return;
      }
      if (Math.abs(diff) > 0.003) {
        track.volume = clamp(track.volume + diff * 0.12, 0, 1);
      } else {
        track.volume = target;
      }
      tryPlayTrack(track);
      if (track._blockedUntil && now >= track._blockedUntil) track._blockedUntil = 0;
    });
  }

  function handleFirstGesture(e) {
    // The two sound buttons handle their very first click themselves, so the
    // "点击开启原声" button means "start" rather than "start then mute".
    if (e.target && e.target.closest && e.target.closest('#music-toggle, #game-sound')) return;
    if (!audio.unlocked) {
      audio.unlocked = true;
      ensureAudioContext();
      syncAudio(true);
    } else if (isAudioOn()) {
      ensureAudioContext();
      syncAudio(true);
    }
  }

  function toggleAudio() {
    if (!audio.unlocked) {
      audio.unlocked = true;
      settings.muted = false;
      ensureAudioContext();
    } else {
      settings.muted = !settings.muted;
      if (!settings.muted) ensureAudioContext();
    }
    writeStore();
    syncAudio(true);
    sfx(settings.muted ? 'close' : 'ui');
  }

  function tone(freq, dur, vol, delay = 0, endFreq = null, type = 'sine') {
    if (!actx || !isAudioOn() || vol <= 0.0001) return;
    try {
      const t0 = actx.currentTime + Math.max(0, delay);
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.012, dur * 0.28));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(actx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    } catch (err) { /* audio is an enhancement, never a blocker */ }
  }

  function sfx(kind) {
    if (!isAudioOn()) return;
    if (!ensureAudioContext()) return;
    const v = clamp(settings.sfx / 100, 0, 1);
    if (v <= 0) return;
    switch (kind) {
      case 'ui':
        tone(780, 0.055, 0.048 * v, 0, 1040, 'triangle');
        break;
      case 'open':
        tone(520, 0.085, 0.045 * v, 0, 760, 'sine');
        tone(760, 0.11, 0.036 * v, 0.055, 1040, 'sine');
        break;
      case 'close':
        tone(680, 0.08, 0.036 * v, 0, 470, 'sine');
        break;
      case 'next':
        tone(620, 0.045, 0.03 * v, 0, 520, 'triangle');
        break;
      case 'type': {
        const now = performance.now();
        if (now - lastTypeSound < 60) return;
        lastTypeSound = now;
        const base = dialogue.lines[dialogue.index] && dialogue.lines[dialogue.index].speaker === '主角' ? 520 : 690;
        const step = (dialogue.shown % 3) * 32;
        tone(base + step, 0.03, 0.022 * v, 0, null, 'triangle');
        break;
      }
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, 0.28, 0.055 * v, i * 0.12, null, 'sine');
        });
        tone(261.63, 0.8, 0.025 * v, 0, null, 'triangle');
        break;
      default:
        break;
    }
  }

  /* ------------------------------------------------------------------------
     Screen / modal helpers
     ------------------------------------------------------------------------ */
  function activateScreen(active) {
    [bootScreen, homeScreen, gameScreen].forEach(screen => {
      const on = screen === active;
      screen.classList.toggle('is-active', on);
      screen.setAttribute('aria-hidden', String(!on));
    });
  }

  function showToast(message, ms = 2000) {
    clearTimeout(globalToastTimer);
    toast.textContent = message;
    toast.classList.add('is-visible');
    globalToastTimer = setTimeout(() => toast.classList.remove('is-visible'), ms);
  }

  function showGameToast(message, ms = 2400) {
    clearTimeout(gameToastTimer);
    gameToast.textContent = message;
    gameToast.classList.add('is-visible');
    gameToastTimer = setTimeout(() => gameToast.classList.remove('is-visible'), ms);
  }

  function isNativeControl(target) {
    return !!(target && target.closest && target.closest('button, input, select, textarea, a[href], [role="button"]'));
  }

  function getFocusable(container) {
    return $$('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', container)
      .filter(el => el.getClientRects().length > 0 && el.getAttribute('aria-hidden') !== 'true');
  }

  function trapTab(e, container) {
    const items = getFocusable(container);
    if (!items.length) {
      e.preventDefault();
      const panel = $('.modal-panel', container) || container;
      if (panel && panel.focus) {
        panel.tabIndex = -1;
        panel.focus({ preventScroll: true });
      }
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !container.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !container.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }

  function restoreFocus(fallback) {
    const previous = modal.previousFocus;
    modal.previousFocus = null;
    if (previous && typeof previous.focus === 'function' && !previous.disabled &&
        previous.getClientRects().length > 0) {
      previous.focus({ preventScroll: true });
      return;
    }
    if (fallback && typeof fallback.focus === 'function') fallback.focus({ preventScroll: true });
  }

  function openSettings(fromBag = false) {
    if (modal.current || appScreen === 'boot' || appScreen === 'exit' || dialogue.active) return;
    settingsReturnToBag = fromBag === true;
    modal.previousFocus = document.activeElement;
    modal.current = 'settings';
    clearGameInput();
    syncSettingsUI();
    const settingsPanel = $('.modal-panel', settingsModal);
    settingsModal.classList.remove('hidden');
    settingsModal.hidden = false;
    settingsModal.setAttribute('aria-hidden', 'false');
    if (settingsPanel) settingsPanel.scrollTop = 0;
    requestAnimationFrame(() => {
      if (settingsPanel) settingsPanel.scrollTop = 0;
      settingsClose.focus({ preventScroll: true });
    });
    sfx('open');
  }

  function closeSettings() {
    if (modal.current !== 'settings') return;
    const returnToBag = settingsReturnToBag;
    settingsReturnToBag = false;
    settingsModal.classList.add('hidden');
    settingsModal.hidden = true;
    settingsModal.setAttribute('aria-hidden', 'true');
    modal.current = null;
    writeStore();
    if (appScreen === 'game') {
      updateDeviceMode();
      resizeGame();
    }
    restoreFocus(appScreen === 'game' ? gameCanvas : homeNewBtn);
    sfx('close');
    if (returnToBag && appScreen === 'game' && !dialogue.active) openBag();
  }

  /* ------------------------------------------------------------------------
     Backpack overlay
     ------------------------------------------------------------------------ */
  function clearBagNotice() {
    bagNotice.hidden = true;
    bagNotice.textContent = '';
  }

  function showBagNotice(message) {
    bagNotice.textContent = message;
    bagNotice.hidden = false;
  }

  function syncEconomyUI() {
    if (bagMoney) bagMoney.textContent = String(game.money);
    if (shopMoney) shopMoney.textContent = String(game.money);
    if (shopGoodsList) syncShopGoodsUI();
  }

  function renderBagInventory(category) {
    const label = SHOP_CATEGORY_LABELS[category] || '物品';
    const bucket = category === 'equipment' ? 'equipment' : 'items';
    const entries = SHOP_ITEMS
      .filter(item => item.category === (bucket === 'items' ? 'item' : 'equipment'))
      .map(item => ({ item, qty: game.inventory[bucket][item.id] || 0 }))
      .filter(entry => entry.qty > 0);
    bagInventory.dataset.category = category;
    bagInventoryTitle.textContent = label;
    bagInventoryCount.textContent = entries.length ? `共 ${entries.reduce((sum, entry) => sum + entry.qty, 0)} 件` : '';
    bagInventoryList.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'bag-inventory-empty';
      empty.textContent = `还没有可展示的${label}。去夜市里逛逛，也许会有收获。`;
      bagInventoryList.appendChild(empty);
      return;
    }
    entries.forEach(({ item, qty }) => {
      const row = document.createElement('div');
      row.className = 'bag-entry';
      const mark = document.createElement('span');
      mark.className = 'bag-entry-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = item.glyph;
      const copy = document.createElement('div');
      copy.className = 'bag-entry-copy';
      const name = document.createElement('strong');
      name.textContent = item.name;
      name.className = 'bag-entry-name';
      const description = document.createElement('span');
      description.className = 'bag-entry-desc';
      description.textContent = item.description;
      copy.append(name, description);
      const quantity = document.createElement('span');
      quantity.className = 'bag-entry-qty';
      quantity.setAttribute('aria-label', `数量 ${qty}`);
      quantity.textContent = `×${qty}`;
      row.append(mark, copy, quantity);
      bagInventoryList.appendChild(row);
    });
  }

  function syncBagInventory(action) {
    const visible = action === 'items' || action === 'equipment';
    bagInventory.hidden = !visible;
    if (visible) renderBagInventory(action);
    else bagInventoryList.replaceChildren();
  }

  function hideBagUi() {
    bagModal.classList.add('hidden');
    bagModal.hidden = true;
    bagModal.setAttribute('aria-hidden', 'true');
    clearBagNotice();
  }

  function openBag() {
    if (modal.current || appScreen !== 'game' || dialogue.active) return;
    modal.previousFocus = document.activeElement;
    modal.current = 'bag';
    clearGameInput();
    clearBagNotice();
    bagModal.classList.remove('hidden');
    bagModal.hidden = false;
    bagModal.setAttribute('aria-hidden', 'false');
    bagPanel.scrollTop = 0;
    syncEconomyUI();
    const currentAction = $('.bag-item.is-current', bagModal)?.dataset.bagAction || 'items';
    syncBagInventory(currentAction);
    requestAnimationFrame(() => {
      if (modal.current !== 'bag') return;
      const current = $('.bag-item.is-current', bagModal) || firstBagItem;
      if (current) current.focus({ preventScroll: true });
    });
    sfx('open');
  }

  function closeBag() {
    if (modal.current !== 'bag') return;
    hideBagUi();
    modal.current = null;
    writeStore();
    restoreFocus(gameCanvas);
    sfx('close');
  }

  function leaveBagForSettings() {
    if (modal.current !== 'bag') return;
    hideBagUi();
    modal.current = null;
    openSettings(true);
  }

  function exitBagToHome() {
    if (modal.current !== 'bag') return;
    hideBagUi();
    modal.current = null;
    modal.previousFocus = null;
    clearTimeout(resumeTimer);
    resumeTimer = 0;
    writeStore();
    enterHome();
    sfx('close');
    requestAnimationFrame(() => {
      const target = game.started && !btnContinue.disabled ? btnContinue : homeNewBtn;
      target.focus({ preventScroll: true });
    });
  }

  function handleBagAction(action) {
    if (modal.current !== 'bag') return;
    if (action === 'items' || action === 'equipment') {
      clearBagNotice();
      syncBagInventory(action);
      if (bagInventory.scrollIntoView) {
        requestAnimationFrame(() => {
          bagInventory.scrollIntoView({ block: 'nearest', behavior: settings.motion ? 'smooth' : 'auto' });
        });
      }
      sfx('ui');
    } else if (action === 'skills') {
      bagInventory.hidden = true;
      bagInventoryList.replaceChildren();
      showBagNotice('当前功能正在开发中');
      sfx('ui');
    } else if (action === 'status') {
      bagInventory.hidden = true;
      bagInventoryList.replaceChildren();
      showBagNotice('来到一片全新的环境，这让你心情愉悦  当前情绪：稳定');
      sfx('ui');
    } else if (action === 'settings') {
      leaveBagForSettings();
    } else if (action === 'exit') {
      exitBagToHome();
    }
  }

  function openExit() {
    if (modal.current || appScreen !== 'home') return;
    writeStore();
    modal.previousFocus = document.activeElement;
    modal.current = 'exit';
    exitMessage.textContent = game.started
      ? '梦迹已收好。现在，可以安心回到现实了。'
      : '夜深了。谢谢你路过这场千禧年的梦。';
    exitScreen.classList.remove('hidden');
    exitScreen.hidden = false;
    exitScreen.setAttribute('aria-hidden', 'false');
    appScreen = 'exit';
    app.dataset.screen = 'exit';
    syncAudio(true);
    requestAnimationFrame(() => exitReturn.focus({ preventScroll: true }));
    sfx('close');
  }

  function returnFromExit() {
    if (modal.current !== 'exit') return;
    exitScreen.classList.add('hidden');
    exitScreen.hidden = true;
    exitScreen.setAttribute('aria-hidden', 'true');
    modal.current = null;
    appScreen = 'home';
    app.dataset.screen = 'home';
    syncHomeProgress();
    syncAudio(true);
    restoreFocus(homeNewBtn);
    sfx('ui');
  }

  /* ------------------------------------------------------------------------
     Home / new game / continue
     ------------------------------------------------------------------------ */
  function enterHome() {
    appScreen = 'home';
    modal.current = null;
    app.dataset.screen = 'home';
    activateScreen(homeScreen);
    homeScreen.classList.add('is-ready');
    homeScreen.classList.remove('is-entering');
    void homeScreen.offsetWidth;
    homeScreen.classList.add('is-entering');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => homeScreen.classList.remove('is-entering'), 1150);
    syncHomeProgress();
    applyMotion();
    updateDeviceMode();
    syncAudio(true);
  }

  function requestNewGame() {
    if (modal.current || appScreen !== 'home') return;
    modal.previousFocus = document.activeElement;
    modal.current = 'cg';
    cgLoading = false;
    clearTimeout(cgTimerNote);
    clearTimeout(cgTimerEnter);
    cgPanel.classList.remove('is-loading');
    cgPanel.removeAttribute('aria-busy');
    cgNote.hidden = true;
    cgWatch.removeAttribute('aria-disabled');
    cgSkip.removeAttribute('aria-disabled');
    cgModal.classList.remove('hidden');
    cgModal.hidden = false;
    cgModal.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => cgSkip.focus({ preventScroll: true }));
    sfx('open');
  }

  function hideCgModal() {
    clearTimeout(cgTimerNote);
    clearTimeout(cgTimerEnter);
    cgLoading = false;
    cgPanel.classList.remove('is-loading');
    cgPanel.removeAttribute('aria-busy');
    cgModal.classList.add('hidden');
    cgModal.hidden = true;
    cgModal.setAttribute('aria-hidden', 'true');
    cgWatch.removeAttribute('aria-disabled');
    cgSkip.removeAttribute('aria-disabled');
    if (modal.current === 'cg') modal.current = null;
  }

  function skipCgHandler() {
    if (cgLoading || modal.current !== 'cg') return;
    hideCgModal();
    modal.previousFocus = null;
    startNewGame();
  }

  function watchCgHandler() {
    if (cgLoading || modal.current !== 'cg') return;
    cgLoading = true;
    cgPanel.classList.add('is-loading');
    cgPanel.setAttribute('aria-busy', 'true');
    cgWatch.setAttribute('aria-disabled', 'true');
    cgSkip.setAttribute('aria-disabled', 'true');
    sfx('ui');
    cgTimerNote = setTimeout(() => {
      if (modal.current !== 'cg') return;
      cgNote.hidden = false;
      cgNote.removeAttribute('aria-hidden');
      cgNote.setAttribute('aria-hidden', 'false');
      sfx('open');
    }, 650);
    cgTimerEnter = setTimeout(() => {
      if (modal.current !== 'cg') return;
      hideCgModal();
      modal.previousFocus = null;
      startNewGame();
    }, 2500);
  }

  function startNewGame() {
    game = makeDefaultGame();
    game.started = true;
    writeStore();
    updateObjective();
    syncHomeProgress();
    enterGame(true, false);
  }

  function continueGame() {
    if (!game.started || modal.current || appScreen !== 'home') return;
    const shouldResume = !game.completed && (game.talking || game.progress > 0);
    enterGame(false, shouldResume);
  }

  function enterGame(fresh, resume) {
    if (resumeTimer) {
      clearTimeout(resumeTimer);
      resumeTimer = 0;
    }
    appScreen = 'game';
    modal.current = null;
    app.dataset.screen = 'game';
    dialogue.active = false;
    dialogueLayer.hidden = true;
    dialogueLayer.setAttribute('aria-hidden', 'true');
    gameScreen.classList.remove('dialogue-open');
    activateScreen(gameScreen);
    if (fresh) {
      player.x = SPAWN.x;
      player.y = SPAWN.y;
      player.facing = SPAWN.facing;
    } else {
      player.x = clamp(game.x, WALK_BOUNDS.minX, WALK_BOUNDS.maxX);
      player.y = clamp(game.y, WALK_BOUNDS.minY, WALK_BOUNDS.maxY);
      player.facing = FACINGS.includes(game.facing) ? game.facing : SPAWN.facing;
      if (!canStand(player.x, player.y)) {
        player.x = SPAWN.x;
        player.y = SPAWN.y;
        player.facing = SPAWN.facing;
      }
    }
    player.walkTime = 0;
    player.moving = false;
    clearGameInput();
    updateObjective();
    applyMotion();
    updateDeviceMode();
    resizeGame();
    updateCamera(0, true);
    syncAudio(true);
    updateAudioUI();
    if (fresh) {
      showGameToast(isMobileMode()
        ? '摇杆行走 · Z 交谈 · X 背包 · C 疾行'
        : 'WASD 行走 · Z 交谈 · X 背包 · C 疾行', 3400);
    } else if (resume) {
      resumeTimer = setTimeout(() => {
        resumeTimer = 0;
        if (appScreen === 'game' && !modal.current && !dialogue.active) {
          openDialogue(MAIN_SCRIPT, clamp(game.progress, 0, MAIN_SCRIPT.length - 1), false, { portrait: 'test' });
        }
      }, 280);
    }
    try { gameCanvas.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
  }

  /* ------------------------------------------------------------------------
     Dialogue & objective
     ------------------------------------------------------------------------ */
  function setDialoguePortrait(mode) {
    const isNpcTalk = mode === 'test' || mode === 'pac';
    dialogueLayer.classList.toggle('has-portraits', isNpcTalk);
    if (!isNpcTalk) {
      dialoguePortraitNpc.classList.remove('is-pac');
      return;
    }
    const portrait = $('img', dialoguePortraitNpc);
    const tag = $('.portrait-tag', dialoguePortraitNpc);
    const isPac = mode === 'pac';
    portrait.setAttribute('src', isPac ? 'assets/img/pac.png' : 'assets/img/test-character.png');
    portrait.alt = isPac ? 'PAC 立绘' : '测试人物立绘';
    if (tag) tag.textContent = isPac ? 'PAC' : '测试人物';
    dialoguePortraitNpc.classList.toggle('is-pac', isPac);
  }

  function openDialogue(lines, startIndex, after, options = {}) {
    if (dialogue.active || appScreen !== 'game' || modal.current) return;
    dialogue.active = true;
    dialogue.lines = lines;
    dialogue.after = after === true;
    dialogue.index = clamp(Math.floor(num(startIndex, 0)), 0, lines.length - 1);
    dialogue.portrait = options.portrait === 'pac' || options.portrait === 'test' ? options.portrait : null;
    if (!dialogue.after) {
      game.talking = true;
      writeStore();
    }
    clearGameInput();
    interactPrompt.hidden = true;
    dialogueLayer.hidden = false;
    dialogueLayer.setAttribute('aria-hidden', 'false');
    gameScreen.classList.add('dialogue-open');
    setDialoguePortrait(dialogue.portrait);
    showDialogueLine();
    dialogueBox.focus({ preventScroll: true });
    sfx('open');
  }

  function showDialogueLine() {
    const line = dialogue.lines[dialogue.index];
    dialogue.fullText = line.text;
    dialogue.chars = Array.from(line.text);
    dialogue.shown = 0;
    dialogue.clock = 0;
    dialogue.full = dialogue.chars.length === 0;
    dialogueText.textContent = '';
    dialogueSpeaker.textContent = line.speaker;
    dialogueChoices.replaceChildren();
    dialogueChoices.hidden = true;
    dialogueBox.classList.remove('has-choices');
    const heroSpeaks = line.speaker === '主角';
    const isNarrator = line.speaker === '旁白';
    dialoguePortraitHero.classList.toggle('is-speaking', heroSpeaks);
    dialoguePortraitNpc.classList.toggle('is-speaking', !heroSpeaks && !isNarrator);
    dialogueSpeaker.classList.toggle('is-narrator', isNarrator);
    dialogueLayer.classList.toggle('is-narration', isNarrator);
    dialogueLayer.classList.remove('is-complete-line');
    const total = pad2(dialogue.lines.length);
    dialogueProgress.textContent = dialogue.after
      ? `余音 ${pad2(dialogue.index + 1)} / ${total}`
      : `${pad2(dialogue.index + 1)} / ${total}`;
    nextLabel.textContent = '轻触继续';
    if (dialogue.full) finishTyping();
  }

  function clearDialogueChoices() {
    dialogueChoices.replaceChildren();
    dialogueChoices.hidden = true;
    dialogueBox.classList.remove('has-choices');
  }

  function renderDialogueChoices(line) {
    clearDialogueChoices();
    const choices = Array.isArray(line.choices) ? line.choices : [];
    if (!choices.length) return;
    choices.forEach((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dialogue-choice';
      button.dataset.choice = String(index);
      button.textContent = choice.label;
      button.addEventListener('click', event => {
        event.stopPropagation();
        chooseDialogue(index);
      });
      dialogueChoices.appendChild(button);
    });
    dialogueChoices.hidden = false;
    dialogueBox.classList.add('has-choices');
    requestAnimationFrame(() => {
      if (!dialogue.active) return;
      const current = dialogue.lines[dialogue.index];
      if (!dialogue.full || !current || current !== line) return;
      const first = $('.dialogue-choice', dialogueChoices);
      if (first) first.focus({ preventScroll: true });
    });
  }

  function chooseDialogue(index) {
    if (!dialogue.active || !dialogue.full) return;
    const line = dialogue.lines[dialogue.index];
    const choice = line && Array.isArray(line.choices) ? line.choices[index] : null;
    if (!choice) return;
    $$('button', dialogueChoices).forEach(button => { button.disabled = true; });
    $$('.dialogue-choice', dialogueChoices).forEach(button => { button.disabled = true; });
    if (choice.action === 'shop-enter') {
      closeDialogue();
      openShop();
    } else if (choice.action === 'shop-decline') {
      closeDialogue();
      openDialogue([{ speaker: '旁白', text: '再去转转吧，夜色尚早' }], 0, true);
    }
  }

  function finishTyping() {
    dialogue.shown = dialogue.chars.length;
    dialogueText.textContent = dialogue.fullText;
    dialogue.full = true;
    dialogue.clock = 0;
    dialogueLayer.classList.add('is-complete-line');
    const line = dialogue.lines[dialogue.index] || {};
    if (Array.isArray(line.choices) && line.choices.length) {
      renderDialogueChoices(line);
      nextLabel.textContent = '请选择';
    } else {
      clearDialogueChoices();
      nextLabel.textContent = dialogue.index >= dialogue.lines.length - 1
        ? (dialogue.after ? '收好余音' : '收下心愿')
        : '继续';
    }
  }

  function updateDialogue(dt) {
    if (!dialogue.active || dialogue.full) return;
    dialogue.clock += dt * 30;
    if (dialogue.clock < 1) return;
    const add = Math.floor(dialogue.clock);
    dialogue.clock -= add;
    const previous = dialogue.shown;
    dialogue.shown = Math.min(dialogue.chars.length, dialogue.shown + add);
    if (dialogue.shown !== previous) {
      dialogueText.textContent = dialogue.chars.slice(0, dialogue.shown).join('');
      sfx('type');
    }
    if (dialogue.shown >= dialogue.chars.length) finishTyping();
  }

  function advanceDialogue() {
    if (!dialogue.active) return;
    if (!dialogue.full) {
      finishTyping();
      sfx('ui');
      return;
    }
    const currentLine = dialogue.lines[dialogue.index];
    if (currentLine && Array.isArray(currentLine.choices) && currentLine.choices.length) return;
    sfx('next');
    if (dialogue.index < dialogue.lines.length - 1) {
      if (!dialogue.after) {
        game.progress = Math.max(game.progress, dialogue.index + 1);
        game.talking = true;
        writeStore();
        syncHomeProgress();
      }
      dialogue.index += 1;
      showDialogueLine();
      return;
    }
    const wasAfter = dialogue.after;
    closeDialogue();
    if (!wasAfter) completeStory();
  }

  function closeDialogue() {
    if (!dialogue.active) return;
    const wasMain = !dialogue.after;
    dialogue.active = false;
    dialogue.portrait = null;
    dialogueLayer.classList.remove('has-portraits');
    dialogueLayer.hidden = true;
    dialogueLayer.setAttribute('aria-hidden', 'true');
    gameScreen.classList.remove('dialogue-open');
    dialogueText.textContent = '';
    clearDialogueChoices();
    interactPrompt.hidden = true;
    if (wasMain) {
      game.talking = false;
      writeStore();
    }
    clearGameInput();
    if (appScreen === 'game') {
      try { gameCanvas.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
  }

  function completeStory() {
    game.completed = true;
    game.progress = MAIN_SCRIPT.length;
    game.talking = false;
    updateObjective();
    syncHomeProgress();
    writeStore();
    showGameToast('心愿已了。梦溪街的灯，会为你亮到天亮。', 3600);
    sfx('complete');
    syncAudio(true);
  }

  /* ------------------------------------------------------------------------
     Shop / merchant
     ------------------------------------------------------------------------ */
  function syncShopGoodsUI() {
    if (!shopGoodsList) return;
    $$('.shop-good', shopGoodsList).forEach(button => {
      const item = SHOP_ITEMS.find(entry => entry.id === button.dataset.shopBuy);
      if (!item) return;
      const bucket = item.category === 'item' ? 'items' : 'equipment';
      const qty = game.inventory[bucket][item.id] || 0;
      const owned = $('.shop-good-owned', button);
      if (owned) owned.textContent = qty ? `已有 ×${qty}` : '';
      button.setAttribute('aria-label', `${item.name}，${item.price} G，${item.description}${qty ? `，背包中已有 ${qty} 件` : ''}`);
    });
  }

  function renderShopGoods() {
    if (!shopGoodsList) return;
    shopGoodsList.replaceChildren();
    [['item', '物品', 'ITEMS'], ['equipment', '装备', 'EQUIPMENT']].forEach(([category, label, en]) => {
      const group = document.createElement('section');
      group.className = 'shop-goods-group';
      group.dataset.category = category;
      group.setAttribute('aria-label', label);
      const head = document.createElement('div');
      head.className = 'shop-goods-heading';
      const title = document.createElement('span');
      title.className = 'shop-goods-category';
      title.textContent = label;
      const count = document.createElement('small');
      count.textContent = en;
      head.append(title, count);
      const list = document.createElement('div');
      list.className = 'shop-goods-items';
      SHOP_ITEMS.filter(item => item.category === category).forEach(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'shop-good';
        button.dataset.shopBuy = item.id;
        const mark = document.createElement('span');
        mark.className = 'shop-good-mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = item.glyph;
        const copy = document.createElement('span');
        copy.className = 'shop-good-copy';
        const name = document.createElement('strong');
        name.className = 'shop-good-name';
        name.textContent = item.name;
        const desc = document.createElement('small');
        desc.className = 'shop-good-desc';
        desc.textContent = item.description;
        copy.append(name, desc);
        const price = document.createElement('span');
        price.className = 'shop-good-price';
        const amount = document.createElement('b');
        amount.textContent = String(item.price);
        const unit = document.createElement('i');
        unit.textContent = 'G';
        price.append(amount, unit);
        const owned = document.createElement('span');
        owned.className = 'shop-good-owned';
        button.append(mark, copy, price, owned);
        button.addEventListener('click', event => {
          event.stopPropagation();
          buyShopItem(item.id);
        });
        list.appendChild(button);
      });
      group.append(head, list);
      shopGoodsList.appendChild(group);
    });
    syncShopGoodsUI();
  }

  function setShopPanel(panel, moveFocus = true) {
    shopState.panel = panel;
    shopMenuMain.hidden = panel !== 'main';
    shopMenuDialogue.hidden = panel !== 'talk';
    shopMenuGoods.hidden = panel !== 'goods';
    shopLayer.classList.toggle('is-goods', panel === 'goods');
    if (!moveFocus) return;
    requestAnimationFrame(() => {
      if (modal.current !== 'shop' || shopState.panel !== panel) return;
      const root = panel === 'main' ? shopMenuMain : (panel === 'talk' ? shopMenuDialogue : shopMenuGoods);
      const target = $('button', root);
      if (target) target.focus({ preventScroll: true });
    });
  }

  function flashShopDialogue() {
    shopDialogue.classList.remove('is-advancing');
    void shopDialogue.offsetWidth;
    shopDialogue.classList.add('is-advancing');
  }

  function setShopLine(speaker, text, animate = true) {
    shopSpeaker.textContent = speaker;
    shopSpeaker.classList.toggle('is-narrator', speaker === '旁白');
    shopDialogueText.textContent = text;
    if (animate) flashShopDialogue();
  }

  function setShopGreeting(animate = false) {
    shopState.talk = null;
    setShopLine('商人', SHOP_GREETING, animate);
    shopTalkNext.hidden = true;
    shopTalkNext.setAttribute('aria-hidden', 'true');
  }

  function renderShopTalk() {
    const talk = shopState.talk;
    if (!talk) return;
    const line = talk.lines[talk.index];
    setShopLine(line.speaker, line.text);
    shopTalkNext.hidden = false;
    shopTalkNext.setAttribute('aria-hidden', 'false');
    $('span', shopTalkNext).textContent = talk.index < talk.lines.length - 1
      ? '继续'
      : (talk.onEnd ? '离开商店' : '知道了');
  }

  function startShopTalk(lines, options = {}) {
    shopState.talk = { lines, index: 0, onEnd: typeof options.onEnd === 'function' ? options.onEnd : null };
    renderShopTalk();
  }

  function advanceShopTalk() {
    const talk = shopState.talk;
    if (!talk) return;
    if (talk.index < talk.lines.length - 1) {
      talk.index += 1;
      renderShopTalk();
      sfx('next');
    } else {
      if (talk.onEnd) {
        talk.onEnd();
        sfx('ui');
      } else {
        setShopGreeting(true);
        sfx('ui');
      }
    }
  }

  function handleShopTopic(topic) {
    if (!SHOP_TALK[topic]) return;
    if (topic === 'joke') {
      if (game.jokeCount < 2) {
        game.jokeCount += 1;
        writeStore();
        startShopTalk(SHOP_TALK.joke);
      } else {
        game.jokeCount = 3;
        writeStore();
        startShopTalk(SHOP_TALK.jokeEmpty);
      }
    } else if (topic === 'flirt') {
      if (game.flirted) {
        startShopTalk(SHOP_TALK.flirtAgain);
      } else {
        game.flirted = true;
        writeStore();
        startShopTalk(SHOP_TALK.flirt);
      }
    } else {
      startShopTalk(SHOP_TALK.chat);
    }
    sfx('ui');
  }

  function buyShopItem(id) {
    const item = SHOP_ITEMS.find(entry => entry.id === id);
    if (!item) return;
    const bucket = item.category === 'item' ? 'items' : 'equipment';
    const qty = game.inventory[bucket][item.id] || 0;
    if (qty >= 99) {
      startShopTalk([{ speaker: '商人', text: '这件东西你已经带得够多了。' }]);
      sfx('ui');
      return;
    }
    if (game.money < item.price) {
      startShopTalk([{ speaker: '商人', text: '你的钱还不够呢，再去转转吧。' }]);
      sfx('close');
      return;
    }
    game.money -= item.price;
    game.inventory[bucket][item.id] = qty + 1;
    writeStore();
    syncEconomyUI();
    startShopTalk([{ speaker: '商人', text: `收好你的${item.name}，希望它能陪你走过这个夜晚。` }]);
    sfx('ui');
  }

  function openShop() {
    if (appScreen !== 'game' || dialogue.active || modal.current) return;
    modal.previousFocus = document.activeElement;
    modal.current = 'shop';
    clearGameInput();
    shopState.talk = null;
    setShopPanel('main', false);
    syncEconomyUI();
    setShopGreeting(false);
    try {
      tracks.shop.pause();
      tracks.shop.currentTime = 0;
    } catch (err) { /* the track is an enhancement */ }
    shopLayer.classList.remove('hidden');
    shopLayer.hidden = false;
    shopLayer.setAttribute('aria-hidden', 'false');
    gameScreen.classList.add('shop-open');
    syncAudio(true);
    requestAnimationFrame(() => {
      if (modal.current !== 'shop') return;
      const first = $('button', shopMenuMain);
      if (first) first.focus({ preventScroll: true });
    });
    sfx('open');
  }

  function closeShop() {
    if (modal.current !== 'shop') return;
    shopState.talk = null;
    shopLayer.classList.add('hidden');
    shopLayer.hidden = true;
    shopLayer.setAttribute('aria-hidden', 'true');
    gameScreen.classList.remove('shop-open');
    modal.current = null;
    writeStore();
    syncAudio(true);
    restoreFocus(gameCanvas);
    sfx('close');
  }

  function handleShopBack() {
    if (modal.current !== 'shop') return;
    if (shopState.panel === 'main') {
      closeShop();
    } else {
      shopState.talk = null;
      setShopGreeting(false);
      setShopPanel('main');
      sfx('close');
    }
  }

  function shopMainAction(action) {
    if (shopState.talk && shopState.talk.onEnd) return;
    if (action === 'buy') {
      setShopPanel('goods');
      syncEconomyUI();
      sfx('ui');
    } else if (action === 'talk') {
      setShopPanel('talk');
      sfx('ui');
    } else if (action === 'leave') {
      startShopTalk([{ speaker: '商人', text: '慢走......' }], { onEnd: closeShop });
      sfx('ui');
    }
  }

  function getInteractionTarget() {
    if (inShopZone()) {
      return {
        kind: 'shop', prompt: '进入商店',
        x: SHOP_ZONE.x + SHOP_ZONE.w / 2, y: SHOP_ZONE.y - 8
      };
    }
    const nearPac = pacDistance() <= PAC.interactR;
    const nearNpc = npcDistance() <= NPC.interactR;
    if (nearPac && (!nearNpc || pacDistance() <= npcDistance())) {
      return { kind: 'pac', prompt: '与 PAC 交谈', x: PAC.x, y: PAC.y - PAC.drawH + 2 };
    }
    if (nearNpc) {
      return { kind: 'npc', prompt: '与 测试人物 交谈', x: NPC.x, y: NPC.y - NPC.drawH };
    }
    return null;
  }

  function interactPac() {
    if (!game.pacGiftClaimed) {
      game.pacGiftClaimed = true;
      game.money = Math.min(99999999, game.money + 100);
      writeStore();
      syncEconomyUI();
      openDialogue(PAC_FIRST_SCRIPT, 0, true, { portrait: 'pac' });
    } else if (game.money < PAC_REFILL_THRESHOLD) {
      game.money = Math.min(99999999, game.money + 100);
      writeStore();
      syncEconomyUI();
      openDialogue(PAC_REFILL_SCRIPT, 0, true, { portrait: 'pac' });
    } else {
      openDialogue(PAC_AFTER_SCRIPT, 0, true, { portrait: 'pac' });
    }
  }

  function interact() {
    if (appScreen !== 'game' || dialogue.active || modal.current) return;
    const target = getInteractionTarget();
    if (target && target.kind === 'shop') {
      openDialogue(SHOP_CONFIRM_SCRIPT, 0, true);
    } else if (target && target.kind === 'pac') {
      interactPac();
    } else if (target && target.kind === 'npc') {
      if (game.completed) openDialogue(AFTER_SCRIPT, 0, true, { portrait: 'test' });
      else openDialogue(MAIN_SCRIPT, clamp(game.progress, 0, MAIN_SCRIPT.length - 1), false, { portrait: 'test' });
    } else {
      const now = performance.now();
      if (now - lastFarHint > 2200) {
        lastFarHint = now;
        showGameToast('走近人物或商店入口，再按 Z 调查。', 1900);
      }
    }
  }

  function updatePrompt() {
    const target = appScreen === 'game' && !dialogue.active && !modal.current
      ? getInteractionTarget()
      : null;
    if (target) {
      const sx = (target.x - cam.x) * view.scaleX;
      const sy = (target.y - cam.y) * view.scaleY;
      const visible = sx > -40 && sx < view.cssW + 40 && sy > -20 && sy < view.cssH + 20;
      if (visible) {
        interactPrompt.style.left = `${sx.toFixed(1)}px`;
        interactPrompt.style.top = `${sy.toFixed(1)}px`;
        interactPromptText.textContent = target.prompt;
        interactPrompt.hidden = false;
        return;
      }
    }
    interactPrompt.hidden = true;
  }

  /* ------------------------------------------------------------------------
     Canvas rendering
     ------------------------------------------------------------------------ */
  const FIREFLIES = Array.from({ length: 18 }, (_, i) => {
    const u = (i * 0.61803398875 + 0.11) % 1;
    const v = (i * 0.38196601125 + 0.17) % 1;
    return {
      x: 96 + u * 1408,
      y: 512 + v * 232,
      phase: i * 1.37,
      r: 1.1 + (i % 3) * 0.45
    };
  });

  function drawFallbackMap(ctx2) {
    ctx2.fillStyle = '#0c1430';
    ctx2.fillRect(0, 0, WORLD.w, WORLD.h);
    ctx2.fillStyle = '#243058';
    ctx2.fillRect(0, 0, WORLD.w, 448);
    ctx2.fillStyle = '#68708c';
    ctx2.fillRect(0, 464, WORLD.w, 96);
    ctx2.fillStyle = '#1b233e';
    ctx2.fillRect(0, 560, WORLD.w, 236);
    ctx2.fillStyle = '#d6c48e';
    for (let x = 40; x < WORLD.w; x += 180) ctx2.fillRect(x, 672, 80, 5);
    ctx2.fillStyle = '#ffd386';
    for (let x = 120; x < WORLD.w; x += 270) ctx2.fillRect(x, 356, 16, 24);
    ctx2.fillStyle = '#8ce6e8';
    ctx2.fillRect(760, 388, 190, 36);
  }

  function drawLamps(ctx2, now) {
    ctx2.save();
    ctx2.globalCompositeOperation = 'screen';
    for (let i = 0; i < LAMP_GLOWS.length; i++) {
      const lamp = LAMP_GLOWS[i];
      if (lamp.x + 120 < cam.x || lamp.x - 120 > cam.x + view.w ||
          lamp.y + 120 < cam.y || lamp.y - 120 > cam.y + view.h) continue;
      const pulse = settings.motion ? 0.88 + 0.12 * Math.sin(now * 0.0017 + i * 2.1) : 1;
      const gradient = ctx2.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 118);
      gradient.addColorStop(0, `rgba(255, 216, 140, ${0.19 * pulse})`);
      gradient.addColorStop(0.42, `rgba(255, 168, 96, ${0.07 * pulse})`);
      gradient.addColorStop(1, 'rgba(255, 150, 80, 0)');
      ctx2.fillStyle = gradient;
      ctx2.fillRect(lamp.x - 118, lamp.y - 118, 236, 236);
    }
    ctx2.restore();
  }

  function drawShadow(ctx2, x, y, rx, ry) {
    ctx2.save();
    ctx2.fillStyle = 'rgba(2, 5, 16, 0.40)';
    ctx2.beginPath();
    ctx2.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
  }

  function drawPlayer(ctx2) {
    // Idle always rests on the middle column of the facing row (column 1).
    const frame = player.moving
      ? FRAME_COLUMNS[Math.floor(player.walkTime * 8) % FRAME_COLUMNS.length]
      : 1;
    const row = FACING_ROW[player.facing] || 0;
    const dw = 68;
    const dh = 68;
    const dx = Math.round(player.x - dw / 2);
    const dy = Math.round(player.y - dh + 3);
    if (imageReady(heroImage)) {
      ctx2.drawImage(heroImage, frame * 32, row * 32, 32, 32, dx, dy, dw, dh);
    } else {
      ctx2.fillStyle = '#d8a47c';
      ctx2.fillRect(dx + 18, dy + 14, 32, 54);
      ctx2.fillStyle = '#22263e';
      ctx2.fillRect(dx + 15, dy + 6, 38, 24);
    }
  }

  function drawNpc(ctx2, now) {
    const bob = settings.motion ? Math.sin(now / 760) * 1.1 : 0;
    const dx = Math.round(NPC.x - NPC.drawW / 2);
    const dy = Math.round(NPC.y - NPC.drawH + 2 + bob);
    if (imageReady(npcImage)) {
      ctx2.drawImage(npcImage, dx, dy, NPC.drawW, NPC.drawH);
    } else {
      ctx2.fillStyle = '#e0b28d';
      ctx2.fillRect(dx + 9, dy + 14, 18, 44);
    }
  }

  function drawPac(ctx2, now) {
    const bob = settings.motion ? Math.sin(now / 820) * 1.1 : 0;
    const dx = Math.round(PAC.x - PAC.drawW / 2);
    const dy = Math.round(PAC.y - PAC.drawH + 2 + bob);
    if (imageReady(pacImage)) {
      ctx2.drawImage(pacImage, PAC.srcX, PAC.srcY, PAC.srcW, PAC.srcH, dx, dy, PAC.drawW, PAC.drawH);
    } else {
      ctx2.fillStyle = '#2f5874';
      ctx2.fillRect(dx + 6, dy + 9, PAC.drawW - 12, PAC.drawH - 12);
      ctx2.fillStyle = '#8ce6e8';
      ctx2.fillRect(dx + 12, dy + 18, 6, 5);
      ctx2.fillRect(dx + 23, dy + 18, 6, 5);
    }
  }

  function drawShopMarker(ctx2, now) {
    if (SHOP_ZONE.x + SHOP_ZONE.w + 24 < cam.x || SHOP_ZONE.x - 24 > cam.x + view.w ||
        SHOP_ZONE.y + SHOP_ZONE.h + 24 < cam.y || SHOP_ZONE.y - 64 > cam.y + view.h) return;

    // Keep the painted SHOP sign readable. The entrance pad is interaction
    // logic only and deliberately has no on-map artwork.
    const sign = { x: 436, y: 333, w: 160, h: 44 };
    ctx2.save();
    ctx2.fillStyle = 'rgba(12, 24, 38, 0.82)';
    ctx2.fillRect(sign.x, sign.y, sign.w, sign.h);
    ctx2.strokeStyle = 'rgba(246, 203, 128, 0.82)';
    ctx2.lineWidth = 2;
    ctx2.strokeRect(sign.x + 1, sign.y + 1, sign.w - 2, sign.h - 2);
    ctx2.fillStyle = '#ffebbe';
    ctx2.font = '700 31px "Courier New", Consolas, monospace';
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    ctx2.shadowColor = 'rgba(255, 184, 94, 0.65)';
    ctx2.shadowBlur = 9;
    ctx2.fillText('SHOP', sign.x + sign.w / 2, sign.y + sign.h / 2 + 2);
    ctx2.restore();
  }

  function drawFireflies(ctx2, now) {
    if (!settings.motion) return;
    ctx2.save();
    ctx2.globalCompositeOperation = 'screen';
    for (let i = 0; i < FIREFLIES.length; i++) {
      const fly = FIREFLIES[i];
      const x = fly.x + Math.sin(now * 0.00055 + fly.phase) * 15;
      if (x < cam.x - 24 || x > cam.x + view.w + 24) continue;
      const y = fly.y + Math.cos(now * 0.00068 + fly.phase * 1.6) * 9;
      if (y < cam.y - 20 || y > cam.y + view.h + 20) continue;
      const alpha = 0.22 + 0.32 * (0.5 + 0.5 * Math.sin(now * 0.0012 + fly.phase * 2));
      ctx2.fillStyle = `rgba(255, 228, 160, ${alpha})`;
      ctx2.beginPath();
      ctx2.arc(x, y, fly.r, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.restore();
  }

  function render(now) {
    const cw = gameCanvas.width;
    const ch = gameCanvas.height;
    if (!ctx || cw < 2 || ch < 2) return;
    const sx = view.w / cw;
    const sy = view.h / ch;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#060c20';
    ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(1 / sx, 0, 0, 1 / sy, 0, 0);
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // The painted street is a fixed world layer, so move it with the same
    // camera transform as the actors. Drawing it before this translate would
    // leave the background nailed to the screen while the characters walk.
    if (imageReady(mapImage)) ctx.drawImage(mapImage, 0, 0, WORLD.w, WORLD.h);
    else drawFallbackMap(ctx);
    drawLamps(ctx, now);
    drawShopMarker(ctx, now);
    drawShadow(ctx, player.x, player.y + 2, 17, 5);
    drawShadow(ctx, NPC.x, NPC.y + 2, 14, 4.5);
    drawShadow(ctx, PAC.x, PAC.y + 2, 16, 4.5);

    const actors = [
      { y: NPC.y, draw: () => drawNpc(ctx, now) },
      { y: PAC.y, draw: () => drawPac(ctx, now) },
      { y: player.y, draw: () => drawPlayer(ctx) }
    ];
    actors.sort((a, b) => a.y - b.y).forEach(actor => actor.draw());
    drawFireflies(ctx, now);
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Input
     ------------------------------------------------------------------------ */
  function clearGameInput() {
    input.keys.clear();
    input.touch.x = 0;
    input.touch.y = 0;
    input.touch.run = false;
    joystickPointer = null;
    if (joystickKnob) joystickKnob.style.transform = 'translate(-50%, -50%)';
    if (joystick) joystick.classList.remove('is-active');
    $$('.touch-btn', touchControls).forEach(btn => btn.classList.remove('is-pressed'));
    player.moving = false;
    player.walkTime = 0;
  }

  function updateJoystickPosition(event) {
    const rect = joystick.getBoundingClientRect();
    if (rect.width < 2) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const max = rect.width * 0.30;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = dx / len * max;
      dy = dy / len * max;
    }
    joystickKnob.style.transform = `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    let nx = dx / max;
    let ny = dy / max;
    if (Math.hypot(nx, ny) < 0.14) {
      nx = 0;
      ny = 0;
    }
    input.touch.x = nx;
    input.touch.y = ny;
  }

  function handleKeyDown(e) {
    if (modal.current === 'settings') {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeSettings();
      } else if (e.code === 'Tab') {
        trapTab(e, settingsModal);
      }
      return;
    }
    if (modal.current === 'cg') {
      if (e.code === 'Escape') e.preventDefault();
      else if (e.code === 'Tab') trapTab(e, cgModal);
      return;
    }
    if (modal.current === 'exit') {
      if (e.code === 'Escape') {
        e.preventDefault();
        returnFromExit();
      } else if (e.code === 'Tab') {
        trapTab(e, exitScreen);
      }
      return;
    }
    if (modal.current === 'bag') {
      if (e.code === 'Escape' || e.code === 'KeyX') {
        e.preventDefault();
        if (!e.repeat) closeBag();
      } else if (e.code === 'Tab') {
        trapTab(e, bagModal);
      }
      return;
    }
    if (modal.current === 'shop') {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (!e.repeat) handleShopBack();
      } else if (e.code === 'KeyX') {
        e.preventDefault();
        if (!e.repeat) handleShopBack();
      } else if (e.code === 'Tab') {
        trapTab(e, shopLayer);
      } else if (e.code === 'KeyZ') {
        e.preventDefault();
        if (e.repeat) return;
        if (shopState.talk) advanceShopTalk();
        else if (document.activeElement && document.activeElement.matches('button')) document.activeElement.click();
      }
      // Enter / Space on a focused shop button use the browser's native click.
      return;
    }
    if (dialogue.active) {
      const line = dialogue.lines[dialogue.index];
      const hasChoices = dialogue.full && line && Array.isArray(line.choices) && line.choices.length > 0;
      if (hasChoices) {
        if (e.code === 'Tab') {
          trapTab(e, dialogueBox);
          return;
        }
        if (e.code === 'ArrowDown' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowLeft') {
          e.preventDefault();
          const buttons = $$('.dialogue-choice', dialogueChoices);
          if (!buttons.length) return;
          const current = buttons.indexOf(document.activeElement);
          const direction = (e.code === 'ArrowDown' || e.code === 'ArrowRight') ? 1 : -1;
          const next = (current + direction + buttons.length) % buttons.length;
          buttons[next].focus({ preventScroll: true });
          return;
        }
        if (e.code === 'KeyZ' || e.code === 'Enter' || e.code === 'Space') {
          if (e.repeat) return;
          // Let Enter / Space activate a focused button natively; Z is a
          // keyboard-only shortcut that does the same thing.
          if ((e.code === 'Enter' || e.code === 'Space') && isNativeControl(e.target)) return;
          e.preventDefault();
          const focused = document.activeElement && document.activeElement.closest('.dialogue-choice');
          if (focused) focused.click();
          else {
            const first = $('.dialogue-choice', dialogueChoices);
            if (first) first.focus({ preventScroll: true });
          }
        }
        return;
      }
      if (e.code === 'KeyZ' || e.code === 'Enter' || e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        advanceDialogue();
      }
      return;
    }
    if (appScreen !== 'game') return;

    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(e.code)) {
      input.keys.add(e.code);
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      input.keys.add(e.code);
      return;
    }
    if (e.code === 'KeyX') {
      if (!e.repeat) {
        e.preventDefault();
        openBag();
      }
      return;
    }
    if (e.code === 'KeyZ') {
      if (!e.repeat) {
        e.preventDefault();
        interact();
      }
      return;
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      if (isNativeControl(e.target)) return;
      if (!e.repeat && npcDistance() <= NPC.interactR) {
        e.preventDefault();
        interact();
      }
    }
  }

  function handleKeyUp(e) {
    if (input.keys.has(e.code)) input.keys.delete(e.code);
    if (appScreen === 'game' && !modal.current &&
        (e.code.startsWith('Arrow') || ['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ'].includes(e.code)) &&
        e.cancelable) {
      e.preventDefault();
    }
  }

  /* ------------------------------------------------------------------------
     Event bindings
     ------------------------------------------------------------------------ */
  function bindEvents() {
    window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', () => {
      clearGameInput();
      if (appScreen === 'game') writeStore();
    });
    window.addEventListener('resize', () => {
      syncAppHeight();
      updateDeviceMode();
      if (appScreen === 'game') resizeGame();
    });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        syncAppHeight();
        updateDeviceMode();
        if (appScreen === 'game') resizeGame();
      }, 180);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        syncAppHeight();
        updateDeviceMode();
        if (appScreen === 'game') resizeGame();
      });
    }
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(name => {
      document.addEventListener(name, () => syncLandscapeToggle());
    });
    window.addEventListener('pagehide', writeStore);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearGameInput();
        writeStore();
      } else {
        lastFrame = performance.now();
      }
    });
    if (window.ResizeObserver) {
      try {
        new ResizeObserver(() => {
          if (appScreen === 'game') resizeGame();
        }).observe(gameViewport);
      } catch (err) { /* ignore */ }
    }

    musicToggle.addEventListener('click', toggleAudio);
    gameSound.addEventListener('click', toggleAudio);
    landscapeToggles.forEach(toggle => toggle.addEventListener('click', toggleLandscapeMode));

    homeMenu.addEventListener('click', event => {
      const button = event.target.closest('.menu-item');
      if (!button || button.disabled) return;
      const action = button.dataset.action;
      if (action === 'new') requestNewGame();
      else if (action === 'continue') continueGame();
      else if (action === 'settings') openSettings();
      else if (action === 'exit') openExit();
    });
    const setCurrentMenu = button => {
      if (!button || button.disabled || !button.classList.contains('menu-item')) return;
      $$('.menu-item', homeMenu).forEach(item => item.classList.remove('is-current'));
      button.classList.add('is-current');
    };
    homeMenu.addEventListener('pointerover', event => {
      setCurrentMenu(event.target.closest('.menu-item'));
    });
    homeMenu.addEventListener('focusin', event => {
      setCurrentMenu(event.target.closest('.menu-item'));
    });

    cgWatch.addEventListener('click', watchCgHandler);
    cgSkip.addEventListener('click', skipCgHandler);

    settingsClose.addEventListener('click', closeSettings);
    settingsDone.addEventListener('click', closeSettings);
    settingsReset.addEventListener('click', resetSettings);
    settingsModal.addEventListener('click', event => {
      if (event.target === settingsModal) closeSettings();
    });
    exitReturn.addEventListener('click', returnFromExit);

    $$('.device-option', settingsModal).forEach(btn => {
      btn.addEventListener('click', () => setDevice(btn.dataset.device));
    });
    deviceOptions.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.code)) return;
      event.preventDefault();
      const current = settings.device === 'auto' ? (isMobileMode() ? 'mobile' : 'pc') : settings.device;
      let next = current === 'pc' ? 'mobile' : 'pc';
      if (event.code === 'Home') next = 'pc';
      else if (event.code === 'End') next = 'mobile';
      setDevice(next);
      const target = $(`.device-option[data-device="${next}"]`, settingsModal);
      if (target) target.focus({ preventScroll: true });
    });

    musicRange.addEventListener('input', () => {
      settings.music = clamp(Math.round(num(musicRange.value, 70)), 0, 100);
      musicOut.value = String(settings.music);
      musicOut.textContent = String(settings.music);
      writeStore();
    });
    sfxRange.addEventListener('input', () => {
      settings.sfx = clamp(Math.round(num(sfxRange.value, 62)), 0, 100);
      sfxOut.value = String(settings.sfx);
      sfxOut.textContent = String(settings.sfx);
      writeStore();
    });
    sfxRange.addEventListener('change', () => sfx('ui'));
    voiceToggle.addEventListener('change', () => {
      settings.voice = voiceToggle.checked;
      writeStore();
      if (settings.voice) sfx('type');
    });
    motionToggle.addEventListener('change', () => {
      settings.motion = motionToggle.checked;
      applyMotion();
      writeStore();
      sfx('ui');
    });

    gameSettings.addEventListener('click', openBag);

    bagClose.addEventListener('click', closeBag);
    bagModal.addEventListener('click', event => {
      const item = event.target.closest('.bag-item');
      if (item && bagModal.contains(item)) {
        $$('.bag-item', bagModal).forEach(btn => btn.classList.toggle('is-current', btn === item));
        handleBagAction(item.dataset.bagAction);
        return;
      }
      if (event.target === bagModal) closeBag();
    });
    dialogueLayer.addEventListener('click', event => {
      if (!dialogue.active) return;
      if (event.target.closest('button')) return;
      advanceDialogue();
    });
    shopLayer.addEventListener('click', event => {
      if (modal.current !== 'shop') return;
      if (event.target.closest('#shop-talk-next')) {
        advanceShopTalk();
        return;
      }
      if (event.target.closest('#shop-dialogue')) {
        if (shopState.talk) advanceShopTalk();
        return;
      }
      if (event.target.closest('[data-shop-back]') && shopLayer.contains(event.target.closest('[data-shop-back]'))) {
        handleShopBack();
        return;
      }
      const main = event.target.closest('[data-shop-main]');
      if (main && shopLayer.contains(main)) {
        shopMainAction(main.dataset.shopMain);
        return;
      }
      const topic = event.target.closest('[data-shop-topic]');
      if (topic && shopLayer.contains(topic)) {
        handleShopTopic(topic.dataset.shopTopic);
        return;
      }
      const buy = event.target.closest('[data-shop-buy]');
      if (buy && shopLayer.contains(buy)) buyShopItem(buy.dataset.shopBuy);
    });

    joystick.addEventListener('pointerdown', event => {
      if (appScreen !== 'game' || modal.current || dialogue.active) return;
      if (event.cancelable) event.preventDefault();
      joystickPointer = event.pointerId;
      try { joystick.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
      joystick.classList.add('is-active');
      updateJoystickPosition(event);
    });
    joystick.addEventListener('pointermove', event => {
      if (joystickPointer !== event.pointerId) return;
      updateJoystickPosition(event);
    });
    const endJoystick = event => {
      if (event.pointerId !== joystickPointer) return;
      joystickPointer = null;
      input.touch.x = 0;
      input.touch.y = 0;
      joystickKnob.style.transform = 'translate(-50%, -50%)';
      joystick.classList.remove('is-active');
    };
    joystick.addEventListener('pointerup', endJoystick);
    joystick.addEventListener('pointercancel', endJoystick);
    joystick.addEventListener('lostpointercapture', endJoystick);
    joystick.addEventListener('contextmenu', event => event.preventDefault());

    $$('.touch-btn', touchControls).forEach(btn => {
      const code = btn.dataset.touchKey;
      btn.addEventListener('pointerdown', event => {
        if (appScreen !== 'game' || modal.current || dialogue.active) return;
        if (event.cancelable) event.preventDefault();
        btn.classList.add('is-pressed');
        try { btn.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
        // Z and X activate on click, after the finger lifts. Opening a modal
        // or dialogue on pointerdown lets the browser's trailing synthetic
        // click land on whatever has just appeared under the finger (for
        // example, flipping the voice switch behind the settings panel).
        // C is a hold-to-sprint control, so it still starts on pointerdown.
        if (code === 'KeyC') input.touch.run = true;
      });
      const release = () => {
        btn.classList.remove('is-pressed');
        if (code === 'KeyC') input.touch.run = false;
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('click', () => {
        if (appScreen !== 'game' || modal.current || dialogue.active) return;
        if (code === 'KeyZ') interact();
        else if (code === 'KeyX') openBag();
      });
      btn.addEventListener('contextmenu', event => event.preventDefault());
    });
  }

  /* ------------------------------------------------------------------------
     Main loop & init
     ------------------------------------------------------------------------ */
  function frame(now) {
    const dt = clamp((now - lastFrame) / 1000, 0, 0.05);
    lastFrame = now;
    updateTracks(now);
    if (appScreen === 'game') {
      if (dialogue.active) updateDialogue(dt);
      else if (!modal.current) updatePlayer(dt);
      if (!dialogue.active && !modal.current) {
        saveClock += dt;
        if (saveClock >= 1) {
          saveClock = 0;
          writeStore();
        }
      }
      updateCamera(dt);
      updatePrompt();
      render(now);
    }
    requestAnimationFrame(frame);
  }

  function init() {
    // Initial DOM state (CSS also knows .hidden; setting hidden here makes the
    // overlays inaccessible until they are opened deliberately).
    [settingsModal, cgModal, exitScreen, bagModal, shopLayer].forEach(el => {
      el.hidden = true;
      el.classList.add('hidden');
      el.setAttribute('aria-hidden', 'true');
    });
    dialogueLayer.hidden = true;
    dialogueLayer.setAttribute('aria-hidden', 'true');
    interactPrompt.hidden = true;
    cgNote.hidden = true;
    cgNote.setAttribute('aria-hidden', 'true');
    gameScreen.classList.remove('dialogue-open');
    dialogueBox.tabIndex = -1;
    gameCanvas.tabIndex = -1;
    panelList.forEach(panel => { if (panel) panel.tabIndex = -1; });

    app.dataset.screen = 'boot';
    activateScreen(bootScreen);
    syncAppHeight();
    applyMotion();
    updateDeviceMode();
    syncSettingsUI();
    syncHomeProgress();
    updateObjective();
    renderShopGoods();
    syncEconomyUI();
    bindEvents();

    const imagesReady = Promise.all([
      loadImage(mapImage, 'assets/img/map.png'),
      loadImage(heroImage, 'assets/img/hero-sheet.png'),
      loadImage(npcImage, 'assets/img/npc.png'),
      loadImage(pacImage, 'assets/img/pac.png')
    ]);
    // Never leave the player staring at the loading screen: if an image stalls,
    // enter the game and let the canvas fallback keep the night alive.
    Promise.race([imagesReady, wait(4800)])
      .then(() => wait(1250))
      .then(() => {
        if (appScreen === 'boot') enterHome();
      });

    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  init();
})();
