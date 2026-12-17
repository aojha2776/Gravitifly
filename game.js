const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const canvasWrap = document.getElementById("canvasWrap");

const levelText = document.getElementById("levelText");
const timerText = document.getElementById("timerText");
const hintText = document.getElementById("hintText");
const deathText = document.getElementById("deathText");

const startScreen = document.getElementById("startScreen");
const winScreen = document.getElementById("winScreen");
const finalStats = document.getElementById("finalStats");

const LEVEL_DURATION = 60; // Minimum 60 seconds (1 minute) per level

let currentLevel = 0;
let deaths = 0;
let started = false;
let state = {};
let lastFrameTime = performance.now();
const keys = { left: false, right: false, jump: false };

// Built-in Retro Sound Engine
let audioCtx = null;
function playTone(freq, type, duration, vol = 0.12) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {}
}

function sfxJump() { playTone(380, "square", 0.11, 0.08); }
function sfxTroll() { playTone(165, "sawtooth", 0.2, 0.13); setTimeout(() => playTone(115, "sawtooth", 0.22, 0.13), 85); }
function sfxDie() { playTone(95, "sawtooth", 0.35, 0.18); }
function sfxUnlock() { playTone(550, "triangle", 0.12, 0.14); setTimeout(() => playTone(880, "triangle", 0.24, 0.15), 110); }
function sfxWin() { playTone(600, "triangle", 0.14, 0.15); setTimeout(() => playTone(900, "triangle", 0.25, 0.15), 120); }

// 20 LEVELS — Each requires surviving 60s + timed & position twists
const levels = [
  {
    hint: "Level 1: 60s zinda raho! Door tabhi khulega.",
    spawn: { x: 80, y: 300 },
    door: { x: 700, y: 290, w: 36, h: 60 },
    fakeDoors: [],
    platforms: [
      { x: 0, y: 350, w: 260, h: 100 },
      { x: 260, y: 350, w: 120, h: 100, dropTrigger: "l1_drop" },
      { x: 380, y: 350, w: 420, h: 100 }
    ],
    spikes: [
      { x: 480, y: 350, w: 42, h: 24, hidden: true, popTrigger: "l1_spike" }
    ],
    triggers: [
      { x: 235, y: 200, w: 40, h: 160, action: "l1_drop", msg: "DHOKA! Zameen gayab!" },
      { x: 435, y: 200, w: 40, h: 160, action: "l1_spike", msg: "BACHKE! Kaante nikle!" }
    ],
    timedTwists: [
      { atSec: 45, msg: "45s BAQI: Screen ulta + controls reverse!", spinScreen: true, reverseCtrl: true },
      { atSec: 25, msg: "25s BAQI: Seedha aur spike barish!", spinScreen: true, reverseCtrl: true, spawnSpikeX: 390 },
      { atSec: 12, msg: "12s BAQI: Final rush! Bach ke raho!", spawnSpikeX: 560 }
    ]
  },
  {
    hint: "Level 2: 60s survive karo — nakli door mat kholna!",
    spawn: { x: 120, y: 300 },
    door: { x: 110, y: 170, w: 36, h: 60 },
    fakeDoors: [{ x: 690, y: 290, w: 36, h: 60 }],
    platforms: [
      { x: 0, y: 350, w: 800, h: 100 },
      { x: 520, y: 270, w: 110, h: 20 },
      { x: 310, y: 240, w: 120, h: 20 },
      { x: 80, y: 230, w: 120, h: 20 }
    ],
    spikes: [{ x: 410, y: 326, w: 40, h: 24 }],
    triggers: [],
    timedTwists: [
      { atSec: 42, msg: "42s BAQI: Naye spikes aaye!", spawnSpikeX: 250 },
      { atSec: 20, msg: "20s BAQI: Controls reverse!", reverseCtrl: true, spawnSpikeX: 540 }
    ]
  },
  {
    hint: "Level 3: Gravity ulti hogi — 60s tikna hai!",
    spawn: { x: 90, y: 300 },
    door: { x: 700, y: 40, w: 36, h: 60 },
    platforms: [
      { x: 0, y: 350, w: 800, h: 100 },
      { x: 0, y: 0, w: 800, h: 40 }
    ],
    spikes: [{ x: 350, y: 326, w: 50, h: 24 }],
    triggers: [
      { x: 250, y: 180, w: 50, h: 180, action: "gflip3", flipGravity: true, msg: "GRAVITY ULTI!" }
    ],
    timedTwists: [
      { atSec: 35, msg: "35s BAQI: Gravity phir seedhi!", flipGravity: false },
      { atSec: 18, msg: "18s BAQI: Gravity phir ulti!", flipGravity: true, spawnSpikeX: 460 }
    ]
  },
  {
    hint: "Level 4: 60s invisible floor par balance rakho!",
    spawn: { x: 80, y: 300 },
    door: { x: 710, y: 290, w: 36, h: 60 },
    platforms: [
      { x: 0, y: 350, w: 200, h: 100 },
      { x: 250, y: 330, w: 120, h: 20, invisible: true },
      { x: 430, y: 310, w: 120, h: 20, invisible: true },
      { x: 600, y: 350, w: 200, h: 100 }
    ],
    spikes: [],
    triggers: [],
    timedTwists: [
      { atSec: 40, msg: "40s BAQI: Screen 180° ghum gayi!", spinScreen: true },
      { atSec: 15, msg: "15s BAQI: Controls reverse!", reverseCtrl: true }
    ]
  },
  {
    hint: "Level 5: 60s chhat aur traps se bacho!",
    spawn: { x: 80, y: 300 },
    door: { x: 720, y: 290, w: 36, h: 60 },
    platforms: [
      { x: 0, y: 350, w: 800, h: 100 },
      { x: 180, y: 10, w: 440, h: 45, isHazard: true, fallTrigger: "crush5" }
    ],
    spikes: [],
    triggers: [
      { x: 160, y: 150, w: 50, h: 210, action: "crush5", msg: "Chhat gir rahi hai!" }
    ],
    timedTwists: [
      { atSec: 38, msg: "38s BAQI: Spikes pop!", spawnSpikeX: 320 },
      { atSec: 16, msg: "16s BAQI: Reverse controls!", reverseCtrl: true, spawnSpikeX: 520 }
    ]
  }
];

const twistThemes = [
  "Reverse Controls + Spike Wave",
  "Screen Flip Chaos",
  "Gravity Switch Madness",
  "Fake Door Mind Game",
  "60s Survival Final Gauntlet"
];

for (let i = 5; i < 20; i++) {
  const num = i + 1;
  const theme = twistThemes[i % twistThemes.length];
  levels.push({
    hint: `Level ${num}: 60s survive karo — ${theme}!`,
    spawn: { x: 90, y: 300 },
    door: { x: 700, y: 290, w: 36, h: 60 },
    fakeDoors: num % 2 === 0 ? [{ x: 120, y: 290, w: 36, h: 60 }] : [],
    platforms: [
      { x: 0, y: 350, w: 800, h: 100 },
      { x: 0, y: 0, w: 800, h: 40 },
      { x: 310, y: 245, w: 140, h: 20 }
    ],
    spikes: [{ x: 240, y: 326, w: 38, h: 24 }],
    triggers: [
      {
        x: 420,
        y: 160,
        w: 45,
        h: 200,
        action: `t_${num}`,
        reverseCtrl: num % 2 === 1,
        spinScreen: num % 3 === 0,
        msg: `TRAP TRIGGERED! ${theme}`
      }
    ],
    timedTwists: [
      {
        atSec: 45,
        msg: `45s BAQI: Twist 1!`,
        reverseCtrl: true,
        spawnSpikeX: 350
      },
      {
        atSec: 28,
        msg: `28s BAQI: Twist 2!`,
        spinScreen: true,
        flipGravity: num % 4 === 0,
        spawnSpikeX: 520
      },
      {
        atSec: 12,
        msg: `12s BAQI: Aakhri jhatke!`,
        flipGravity: false,
        reverseCtrl: true,
        spawnSpikeX: 610
      }
    ]
  });
}

function loadLevel(idx) {
  const tpl = JSON.parse(JSON.stringify(levels[idx]));
  canvasWrap.classList.remove("spin-180", "shake");
  timerText.classList.remove("unlocked");

  state = {
    player: { x: tpl.spawn.x, y: tpl.spawn.y, w: 28, h: 36, vx: 0, vy: 0, onGround: false },
    door: tpl.door,
    fakeDoors: tpl.fakeDoors || [],
    platforms: tpl.platforms,
    spikes: tpl.spikes || [],
    triggers: tpl.triggers || [],
    timedTwists: tpl.timedTwists || [],
    fired: {},
    timeLeft: LEVEL_DURATION,
    doorUnlocked: false,
    reverseControls: false,
    gravityDir: 1,
    dead: false,
    won: false
  };

  levelText.textContent = `Level ${idx + 1} / ${levels.length}`;
  timerText.textContent = `⏱ ${Math.ceil(state.timeLeft)}s`;
  hintText.textContent = tpl.hint;
}

function triggerShake() {
  canvasWrap.classList.remove("shake");
  void canvasWrap.offsetWidth;
  canvasWrap.classList.add("shake");
}

function killPlayer(customMsg) {
  if (state.dead) return;
  state.dead = true;
  deaths++;
  sfxDie();
  triggerShake();
  deathText.textContent = `Deaths: ${deaths}`;
  hintText.textContent = customMsg || "TROLLED! 60s phir se shuru...";
  setTimeout(() => loadLevel(currentLevel), 420);
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function applyTwistEffect(effect) {
  sfxTroll();
  triggerShake();
  if (effect.msg) hintText.textContent = effect.msg;

  state.platforms.forEach(pl => {
    if (effect.action && pl.dropTrigger === effect.action) pl.falling = true;
    if (effect.action && pl.fallTrigger === effect.action) pl.crushing = true;
  });

  state.spikes.forEach(sp => {
    if (effect.action && sp.popTrigger === effect.action && sp.hidden) {
      sp.hidden = false;
      sp.y -= 24;
    }
  });

  if (typeof effect.spawnSpikeX === "number") {
    state.spikes.push({
      x: effect.spawnSpikeX,
      y: state.gravityDir === 1 ? 326 : 40,
      w: 38,
      h: 24,
      upsideDown: state.gravityDir === -1
    });
  }

  if (effect.reverseCtrl) state.reverseControls = !state.reverseControls;
  if (typeof effect.flipGravity === "boolean") state.gravityDir = effect.flipGravity ? -1 : 1;
  if (effect.spinScreen) canvasWrap.classList.toggle("spin-180");
}

function updateTimer(dt) {
  if (state.doorUnlocked || state.dead || state.won) return;

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  const ceilSec = Math.ceil(state.timeLeft);
  timerText.textContent = `⏱ ${ceilSec}s`;

  for (let i = 0; i < state.timedTwists.length; i++) {
    const key = `tw_${i}`;
    const tw = state.timedTwists[i];
    if (!state.fired[key] && ceilSec <= tw.atSec) {
      state.fired[key] = true;
      applyTwistEffect(tw);
    }
  }

  if (state.timeLeft <= 0 && !state.doorUnlocked) {
    state.doorUnlocked = true;
    timerText.textContent = "DOOR OPEN!";
    timerText.classList.add("unlocked");
    hintText.textContent = "60s COMPLETE! Ab door mein jao!";
    sfxUnlock();
  }
}

function update(dt) {
  if (!started || state.dead || state.won) return;

  updateTimer(dt);

  const p = state.player;
  const moveLeft = state.reverseControls ? keys.right : keys.left;
  const moveRight = state.reverseControls ? keys.left : keys.right;

  p.vx = 0;
  if (moveLeft) p.vx = -4.4;
  if (moveRight) p.vx = 4.4;

  if (keys.jump && p.onGround) {
    p.vy = -10.8 * state.gravityDir;
    p.onGround = false;
    sfxJump();
  }

  p.vy += 0.56 * state.gravityDir;
  p.x += p.vx;

  if (p.x < 0) p.x = 0;
  if (p.x + p.w > canvas.width) p.x = canvas.width - p.w;

  for (const plat of state.platforms) {
    if (plat.gone) continue;
    if (rectsOverlap(p, plat)) {
      if (plat.isHazard) return killPlayer("Hazard touch hua!");
      if (p.vx > 0) p.x = plat.x - p.w;
      if (p.vx < 0) p.x = plat.x + plat.w;
    }
  }

  p.y += p.vy;
  p.onGround = false;

  for (const plat of state.platforms) {
    if (plat.gone) continue;
    if (rectsOverlap(p, plat)) {
      if (plat.isHazard) return killPlayer("Crush ho gaye!");
      if (state.gravityDir === 1) {
        if (p.vy > 0) { p.y = plat.y - p.h; p.vy = 0; p.onGround = true; }
        else if (p.vy < 0) { p.y = plat.y + plat.h; p.vy = 0; }
      } else {
        if (p.vy < 0) { p.y = plat.y + plat.h; p.vy = 0; p.onGround = true; }
        else if (p.vy > 0) { p.y = plat.y - p.h; p.vy = 0; }
      }
    }
  }

  if (p.y > canvas.height || p.y + p.h < 0) return killPlayer("Gaye neeche!");

  for (const trig of state.triggers) {
    if (!state.fired[trig.action] && rectsOverlap(p, trig)) {
      state.fired[trig.action] = true;
      applyTwistEffect(trig);
    }
  }

  for (const plat of state.platforms) {
    if (plat.falling) {
      plat.y += 13;
      if (plat.y > canvas.height) plat.gone = true;
    }
    if (plat.crushing) {
      plat.y += 7;
      if (plat.y + plat.h >= 350) {
        plat.y = 350 - plat.h;
        plat.crushing = false;
      }
    }
  }

  for (const sp of state.spikes) {
    if (!sp.hidden && rectsOverlap(p, sp)) return killPlayer("Kaanton par gir gaye!");
  }

  for (const fd of state.fakeDoors) {
    if (rectsOverlap(p, fd)) return killPlayer("NAKLI DOOR THA!");
  }

  if (rectsOverlap(p, state.door)) {
    if (!state.doorUnlocked) {
      hintText.textContent = `Abhi ${Math.ceil(state.timeLeft)}s baaki hain! Door lock hai!`;
      return;
    }
    state.won = true;
    sfxWin();
    if (currentLevel + 1 >= levels.length) {
      finalStats.textContent = `Total Deaths: ${deaths}`;
      winScreen.classList.remove("hidden");
    } else {
      hintText.textContent = "1 MIN SURVIVED! Agla level...";
      setTimeout(() => {
        currentLevel++;
        loadLevel(currentLevel);
      }, 500);
    }
  }
}

function drawDoor(d, unlocked) {
  ctx.fillStyle = unlocked ? "#1b4332" : "#2b1d14";
  ctx.fillRect(d.x, d.y, d.w, d.h);
  ctx.strokeStyle = unlocked ? "#52b788" : "#6b5344";
  ctx.lineWidth = 2;
  ctx.strokeRect(d.x, d.y, d.w, d.h);

  ctx.fillStyle = unlocked ? "#95d5b2" : "#ff595e";
  ctx.beginPath();
  ctx.arc(d.x + d.w - 8, d.y + 30, 4, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!state.player) return;

  drawDoor(state.door, state.doorUnlocked);
  for (const fd of state.fakeDoors) drawDoor(fd, false);

  for (const plat of state.platforms) {
    if (plat.gone || plat.invisible) continue;
    ctx.fillStyle = plat.isHazard ? "#801818" : "#4a321f";
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
  }

  ctx.fillStyle = "#1a110b";
  for (const sp of state.spikes) {
    if (sp.hidden) continue;
    const count = Math.max(1, Math.floor(sp.w / 14));
    const step = sp.w / count;
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      if (sp.upsideDown) {
        ctx.moveTo(sp.x + i * step, sp.y);
        ctx.lineTo(sp.x + i * step + step / 2, sp.y + sp.h);
        ctx.lineTo(sp.x + (i + 1) * step, sp.y);
      } else {
        ctx.moveTo(sp.x + i * step, sp.y + sp.h);
        ctx.lineTo(sp.x + i * step + step / 2, sp.y);
        ctx.lineTo(sp.x + (i + 1) * step, sp.y + sp.h);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  const p = state.player;
  ctx.fillStyle = state.dead ? "#d62828" : "#1d1a18";
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = "#fff";
  const eyeY = state.gravityDir === 1 ? p.y + 9 : p.y + p.h - 14;
  ctx.fillRect(p.x + 6, eyeY, 5, 5);
  ctx.fillRect(p.x + 17, eyeY, 5, 5);
}

function loop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function bindBtn(id, keyName) {
  const el = document.getElementById(id);
  el.addEventListener("touchstart", e => { e.preventDefault(); keys[keyName] = true; });
  el.addEventListener("touchend", e => { e.preventDefault(); keys[keyName] = false; });
  el.addEventListener("mousedown", () => keys[keyName] = true);
  el.addEventListener("mouseup", () => keys[keyName] = false);
  el.addEventListener("mouseleave", () => keys[keyName] = false);
}

bindBtn("btnLeft", "left");
bindBtn("btnRight", "right");
bindBtn("btnJump", "jump");
document.getElementById("btnRestart").addEventListener("click", () => loadLevel(currentLevel));

document.getElementById("startBtn").addEventListener("click", () => {
  started = true;
  lastFrameTime = performance.now();
  startScreen.classList.add("hidden");
  loadLevel(0);
});

document.getElementById("replayBtn").addEventListener("click", () => {
  deaths = 0;
  currentLevel = 0;
  deathText.textContent = "Deaths: 0";
  winScreen.classList.add("hidden");
  lastFrameTime = performance.now();
  loadLevel(0);
});

window.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = true;
  if (e.key === "ArrowUp" || e.key === "w" || e.key === " ") keys.jump = true;
  if (e.key === "r") loadLevel(currentLevel);
});
window.addEventListener("keyup", e => {
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = false;
  if (e.key === "ArrowUp" || e.key === "w" || e.key === " ") keys.jump = false;
});

loadLevel(0);
requestAnimationFrame(loop);