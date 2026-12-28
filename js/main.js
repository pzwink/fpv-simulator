import { remotePanel } from './remote-panel.js';
import { FlightAssist } from './sim-return.js';
import { Capture } from './capture.js';
import { Observer, views } from './observer.js';
import { buildDroneMesh } from './airframe.js';
import { defaults } from './handling.js';
import { Controls, moveGimbal } from './controls.js';
import { buildLab } from './lab.js';
import { Video, createGuide } from './display.js';
import * as THREE from '../vendor/three.module.js';
import { DjiRemote } from './rc.js';
import { Input } from './input.js';
import { EASY, startTrick, trickBlocked, turn } from './tricks.js';
import { Motion3, MotionCalibration, pointing } from './motion3.js';
import { Drone, MODES } from './physics.js';
import { CRAFTS, chooseCraft, craft } from './craft.js';
import { buildFpvMesh } from './airframe-fpv.js';
import { World } from './world.js';
import { CircuitWorld } from './circuit.js';
import { BOUNDS, F1, NTU, OHIO, PLACE, PLACES, START_YAW, WIDE, away, rim } from './place.js';
import { CampusWorld } from './campus.js';
import { NeighborhoodWorld } from './neighborhood.js';
import { Trail } from './trail.js';
import { History } from './history.js';
import { Minimap } from './minimap.js';
import { MISSION_TYPES } from './missions.js';
import { bakeField, surfaceAll } from './surfaces.js';
import { loadKit, setReflections } from './kit.js';
import { reflections } from './landscape.js';
import { mergeStill } from './merge.js';
import { Quality } from './quality.js';
import { Duo } from './duo.js';

const DEG = Math.PI / 180;
const MAX_R = BOUNDS.r;
const WARN_R = MAX_R - 20; // metres from the middle of the place (courses reach ~205 m)
const COUNTDOWN = 1; // seconds of centred sticks before flight resumes
const MAX_ALT = 120;
const STEP = 1 / 240;

// ---------- settings ----------
const DEFAULTS = {
  stickMode: 2,
  invert: { throttle: false, yaw: false, pitch: false, roll: false },
  deadzone: 0.03,
  motionSens: 0.5,
  rcCenter: { lx: 0, ly: 0, rx: 0, ry: 0 },
  mode: 'S',
  task: 'free',
  view: 'fpv',
  groundFov: 40,
  groundTrack: true,
  noseHints: true,
  fov: 100,
  uptilt: 20,
  rate: 500,
  expo: 0.45,
  twr: 3.5,
  centerHover: true,
  sportMul: 1,
  sound: true,
  showTrail: true,
  showHud: true,
  showMap: true,
  showSticks: true,
  brakeHint: true,
  quality: 'auto',
  place: 'field',
  craft: 'neo2',
  ownOf: {}, // camera and manual-flight settings of the aircraft not in use
  levelView: false,
  raceSpeed: 'match',
};
const settings = Object.assign(
  structuredClone(DEFAULTS),
  JSON.parse(localStorage.getItem('neoSimSettings') || '{}'),
);
const legacy = localStorage.getItem('neoSimSettings') && !settings.handling;
settings.handling = { ...defaults, ...(legacy ? { axis: 'vertical' } : {}), ...settings.handling };
// 2026-12: gimbal roll compensation default went from 35° to 40° to 60° (the boosted S mode tilts 55°)
if ([35, 40].includes(settings.handling.compensation)) settings.handling.compensation = defaults.compensation;
// 2026-12: FPV now plays the onboard engine sound; reset an old “phone, far away” choice once
if (!settings.soundViewMigrated) {
  if (settings.handling.soundView === 'phone') settings.handling.soundView = 'auto';
  settings.soundViewMigrated = true;
}
settings.place = PLACE;
if (!CRAFTS[settings.craft]) settings.craft = 'neo2';
chooseCraft(settings.craft);
settings.invert = Object.assign({}, DEFAULTS.invert, settings.invert);
settings.rcCenter = Object.assign({}, DEFAULTS.rcCenter, settings.rcCenter);
if (settings.task === 'hover') settings.task = 'spot';
if (!MODES[settings.mode]) settings.mode = 'N';
const save = () => localStorage.setItem('neoSimSettings', JSON.stringify(settings));

// ---------- three.js ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); // pipeline.js anti-aliases
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.id = 'view';
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fpvCam = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.05, WIDE ? 2400 : 1500);
const chaseCam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, WIDE ? 2400 : 1500);
const observer = new Observer();
const video = new Video(renderer, settings, fpvCam, chaseCam);
addEventListener('resize', () => video.resize());
const controls = new Controls();
const assist = new FlightAssist();
const capture = new Capture(renderer.domElement, flash);

// models and photographed materials first: the world is built from them
{
  const note = document.getElementById('loading');
  try {
    await loadKit((done) => (note.textContent = `Loading scene ${Math.round(done * 100)}%`));
  } catch (e) {
    note.textContent = 'The scene failed to load. Check your connection and refresh.';
    throw e;
  }
  note.textContent = 'Building scene…';
  await new Promise((r) => setTimeout(r, 30));
}
setReflections(reflections(renderer));
const world = F1 ? new CircuitWorld(scene) : NTU ? new CampusWorld(scene) : OHIO ? new NeighborhoodWorld(scene) : new World(scene);
const drone = new Drone();
drone.handling = settings.handling;
const guide = createGuide(scene, world);
const rc = new DjiRemote();
const motion = new Motion3();
const input = new Input(rc, settings, motion, () => ({ ...MODES[drone.mode], vmax: drone.vmax, sens: settings.motionSens, landed: drone.onGround || drone.crashed }));
const remoteLive = () => rc.live || motion.live;
const trail = new Trail(scene);
const history = new History(20, 0.1);

// boundary markers: red/white posts on the MAX_R circle around the launch pad
{
  const n = WIDE ? 240 : 120;
  const posts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.15, 0.15, 3, 6),
    new THREE.MeshLambertMaterial({ color: '#ffffff' }),
    n,
  );
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const [x, z] = rim(a);
    m.makeTranslation(x, world.ground(x, z) + 1.5, z);
    posts.setMatrixAt(i, m);
    posts.setColorAt(i, c.set(i % 2 ? '#ffffff' : '#e53935'));
  }
  scene.add(posts);
}

// Drone model (seen in chase view and as a shadow)
let droneMesh;
function wearCraft() {
  if (droneMesh) scene.remove(droneMesh);
  droneMesh = craft.id === 'fpv' ? buildFpvMesh() : buildDroneMesh();
  droneMesh.userData.moving = true;
  scene.add(droneMesh);
}
wearCraft();

// the DJI FPV has no C mode: that switch position gives its slowest one
const flown = (m) => (m === 'C' && craft.id === 'fpv' ? 'N' : m);

// ---------- game state ----------
const game = {
  simTime: 0,
  flightTime: 0,
  gimbal: 0, // camera pitch (rad) in C/N/S modes; Neo 2 range -90°..+70°
  cscTimer: 0,
  message: '',
  messageUntil: 0,
  pause: new Set(), // reasons: panel, hidden, rc, user
  countdown: 0,
  crash: null,
  gesture: { up: 0, down: 0 },
  result: null,
  resultUntil: 0,
};

function flash(text, ms = 1800) {
  game.message = text;
  game.messageUntil = performance.now() + ms;
}

function applyAcro() {
  drone.acro.rate = settings.rate;
  drone.acro.expo = settings.expo;
  drone.acro.twr = settings.twr;
  Object.assign(drone.acro, craft.acro);
  drone.levelView = settings.levelView;
  drone.acro.centerHover = settings.centerHover;
  drone.sportMul = craft.id === 'neo2' ? settings.sportMul : 1;
  syncSportNote();
}
applyAcro();
drone.setMode(settings.mode = flown(settings.mode));

function resetResponse() {
  assist.reset();
  controls.reset();
  video.reset();
  Object.assign(game, {
    destination: null,
    gRate: 0,
    camYaw: drone.yaw,
    compPitch: game.gimbal - drone.tiltPitch,
    compRoll: -drone.tiltRoll,
  });
}
function startCountdown(force = false) {
  game.countdown = force || (drone.armed && !drone.onGround) ? COUNTDOWN : 0;
}

// ---------- missions ----------
const ctx = {
  drone,
  world,
  scene,
  fpvCam,
  settings,
  controls,
  simTime: () => game.simTime,
  flash,
  showResult: (r) => showResult(r),
  reposition(pos, yaw) {
    const mode = drone.mode;
    drone.reset(pos, yaw);
    drone.mode = mode;
    drone.armed = true;
    drone.onGround = false;
    game.gimbal = -10 * DEG;
    resetResponse();
    trail.clear();
    history.clear();
    startCountdown(true);
  },
};
const missions = MISSION_TYPES.map((T) => new T(ctx));
let mission = missions[0];

function setTask(id) {
  const next = missions.find((m) => m.id === id) || missions[0];
  if (mission) mission.deactivate();
  mission = next;
  if (mission.id === 'nose') setView('ground');
  settings.task = mission.id;
  save();
  resetToPad(); // drills that have their own start point move the drone there
  mission.activate();
  syncPanel();
}

function resetToPad() {
  observer.reset();
  const mode = drone.mode;
  drone.reset(new THREE.Vector3(0, drone.radius, 0), mission.id === 'free' || mission.id === 'tour' ? START_YAW : 0);
  drone.mode = mode;
  game.gimbal = 0;
  resetResponse();
  game.flightTime = 0;
  game.crash = null;
  game.countdown = 0;
  trail.clear();
  history.clear();
  hideCrash();
  mission.onReset?.();
  // courses with their own start (gate races, figure eight, orbit) go back there, not to the home pad
  const start = mission.startPose?.();
  if (start) ctx.reposition(...start);
}

function rewind(sec = 5) {
  const base = game.crash ? game.crash.t : game.simTime;
  const snap = history.at(base - sec);
  if (!snap) return resetToPad();
  drone.restore(snap.drone);
  game.simTime = snap.t;
  game.gimbal = snap.gimbal;
  resetResponse();
  Object.assign(game, snap.camera);
  history.truncate(snap.t);
  trail.truncate(snap.t);
  game.crash = null;
  hideCrash();
  if (snap.mission) mission.load?.(snap.mission);
  mission.onRewind?.();
  startCountdown(true);
  flash(`Back ${sec} seconds`, 1200);
}

function toggleArm() {
  if (drone.crashed) return;
  if (
    !drone.armed &&
    drone.isAcro &&
    !drone.acro.centerHover &&
    input.source !== 'keyboard' &&
    command.throttle > -0.8
  ) {
    flash('Linear throttle: pull it all the way down first');
    return;
  }
  if (drone.armed) {
    assist.reset();
    drone.requestStop();
    if (drone.armed) flash(drone.landing ? 'Assisted landing · press Space again or push up to cancel' : 'Landing cancelled', 1200);
    else if (drone.onGround) flash('Motors stopped', 1500);
  } else {
    drone.armed = true;
    drone.throttleReleased = false;
    if (game.cscTimer > 0) drone.waitForCenter = true;
    if (drone.isAcro && !drone.acro.centerHover && input.source !== 'keyboard') {
      controls.reset();
      controls.filtered.throttle = -1;
      controls.last = { ...controls.last, throttle: -1 };
    }
    drone.landedTimer = 0;
    flash('Motors on · centre the sticks, then ease the throttle up to take off', 2500);
  }
}

// speed of the race cars: a share of the real one, or matched to the aircraft
const ownReach = () => (drone.isAcro ? craft.manual * 0.7 : drone.vmax);
let duo = null; // two-player mode, set up below
function paceCars() {
  const part = { 30: 0.3, 50: 0.5, 75: 0.75, 100: 1 }[settings.raceSpeed];
  world.race.tempo(part, (duo?.driving && duo.reach) || ownReach());
}

function setCraft(id) {
  if (id === craft.id) return;
  const own = (keys) => Object.fromEntries(keys.map((k) => [k, settings[k]]));
  const keys = Object.keys(craft.own);
  settings.ownOf[craft.id] = own(keys);
  settings.craft = id;
  chooseCraft(id);
  Object.assign(settings, craft.own, settings.ownOf[id]);
  for (const k of keys) {
    $(k).value = settings[k];
    $(k).dispatchEvent(new Event('input'));
  }
  wearCraft();
  drone.setMode(flown(drone.mode));
  settings.mode = drone.mode;
  applyAcro();
  save();
  resetToPad();
  showSpecs();
  syncSportNote();
  paceCars();
  syncPanel();
  flash(`Switched to ${craft.name}`, 1500);
}

function setMode(m) {
  m = flown(m);
  if (!MODES[m]) return;
  if (motion.trick && !['C', 'N'].includes(m)) setEasyAcro(false);
  drone.setMode(m);
  resetResponse();
  history.clear();
  settings.mode = m;
  save();
  paceCars();
  flash(`${MODES[m].label} mode`, 1200);
  syncPanel();
}

// ---------- keyboard ----------
addEventListener('keydown', (e) => {
  if (e.code !== 'Tab' && (e.target instanceof HTMLInputElement || e.target.closest?.('#lab,#buttonPanel')))
    return;
  if (e.code === 'Tab') {
    e.preventDefault();
    panel.classList.toggle('open');
    if (!panel.classList.contains('open')) document.activeElement.blur();
    updatePause(0);
    return;
  }
  if (e.repeat) return;
  const k = e.code;
  if (k === 'Space') {
    e.preventDefault();
    if (!isPaused()) toggleArm();
  } else if (k === 'KeyR') resetToPad();
  else if (k === 'Backspace') {
    e.preventDefault();
    rewind(5);
  } else if (k === 'KeyP') {
    if (game.pause.has('user')) game.pause.delete('user');
    else game.pause.add('user');
  } else if (k === 'KeyV') {
    setView(views[(views.indexOf(settings.view) + 1) % views.length]);
  } else if (k === 'KeyT') {
    settings.showTrail = !settings.showTrail;
    save();
    syncPanel();
  } else if (k === 'KeyH') {
    settings.showHud = !settings.showHud;
    save();
    syncPanel();
  } else if (k === 'KeyG' && !drone.isAcro)
    game.destination = Math.abs(game.gimbal) < 1 * DEG ? -90 * DEG : 0;
  else if (k === 'KeyF') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } else if (k === 'Enter' && game.crash) rewind(5);
  else {
    const modeKeys = { Digit1: 'C', Digit2: 'N', Digit3: 'S', Digit4: 'A', Digit5: 'M' };
    if (modeKeys[k]) setMode(modeKeys[k]);
    if (k === 'Digit6' && motion.live) setEasyAcro(!motion.trick);
  }
});
// pause when the window loses focus or the tab is hidden
addEventListener('blur', () => game.pause.add('hidden'));
addEventListener('focus', () => game.pause.delete('hidden'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.pause.add('hidden');
});

// ---------- panel ----------
const $ = (id) => document.getElementById(id);
const panel = $('panel');
$('closePanel').onclick = () => panel.classList.remove('open');
// tabs: one page at a time instead of one long scroll
function showTab(name) {
  if (!panel.querySelector(`section.tab[data-tab="${name}"]`)) name = 'practice';
  for (const el of panel.querySelectorAll('section.tab')) el.hidden = el.dataset.tab !== name;
  for (const b of $('jump').querySelectorAll('button')) {
    b.classList.toggle('on', b.dataset.tab === name);
    b.setAttribute('aria-selected', b.dataset.tab === name);
  }
  panel.scrollTop = 0;
  settings.panelTab = name;
  save();
}
$('jump').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) showTab(b.dataset.tab);
});
$('openPanel').onclick = () => panel.classList.toggle('open');
showTab(settings.panelTab || 'practice');
// refresh the status line whenever the panel opens
new MutationObserver(() => panel.classList.contains('open') && syncPanel()).observe(panel, {
  attributes: true,
  attributeFilter: ['class'],
});

{
  // practice list, grouped
  const groups = [
    ['Basics', (id) => ['free', 'nose', 'spot', 'land'].includes(id)],
    ['Timed gate races', (id) => id.startsWith('gates')],
    ['Control skills', (id) => ['route', 'eight', 'brake', 'slalom'].includes(id)],
    ['Camera moves', () => true],
  ];
  const used = new Set();
  $('taskSeg').innerHTML = groups
    .map(([title, test]) => {
      const list = missions.filter((m) => !used.has(m.id) && test(m.id));
      list.forEach((m) => used.add(m.id));
      if (!list.length) return '';
      const buttons = list
        .map((m) => {
          const [main, sub] = m.name.split(' · ');
          return `<button data-v="${m.id}">${sub ? `<small>${main}</small>${sub}` : main}</button>`;
        })
        .join('');
      return `<div class="tgroup"><div class="glabel">${title}</div><div class="tgrid">${buttons}</div></div>`;
    })
    .join('');
}

function segment(id, onPick) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    onPick(b.dataset.v);
    syncPanel();
  });
}
segment('stickModeSeg', (v) => {
  settings.stickMode = Number(v);
  save();
});
segment('modeSeg', (v) => setMode(v));
$('craftSeg').innerHTML = Object.entries(CRAFTS)
  .map(([id, c]) => `<button data-v="${id}">${c.name}<small>${c.sub}</small></button>`)
  .join('');
segment('craftSeg', setCraft);
segment('raceSeg', (v) => {
  setRaceSpeed(v);
  duo.tellSpeed(v);
});
function setRaceSpeed(v) {
  settings.raceSpeed = v;
  save();
  paceCars();
  syncPanel();
}
segment('taskSeg', (v) => setTask(v));
$('placeSeg').innerHTML = PLACES.map((p) => `<button data-v="${p.id}">${p.name}<small>${p.sub}</small></button>`).join('');
segment('placeSeg', (v) => {
  if (v !== PLACE) goTo(v);
});
function goTo(v) {
  settings.place = v;
  save();
  const url = new URL(location.href);
  url.searchParams.delete('place');
  location.replace(url); // one place is built per page
}
function setView(v) {
  settings.view = v;
  observer.reset();
  video.reset();
  save();
  syncPanel();
}
segment('viewSeg', setView);
slider('groundFov', 'groundFov', (v) => v + '°');
checkbox('groundTrack', 'groundTrack', () => observer.reset());
checkbox('noseHints', 'noseHints');
renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    if (settings.view !== 'ground' || panel.classList.contains('open') || e.ctrlKey) return;
    e.preventDefault();
    const el = $('groundFov');
    el.value = Number(el.value) + Math.sign(e.deltaY) * 2;
    el.dispatchEvent(new Event('input'));
  },
  { passive: false },
);

document.querySelectorAll('[data-inv]').forEach((cb) => {
  cb.addEventListener('change', () => {
    settings.invert[cb.dataset.inv] = cb.checked;
    save();
  });
});

function slider(id, key, fmt) {
  const el = $(id);
  el.value = settings[key];
  const show = () => ($(id + 'V').textContent = fmt(Number(el.value)));
  show();
  el.addEventListener('input', () => {
    settings[key] = Number(el.value);
    show();
    save();
    applyAcro();
    if (key === 'fov') video.resize();
    if (key === 'sportMul' && drone.mode === 'S' && mission.id === 'brake') mission.onReset();
  });
}
slider('motionSens', 'motionSens', (v) => `${Math.round(v * 100)}%`);
slider('deadzone', 'deadzone', (v) => `${(v * 100).toFixed(1)}%`);
slider('sportMul', 'sportMul', (v) => `${v.toFixed(1)}×`);
slider('fov', 'fov', (v) => `${v}°`);
slider('uptilt', 'uptilt', (v) => `${v}°`);
slider('rate', 'rate', (v) => `${v}°/s`);
slider('expo', 'expo', (v) => v.toFixed(2));
slider('twr', 'twr', (v) => v.toFixed(1));
function checkbox(id, key, after) {
  $(id).checked = settings[key];
  $(id).onchange = (e) => {
    settings[key] = e.target.checked;
    save();
    applyAcro();
    after?.();
    syncPanel();
  };
}
checkbox('centerHover', 'centerHover');
checkbox('levelView', 'levelView');
checkbox('sound', 'sound', () => ensureAudio());
checkbox('showTrail', 'showTrail');
checkbox('showHud', 'showHud');
checkbox('showMap', 'showMap');
checkbox('showSticks', 'showSticks');
checkbox('brakeHint', 'brakeHint');
$('resetBest').onclick = () => {
  Object.keys(localStorage)
    .filter((k) => k.startsWith('neoSimBest'))
    .forEach((k) => localStorage.removeItem(k));
  flash('Best scores cleared', 1200);
};

// official DJI specs vs estimated parameters
function showSpecs() {
  const rows = [
    ['Top speed (m/s)', 'vmax'],
    ['Climb (m/s)', 'vup'],
    ['Descent (m/s)', 'vdown'],
    ['Turn rate (°/s)', 'yawRate'],
    ['Max tilt (°)', 'maxTilt'],
  ];
  const columns = craft.id === 'fpv' ? ['N', 'S'] : ['C', 'N', 'S'];
  let html = `<tr><th>${craft.name}</th>${columns.map((m) => `<th>${m}</th>`).join('')}</tr>`;
  for (const [label, key] of rows) {
    html +=
      `<tr><td>${label}</td>` +
      columns
        .map((m) => `<td class="${MODES[m].est.includes(key) ? 'est' : ''}">${MODES[m][key]}</td>`)
        .join('') +
      '</tr>';
  }
  $('paramTable').innerHTML = html;
}
showSpecs();

function syncSportNote() {
  const el = document.getElementById('sportNote');
  if (!el) return;
  const mul = settings.sportMul;
  const v = MODES.S.vmax * mul;
  el.innerHTML =
    mul === 1
      ? `S mode top speed ${v} m/s (${Math.round(v * 3.6)} km/h), matching the official ${craft.name} spec.`
      : `<span style="color:var(--warn)">⚠ Beyond the ${craft.name} spec</span>: S mode top speed ${v.toFixed(1)} m/s (${Math.round(v * 3.6)} km/h), max tilt ${Math.round(Math.min(craft.tiltCap, Math.atan(Math.tan(MODES.S.maxTilt * DEG) * mul) / DEG))}°, and braking distances get longer. 1.0× is the standard speed; handling is still an estimate.`;
}

function syncPanel() {
  const mark = (id, v) =>
    $(id)
      .querySelectorAll('button')
      .forEach((b) => b.classList.toggle('on', b.dataset.v === String(v)));
  mark('stickModeSeg', settings.stickMode);
  mark('modeSeg', drone.mode);
  mark('placeSeg', PLACE);
  mark('craftSeg', craft.id);
  mark('raceSeg', settings.raceSpeed);
  $('raceGroup').hidden = !F1;
  $('sportGroup').hidden = craft.id !== 'neo2';
  $('raceNow').textContent = F1 ? `Top speed on the straight is currently about ${Math.round(Math.max(...world.race.speed) * 3.6)} km/h. ` : '';
  $('levelRow').hidden = !craft.banks;
  $('craftNote').hidden = craft.id !== 'fpv';
  document.querySelector('.tailname').textContent = craft.id === 'fpv' ? 'Black battery = tail' : 'Orange tail';
  document.querySelector('#modeSeg [data-v=C]').hidden = craft.id === 'fpv';
  mark('taskSeg', mission ? mission.id : '');
  mark('viewSeg', settings.view);
  mark('qualitySeg', settings.quality);
  $('groundOptions').hidden = settings.view !== 'ground';
  $('noseOptions').hidden = mission.id !== 'nose';
  document.querySelectorAll('[data-inv]').forEach((cb) => (cb.checked = settings.invert[cb.dataset.inv]));
  for (const id of ['showTrail', 'showHud', 'brakeHint', 'centerHover', 'sound'])
    $(id).checked = settings[id];
  $('taskDesc').textContent = mission ? mission.desc : '';
  $('pstatus').innerHTML =
    `<span>${craft.name} · ${MODES[drone.mode].label}</span><span>${mission ? mission.name : ''}</span>` +
    `<span class="${remoteLive() ? 'ok' : ''}">${motion.live ? '● Motion 3 connected' : rc.live ? '● Remote connected' : '○ Keyboard'}</span>`;
  document.body.classList.toggle('nohud', !settings.showHud);
  $('sticks').style.display = settings.showSticks ? '' : 'none';
  $('minimap').style.display = settings.showMap ? '' : 'none';
  trail.visible = settings.showTrail;
}

// ---------- remote ----------
const rcmsg = $('rcmsg');
function rcMessage(text, cls = '') {
  rcmsg.textContent = text;
  rcmsg.className = cls;
}
if (!DjiRemote.supported()) {
  rcMessage('This browser does not support Web Serial. Use Chrome or Edge on a desktop computer.', 'bad');
  $('rcConnect').disabled = true;
}
$('rcConnect').onclick = async () => {
  try {
    rcMessage('Connecting…');
    await rc.connect();
    rcMessage('Port open, waiting for stick data…');
    checkRcData();
  } catch (e) {
    rcMessage(e.message, 'bad');
  }
};
$('rcDisconnect').onclick = () =>
  Promise.all([rc.disconnect(), motion.disconnect()]).then(() => rcMessage('Disconnected.'));
$('rcCenter').onclick = () => {
  if (motion.live) {
    startCalibration();
  } else calibrateCenter(true);
};

// ---------- RC Motion 3 ----------
let calibration = null; // while running, the game is paused
function startCalibration() {
  calibration = new MotionCalibration(motion);
  game.pause.add('calibrate');
  document.body.classList.add('calibrating');
  panel.classList.remove('open');
}
function calibrationStep() {
  if (!calibration) return;
  if (motion.live) calibration.step();
  if (!calibration.done && (motion.live || motion.everLive)) return;
  if (calibration.done) {
    rcMessage('✓ Motion 3 ready. Press the lock button twice to start the motors.', 'good');
    flash('Ready', 900);
  }
  calibration = null;
  game.pause.delete('calibrate');
  document.body.classList.remove('calibrating');
}
$('motionConnect').disabled = !Motion3.supported();
$('motionConnect').onclick = async () => {
  try {
    rcMessage('Connecting…');
    await motion.connect();
    if (rc.connected) await rc.disconnect(); // one remote flies at a time
    if (!motion.everLive) rcMessage('Motion 3 open, waiting for data…');
  } catch (e) {
    rcMessage(e.message, 'bad');
  }
};
motion.onStatus = (s) => {
  if (s === 'live' && drone.mode === 'S') setMode('N'); // start gently, Mode button for Sport
  if (s === 'live') {
    rcMessage('✓ Motion 3 connected. Hold it upright and press the lock button.', 'good');
    startCalibration();
  }
  if (s === 'error') rcMessage('The Motion 3 was disconnected (unplugged or switched off). Plug it back in to continue.', 'bad');
};
// Easy ACRO: the dial picks the move, the joystick does it
function setEasyAcro(on) {
  if (on && capture.recording) {
    $('easyAcro').checked = false;
    flash('Stop recording first');
    return;
  }
  if (on && !['C', 'N'].includes(drone.mode)) setMode('N');
  motion.trick = on ? 'flip' : null;
  $('easyAcro').checked = on;
  flash(on ? 'Easy ACRO on · dial: choose the move, joystick: do it' : 'Easy ACRO off', on ? 2500 : 1000);
}
$('easyAcro').onchange = (e) => setEasyAcro(e.target.checked);
motion.onDial = (step) => {
  const at = EASY.findIndex(([id]) => id === motion.trick);
  motion.trick = EASY[THREE.MathUtils.clamp(at + step, 0, EASY.length - 1)][0];
};
motion.onTrick = (x, y) => {
  if (calibration || isPaused() || drone.isAcro) return;
  const why = returning() ? 'Not while returning home' : trickBlocked(drone);
  if (why) {
    if (why !== 'wait') flash(why, 1200);
    return;
  }
  game.autoClimb = false;
  assist.reset();
  startTrick(drone, motion.trick, x, y);
};
// Buttons as in DJI's RC Motion 3 manual
let lockPresses = [];
const returning = () => assist.phase.startsWith('Return');
function lockButton(kind) {
  const flying = drone.armed && !drone.onGround;
  if (kind === 'press') {
    const now = performance.now();
    lockPresses = lockPresses.filter((t) => now - t < 1500);
    lockPresses.push(now);
    if (drone.armed && lockPresses.length >= 4) {
      // emergency stop: in the air the drone falls
      lockPresses = [];
      Object.assign(drone, { armed: false, landing: false, trick: null, waitForCenter: false, throttleOut: 0 });
      assist.reset();
      game.autoClimb = false;
      flash('Motors stopped', 1500);
    } else if (!drone.armed && drone.onGround && now - lockPresses.at(-2) < 800) {
      lockPresses = [];
      controls.reset();
      toggleArm();
      flash(drone.isAcro ? 'Motors on · squeeze the trigger for thrust' : 'Motors on · hold the lock button to take off', 2500);
    } else if (flying && !drone.isAcro) {
      game.autoClimb = false;
      if (drone.trick?.kind === 'drift') drone.trick = null;
      radioAction('brake');
    }
  }
  if (kind === 'hold' && drone.armed && !drone.isAcro) {
    if (!flying) {
      game.autoClimb = true; // to about 1.2 m, then hover
      flash('Taking off', 1200);
    } else if (!drone.landing) radioAction('land');
  }
}
motion.onButton = (name, kind) => {
  if (calibration) {
    if (name === 'lock' && kind === 'tap') calibration.press();
    return;
  }
  if (name === 'dial' && kind === 'hold') {
    motion.recenter();
    flash('Motion 3 centred', 900);
  }
  if (panel.classList.contains('open')) return;
  if (name === 'photo' && kind !== 'press') radioAction(kind === 'hold' ? 'camera' : 'shutter');
  if (isPaused()) return;
  if (name === 'mode' && kind === 'hold') {
    game.autoClimb = false;
    radioAction('home');
  }
  if (name === 'mode' && kind === 'tap') {
    if (returning()) radioAction('brake');
    else radioAction(drone.mode === 'S' ? 'modeN' : 'modeS', true);
  }
  if (name === 'lock') lockButton(kind);
};
if (Motion3.supported()) {
  navigator.usb.addEventListener('connect', () => motion.autoConnect());
  motion.autoConnect();
}

// Average the released sticks for half a second and store the offset
function calibrateCenter(manual = false) {
  if (!manual && settings.range) return;
  if (!rc.live) {
    if (manual) rcMessage('The remote is not connected, so it cannot be calibrated.', 'bad');
    return;
  }
  const sums = { lx: 0, ly: 0, rx: 0, ry: 0 };
  let n = 0;
  let moved = false;
  const id = setInterval(() => {
    const a = rc.axes;
    for (const k in sums) {
      if (Math.abs(a[k]) > 0.12) moved = true;
      sums[k] += a[k];
    }
    n++;
  }, 20);
  setTimeout(() => {
    clearInterval(id);
    if (moved || !n || !rc.live) {
      if (manual) rcMessage('The sticks moved during calibration. Let go of both and press “Centre sticks” again.', 'bad');
      return;
    }
    for (const k in sums) settings.rcCenter[k] = sums[k] / n;
    save();
    const c = settings.rcCenter;
    const pct = (v) => (v * 100).toFixed(1) + '%';
    rcMessage(`✓ Centre calibrated (offset left ${pct(c.lx)}/${pct(c.ly)}, right ${pct(c.rx)}/${pct(c.ry)})`, 'good');
  }, 500);
}

function checkRcData() {
  const start = rc.packetCount;
  setTimeout(() => {
    if (!rc.connected) return;
    if (rc.packetCount > start) {
      rcMessage('✓ Remote connected, calibrating centre… (let go of the sticks)', 'good');
      calibrateCenter(false);
      setTimeout(() => {
        if (rcmsg.textContent.includes('calibrating centre')) rcMessage('✓ Remote connected', 'good');
      }, 700);
    } else rcMessage('This port sends no stick data. Press “Disconnect”, then “Connect remote” and pick the other DJI port.', 'bad');
  }, 1500);
}
rc.onStatus = (s) => {
  if (s === 'error')
    rcMessage('The remote was disconnected (unplugged or switched off). The game is paused. Plug it back in and press “Connect remote”.', 'bad');
};
// The controller only drives simulator actions. Never pass these commands to the aircraft.
function radioAction(action, force = false, selector = false) {
  if (action.startsWith('mode')) {
    const m = action.at(-1);
    if (selector && drone.isAcro && !force) return;
    if (flown(m) !== drone.mode) setMode(m);
    return;
  }
  if (action === 'pause' || (action === 'brake' && drone.isAcro)) {
    if (game.pause.has('user')) game.pause.delete('user');
    else game.pause.add('user');
    return;
  }
  if (action === 'view') setView(views[(views.indexOf(settings.view) + 1) % views.length]);
  if (action === 'camera') capture.toggle();
  if (action === 'shutter') capture.shutter();
  if (action === 'gimbal') {
    if (drone.isAcro) flash('The camera is fixed in A/M');
    else game.destination = Math.abs(game.gimbal) < DEG ? -90 * DEG : 0;
  }
  if (action === 'hud' || action === 'trail') {
    const k = action === 'hud' ? 'showHud' : 'showTrail';
    settings[k] = !settings[k];
    save();
    syncPanel();
  }
  if (action === 'rewind') rewind(5);
  if (action === 'restart') resetToPad();
  if (!['land', 'home', 'brake'].includes(action) || isPaused() || drone.isAcro) return;
  if (!drone.armed || drone.onGround) {
    flash('Take off first');
    return;
  }
  controls.reset();
  if (action === 'land') {
    assist.reset();
    drone.requestStop();
    flash(drone.landing ? 'Assisted landing' : 'Landing cancelled');
  } else if (action === 'home' && (!assist.phase || assist.phase === 'Brake and hover')) {
    assist.home(drone);
    flash('Simulated return to home · straight line, no obstacle avoidance');
  } else {
    assist.brake(drone);
    flash('Brake and hover · centre the sticks to take over', 1000);
  }
}
const buttonUpdate = remotePanel({ rc, motion, settings, save, dispatch: radioAction, panel });
rc.autoConnect().then((ok) => {
  if (ok) {
    rcMessage('Reconnecting automatically…');
    checkRcData();
  }
});

// ---------- sound ----------
let audio = null;
function ensureAudio() {
  if (!settings.sound) return;
  if (audio) {
    if (audio.ctx.state !== 'running') audio.ctx.resume();
    return;
  }
  const actx = new AudioContext();
  const osc = actx.createOscillator();
  osc.type = 'sawtooth';
  const osc2 = actx.createOscillator();
  osc2.type = 'triangle';
  const filt = actx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 900;
  const gain = actx.createGain();
  gain.gain.value = 0;
  osc.connect(filt);
  osc2.connect(filt);
  filt.connect(gain).connect(actx.destination);
  osc.start();
  osc2.start();
  const noise = actx.createBufferSource(),
    buffer = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noise.buffer = buffer;
  noise.loop = true;
  const windGain = actx.createGain();
  windGain.gain.value = 0;
  const low = actx.createBiquadFilter();
  low.frequency.value = 560;
  noise.connect(low).connect(windGain).connect(actx.destination);
  noise.start();
  audio = { ctx: actx, osc, osc2, gain, windGain, filt };
}
addEventListener('pointerdown', ensureAudio);
addEventListener('keydown', ensureAudio);
function updateSound() {
  if (!audio) return;
  const on = settings.sound && drone.armed && !isPaused();
  const t = drone.throttleOut;
  const now = audio.ctx.currentTime;
  const h = settings.handling;
  const view =
    h.soundView === 'auto'
      ? settings.view === 'ground'
        ? 'ground'
        : settings.view === 'chase'
          ? 'outside'
          : 'aboard' // FPV: hear the motors as if riding along (“phone, far away” stays available in settings)
      : h.soundView;
  const attenuation =
    view === 'ground'
      ? 1 / (1 + 0.18 * observer.camera.position.distanceTo(drone.pos))
      : view === 'phone'
        ? 1 / (1 + drone.pos.length() * 0.2)
        : view === 'outside'
          ? 0.65
          : 1;
  const air = drone.vel.clone().sub(drone.wind).length();
  audio.windGain.gain.setTargetAtTime(
    on && view !== 'phone' && view !== 'ground' ? Math.min(0.24, air * 0.01) * h.windAudio : 0,
    now,
    0.06,
  );
  audio.gain.gain.setTargetAtTime(on ? (0.022 + t * 0.055) * attenuation : 0, now, 0.05);
  audio.filt.frequency.setTargetAtTime(500 + t * 1700, now, 0.04);
  audio.osc.frequency.setTargetAtTime((110 + t * 320) * craft.tone, now, 0.04);
  audio.osc2.frequency.setTargetAtTime(
    (220 + t * 640) * craft.tone + 7 * (drone.isAcro ? drone.rates.y : drone.motion.spin),
    now,
    0.04,
  );
}

// ---------- results and crash analysis ----------
function showResult(r) {
  const el = $('resultCard');
  const rows = r.items.map(([k, v]) => `<tr><td>${k}</td><td class="mono">${v}</td></tr>`).join('');
  el.innerHTML =
    `<h3>${r.title} <span style="color:var(--dim);font-weight:400">${r.mode}</span></h3>` +
    `<div class="score mono">${r.score}<small> / 100 · ${r.isBest ? '🏆 New personal best' : `Personal best ${r.best}`}</small></div>` +
    `<table>${rows}</table>`;
  el.style.display = 'block';
  game.resultUntil = performance.now() + 7000;
}

// Full-speed release-to-stop distance with the current handling settings
function brakeDistance(mode) {
  const d = new Drone();
  d.handling = { ...settings.handling, wind: 0, gust: 0 };
  d.sportMul = drone.sportMul;
  d.setMode(mode);
  d.armed = true;
  d.pos.y = 10;
  const dt = 1 / 120;
  const zero = { throttle: 0, yaw: 0, pitch: 0, roll: 0, wheel: 0 };
  for (let i = 0; i < 8 * 120; i++) d.step(dt, { ...zero, pitch: 1 }, null);
  const z = d.pos.z;
  for (let i = 0; i < 10 * 120 && Math.hypot(d.vel.x, d.vel.z) > 0.2; i++) d.step(dt, zero, null);
  return Math.abs(d.pos.z - z);
}

function analyzeCrash() {
  const reason = drone.crashReason;
  const speed = drone.crashSpeed || 0;
  const vy = drone.crashVy || 0;
  const pos = drone.crashPos || drone.pos;
  const m = MODES[drone.mode];
  const recent = history.since(game.simTime - 1.5);
  const avg = (f) => (recent.length ? recent.reduce((s, it) => s + f(it), 0) / recent.length : 0);
  const tips = [];
  if (reason.includes('power line'))
    tips.push('Power lines are thin and hard to see from a distance. Fly low underneath them, or climb above 11 m.');
  if (reason.includes('lake')) tips.push('Stay at least 2 m above the water.');
  if (reason.includes('car')) tips.push('There is traffic on the road. Look both ways before crossing it low.');
  if (reason.includes('windmill')) tips.push('The windmill blades sweep a circle about 22 m across. Go around the tower with plenty of room.');
  if (reason.includes('boundary'))
    tips.push(`The red and white posts mark the boundary (${MAX_R} m). The minimap at the bottom left shows the way home as a yellow H.`);
  if (reason === 'Hit the ground' && drone.isAcro)
    tips.push('Level out and slow down before landing: touch down below 15 km/h without much tilt.');
  if (reason.includes('Motors cut'))
    tips.push('In A/M, Space stops the motors immediately. Level out and touch down gently on the throttle before stopping them.');
  const hsp = Math.sqrt(Math.max(0, speed * speed - vy * vy));
  if (drone.vmax && hsp > 0.75 * drone.vmax) tips.push('You hit at close to this mode’s top speed. Slow down earlier.');
  const lateStick = recent.filter((it) => it.t > game.simTime - 0.5);
  if (lateStick.length && lateStick.every((it) => it.sticks.pitch > 0.6) && speed > 3)
    tips.push('You were still pushing forward before impact and did not brake.');
  const pitchHist = recent.map((it) => it.sticks.pitch);
  const braked = pitchHist.some((p, i) => i > 0 && pitchHist[i - 1] > 0.5 && p < 0.15);
  if (braked && speed > 2 && !drone.isAcro) {
    const dist = brakeDistance(drone.mode);
    tips.push(
      `You let go to brake, but too late. With the current settings, stopping from full speed in ${MODES[drone.mode].label} takes about ${dist.toFixed(0)} m (try “Precision braking” to learn the distance).`,
    );
  }
  if (avg((it) => Math.abs(it.sticks.yaw)) > 0.4 && speed > 4)
    tips.push('Turning at high speed makes the turn wider. Slow down first, or start turning earlier.');
  if (vy < -1.5) tips.push('You were descending before impact. Watch your height.');
  if (!tips.length) tips.push('Use “Go back 5 seconds” and fly it again slowly, watching your line and speed.');
  return { reason, speed, alt: pos.y - drone.radius, mode: m.label, tips, t: game.simTime };
}

function showCrash() {
  const c = game.crash;
  $('crashCard').innerHTML =
    `<h3>💥 ${c.reason}</h3>` +
    `<table><tr><td>Impact speed</td><td class="mono">${(c.speed * 3.6).toFixed(0)} km/h (${c.speed.toFixed(1)} m/s)</td></tr>` +
    `<tr><td>Height</td><td class="mono">${c.alt.toFixed(1)} m</td></tr>` +
    `<tr><td>Mode</td><td>${c.mode}</td></tr></table>` +
    `<b>Possible causes</b><ul>${c.tips.map((t) => `<li>${t}</li>`).join('')}</ul>` +
    `<div class="btns"><button class="primary" id="btnRewind">Go back 5 seconds (Backspace)</button><button id="btnRestart">Restart (R)</button></div>` +
    `<div class="hint">With a remote: hold the left stick fully up for 1 second to go back 5 seconds, or fully down for 1 second to restart.</div>` +
    `<div class="prog"><div id="gestureBar"></div></div>`;
  $('crashCard').style.display = 'block';
  $('btnRewind').onclick = () => rewind(5);
  $('btnRestart').onclick = () => resetToPad();
}
function hideCrash() {
  $('crashCard').style.display = 'none';
}

// ---------- pause ----------
function isPaused() {
  return game.pause.size > 0 || game.countdown > 0 || !!game.crash;
}
let wasBlocked = false;
function readyToResume(s) {
  // however it is held is fine: it is centred again when the game continues
  if (motion.live) return Math.abs(s.throttle) < 0.2 && Math.abs(s.pitch) < 0.2 && Math.abs(s.roll) < 0.2;
  const linear = drone.isAcro && !drone.acro.centerHover && input.source !== 'keyboard';
  return (
    (linear ? s.throttle < -0.8 : Math.abs(s.throttle) < 0.2) &&
    Math.max(Math.abs(s.yaw), Math.abs(s.pitch), Math.abs(s.roll)) < 0.2
  );
}
function updatePause(dt) {
  if (panel.classList.contains('open')) game.pause.add('panel');
  else game.pause.delete('panel');
  if ((rc.everLive || motion.everLive) && !remoteLive()) game.pause.add('rc');
  else game.pause.delete('rc');
  const blocked = game.pause.size > 0;
  if (blocked) game.cscTimer = 0;
  if (wasBlocked && !blocked) {
    startCountdown();
    video.reset();
  }
  wasBlocked = blocked;
  if (!blocked && game.countdown > 0) {
    const centered = readyToResume(sticks);
    if (centered) game.countdown = Math.max(0, game.countdown - dt);
    else game.countdown = COUNTDOWN;
  }
}

// ---------- HUD ----------
const hud = {
  djiTop: $('djiTop'),
  djiBottom: $('djiBottom'),
  telem: $('telem'),
  gimbal: $('gimbal'),
  gKnob: document.querySelector('#gimbal .knob'),
  gVal: document.querySelector('#gimbal .val'),
  gZero: document.querySelector('#gimbal .zero'),
  osd: $('osd'),
  thrBar: $('thrBar'),
  thrFill: document.querySelector('#thrBar .fill'),
  task: $('task'),
  rc: $('rcbadge'),
  center: $('center'),
  crosshair: $('crosshair'),
  dotL: document.querySelector('#stickL .dot'),
  dotR: document.querySelector('#stickR .dot'),
  pointer: $('pointer'),
  arrow: document.querySelector('#pointer .arrow'),
  mark: document.querySelector('#pointer .mark'),
  ring: document.querySelector('#pointer .ring'),
  behind: document.querySelector('#pointer .behind'),
};
const minimap = new Minimap($('minimap'), world);
const fmtTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const GIMBAL_MAX = 70 * DEG;
const GIMBAL_MIN = -90 * DEG;
const gimbalY = (rad) => ((GIMBAL_MAX - rad) / (GIMBAL_MAX - GIMBAL_MIN)) * 220;
hud.gZero.style.top = `${gimbalY(0)}px`;

function setDot(dot, x, y) {
  dot.style.left = `${50 + x * 42}%`;
  dot.style.top = `${50 - y * 42}%`;
}

function heading() {
  if (!drone.isAcro) return -drone.yaw;
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(drone.quat);
  return Math.atan2(f.x, -f.z);
}

function updatePointer(cam, p) {
  if (!p) {
    hud.pointer.style.display = 'none';
    return;
  }
  hud.pointer.style.display = 'block';
  const v = p.pos.clone().project(cam);
  const behind = v.z > 1;
  let x = v.x,
    y = v.y;
  if (behind) {
    x = -x;
    y = -y;
  }
  const inside = !behind && Math.abs(x) < 0.92 && Math.abs(y) < 0.88;
  const W = video.w,
    H = video.h;
  hud.pointer.style.left = (innerWidth - W) / 2 + 'px';
  hud.pointer.style.top = (innerHeight - H) / 2 + 'px';
  hud.pointer.style.width = W + 'px';
  hud.pointer.style.height = H + 'px';
  // height difference: tells you to climb or descend before you get there
  const dy = p.pos.y - drone.pos.y;
  const dyText = Math.abs(dy) < 0.8 ? '' : `<span class="dy">${dy > 0 ? '↑' : '↓'}${Math.abs(dy).toFixed(0)}m</span>`;
  hud.mark.innerHTML = `${p.label}${dyText}`;
  hud.pointer.classList.toggle('wrong', !!p.wrong);
  // a clear "turn around" cue when the target is behind you
  const rel = p.pos.clone().sub(drone.pos);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const angle = Math.atan2(fwd.x * rel.z - fwd.z * rel.x, fwd.x * rel.x + fwd.z * rel.z); // + = target to the right
  const far = Math.abs(angle) > 2.1; // more than ~120° off the nose
  hud.behind.style.display = far ? 'block' : 'none';
  if (far) hud.behind.textContent = angle > 0 ? 'Target behind you → turn right' : 'Target behind you ← turn left';
  if (inside) {
    hud.arrow.style.display = 'none';
    hud.ring.style.display = 'block';
    const px = ((x + 1) / 2) * W,
      py = ((1 - y) / 2) * H;
    hud.ring.style.left = `${px}px`;
    hud.ring.style.top = `${py}px`;
    hud.mark.style.left = `${px}px`;
    hud.mark.style.top = `${py + 26}px`;
  } else {
    hud.ring.style.display = 'none';
    const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.8) || 1;
    const ex = x / m,
      ey = y / m;
    const px = ((ex + 1) / 2) * W,
      py = ((1 - ey) / 2) * H;
    hud.arrow.style.display = 'block';
    hud.arrow.style.left = `${px}px`;
    hud.arrow.style.top = `${py}px`;
    hud.arrow.style.transform = `rotate(${Math.atan2(ex, ey)}rad)`;
    const len = Math.hypot(ex, ey) || 1;
    hud.mark.style.left = `${px - (ex / len) * 44}px`;
    hud.mark.style.top = `${py + (ey / len) * 34}px`;
  }
}

function updateHud(cam) {
  const gps = !drone.isAcro;
  const alt = drone.pos.y - drone.radius;
  const hsp = Math.hypot(drone.vel.x, drone.vel.z);
  const dist = Math.hypot(drone.pos.x, drone.pos.z);
  const m = MODES[drone.mode];
  for (const el of [hud.djiTop, hud.djiBottom, hud.gimbal]) el.style.display = gps ? '' : 'none';
  for (const el of [hud.osd, hud.thrBar]) el.style.display = gps ? 'none' : '';

  const status = drone.crashed
    ? 'Crashed'
    : isPaused()
      ? 'Paused'
      : !drone.armed
        ? 'Ready'
        : drone.onGround
          ? 'Landed'
          : drone.landing
            ? 'Assisted landing'
            : 'Flying';
  if (gps) {
    const w = drone.wind;
    const windText =
      settings.handling.wind || settings.handling.gust
        ? '<span class="chip">Wind ' + Math.hypot(w.x, w.z).toFixed(1) + ' m/s</span>'
        : '';
    hud.djiTop.innerHTML =
      `<span class="chip mode">${m.label}</span>` +
      windText +
      `<span class="chip ${drone.armed ? 'ok' : 'warn'}">${status}</span>` +
      `<span class="chip mono">${fmtTime(game.flightTime)}</span>`;
    hud.gimbal.style.display = settings.view === 'fpv' ? '' : 'none';
    hud.telem.innerHTML = [
      ['Height', (world.wonder && alt < -150 ? drone.pos.y - world.ground(drone.pos.x, drone.pos.z, drone.pos.y) : world.cavern && alt < -2 ? alt : Math.max(0,alt)).toFixed(1), 'm'],
      ['From home',dist.toFixed(0),'m'],
      ['Speed',hsp.toFixed(1),'m/s'],
      ['Climb',drone.vel.y.toFixed(1),'m/s']
    ].map(([label,value,unit]) =>
      `<div><small>${label}</small>${value}<em>${unit}</em></div>`).join('');
    const gy = gimbalY(game.gimbal);
    hud.gKnob.style.top = `${gy}px`;
    hud.gVal.style.top = `${gy}px`;
    hud.gVal.textContent = `${Math.round(game.gimbal / DEG)}°`;
    if (settings.showMap && settings.showHud && mapTick++ % 2 === 0) minimap.draw(
      { x: drone.pos.x, z: drone.pos.z, heading: heading() },
      mission.mapMarks?.() || [],
      settings.showTrail ? trail.recent(game.simTime - 30) : [],
    );
  } else {
    hud.osd.innerHTML =
      `<div class="big" style="color:${drone.armed ? 'var(--accent)' : 'var(--warn)'}">${drone.armed ? 'ARMED' : 'DISARMED'} ${m.label}</div>` +
      `<div>ALT ${alt.toFixed(1)} m · SPD ${(drone.speed * 3.6).toFixed(0)} km/h</div>` +
      `<div>THR ${(drone.throttleOut * 100).toFixed(0)}% · ${fmtTime(game.flightTime)}</div>` +
      `<div>HOME ${dist.toFixed(0)} m</div>`;
    hud.thrFill.style.height = `${drone.throttleOut * 100}%`;
  }

  const easy = $('easyMenu');
  easy.hidden = !motion.trick || !motion.live || drone.isAcro;
  if (!easy.hidden && easy.dataset.at !== motion.trick) {
    easy.dataset.at = motion.trick;
    easy.innerHTML = 'Easy ACRO' + EASY.map(([id, name]) => `<span class="${id === motion.trick ? 'on' : ''}">${name}</span>`).join('');
  }
  hud.rc.innerHTML = motion.live
    ? `<span style="color:var(--accent)">● Motion 3 ${motion.hz} Hz</span>`
    : rc.live
    ? `<span style="color:var(--accent)">● Remote ${rc.hz} Hz</span>`
    : rc.everLive || motion.everLive
      ? `<span style="color:var(--bad)">● Remote disconnected</span>`
      : rc.connected
        ? `<span style="color:var(--warn)">● Remote: waiting for data</span>`
        : `<span style="color:var(--dim)">○ No remote (${input.source})</span>`;
  if (settings.sound && (!audio || audio.ctx.state !== 'running')) {
    hud.rc.innerHTML += `<br><span style="color:var(--warn);font-size:15px">🔇 Click the view for sound</span>`;
  }

  const s = command;
  if (settings.stickMode === 1) {
    setDot(hud.dotL, s.yaw, s.pitch);
    setDot(hud.dotR, s.roll, s.throttle);
  } else {
    setDot(hud.dotL, s.yaw, s.throttle);
    setDot(hud.dotR, s.roll, s.pitch);
  }

  const t = mission.hud();
  hud.task.innerHTML =
    `<div class="title">${t.title || ''}</div>` +
    (t.big ? `<div class="big mono">${t.big}</div>` : '') +
    (t.sub ? `<div>${t.sub}</div>` : '');
  if (mission.id === 'free' && settings.showHud) {
    const bearing = (Math.round(heading() / DEG) % 360 + 360) % 360;
    const dir = ['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing / 45) % 8];
    hud.task.innerHTML = `<span class="bearing">Heading <b>${dir}</b> ${String(bearing).padStart(3,'0')}°</span>`;
  }
  if (mission.id === 'nose') {
    hud.task.innerHTML += `<progress max="1" value="${mission.held}" aria-label="Hold progress"></progress>`;
  }
  updatePointer(cam, mission.pointer?.());

  // centre message, most important first
  let center = '';
  if (game.crash) center = '';
  else if (game.pause.has('rc'))
    center = '⏸ Remote disconnected<small>Plug it back in to continue automatically (it will not switch to the keyboard)</small>';
  else if (game.pause.has('panel')) center = '';
  else if (calibration) center = calibration.text;
  else if (game.pause.has('hidden')) center = '⏸ Paused<small>Return to this window to continue</small>';
  else if (game.pause.has('user')) center = '⏸ Paused<small>Press P to continue</small>';
  else if (game.countdown > 0) {
    const centered = readyToResume(s);
    center = centered
      ? `${game.countdown.toFixed(1)}<small>Get ready</small>`
      : (drone.isAcro && !drone.acro.centerHover && input.source !== 'keyboard'
          ? 'Throttle down, other sticks centred'
          : motion.live
            ? 'Let go of the trigger and joystick'
            : 'Centre the sticks') + `<small>Continues after ${COUNTDOWN} seconds</small>`;
  } else if (performance.now() < game.messageUntil) center = game.message;
  else if (drone.armed && drone.onGround && drone.landedTimer > 0)
    center =
      '<small>Landed · ' +
      (drone.landing ? '' : 'hold the throttle down · ') +
      (1 - drone.landedTimer).toFixed(1) +
      ' s until the motors stop</small>';
  else if (motion.live && drone.armed && drone.onGround && !drone.isAcro && !game.autoClimb)
    center = '<small>Hold the lock button to take off</small>';
  else if (!drone.armed && drone.onGround)
    center = motion.live
      ? '<small>Press the lock button twice to start the motors</small>'
      : '<small>Push both sticks down and inward to start the motors (or press Space)</small>';
  else if (away(drone.pos.x, drone.pos.z) > WARN_R)
    center = `<span style="color:var(--warn)">⚠ Close to the boundary, turn back</span><small>Going past ${MAX_R} m counts as a crash</small>`;
  else if (drone.pos.y > MAX_ALT - 20) center = '<span style="color:var(--warn)">⚠ Too high, please descend</span>';
  hud.center.innerHTML = center;
  hud.crosshair.style.display = settings.view === 'fpv' ? 'block' : 'none';

  if (game.resultUntil && performance.now() > game.resultUntil) {
    $('resultCard').style.display = 'none';
    game.resultUntil = 0;
  }
}

// ---------- simulation ----------
let sticks = { throttle: 0, yaw: 0, pitch: 0, roll: 0, wheel: 0 };

function physicsStep(dt) {
  game.simTime += dt;
  sticks = controls.step(command, settings.handling, drone.isAcro, game.simTime, dt);
  // combination stick command (both sticks down and inward/outward) arms like a real DJI drone
  const csc =
    command.throttle < -0.8 &&
    command.pitch < -0.8 &&
    Math.abs(command.yaw) > 0.7 &&
    Math.abs(command.roll) > 0.7 &&
    Math.sign(command.yaw) !== Math.sign(command.roll);
  if (csc && drone.onGround && !drone.armed && !drone.crashed) {
    game.cscTimer += dt;
    if (game.cscTimer > 0.4) {
      toggleArm();
      game.cscTimer = 0;
    }
  } else if (!csc) game.cscTimer = 0;

  // Arming is a radio gesture, independent of Expo and the simulated link.
  if (drone.waitForCenter && readyToResume(command)) {
    drone.waitForCenter = false;
    controls.reset();
    controls.filtered = { ...command };
    controls.last = { ...command };
    sticks = { ...command };
  }
  sticks = assist.step(drone, sticks);
  const wasArmed = drone.armed;
  const wasAirborne = !drone.onGround;
  const wasLanding = drone.landing;
  if (!duo.on) world.race.step(dt); // the race cars run on sim time, so they stop when paused
  if (!drone.waitForCenter) drone.step(dt, sticks, world);
  if (world.cavern?.leap(drone)) {
    game.camYaw = drone.yaw;
    video.reset();
    trail.clear();
    history.clear();
    flash('Through the old gate…', 2200);
  }
  if (world.wonder?.pass(drone)) {
    trail.clear();
    history.clear();
  }
  const dist = away(drone.pos.x, drone.pos.z);
  if (!drone.crashed && (dist > MAX_R || drone.pos.y > MAX_ALT))
    drone.crash(dist > MAX_R ? 'Flew past the boundary' : 'Flew too high');
  if (drone.crashed) {
    assist.reset();
    trail.markCrash(drone.pos);
    mission.onCrash?.();
    game.crash = analyzeCrash();
    game.gesture = { up: 0, down: 0 };
    showCrash();
    return;
  }
  if (!drone.armed) assist.reset();
  if (wasArmed && !drone.armed && drone.onGround) flash('Landing complete · motors stopped', 2200);
  else if (wasLanding && !drone.landing) flash('Landing cancelled', 1200);
  else if (wasAirborne && drone.onGround && drone.armed) {
    game.messageUntil = 0;
    if (drone.isAcro) flash('Landed · Space stops the motors', 1300);
  }
  if (drone.armed && !drone.onGround) game.flightTime += dt;
  moveGimbal(game, drone, sticks.wheel, dt);
  cameraPose();

  mission.step?.(dt, sticks);

  history.maybeRecord(game.simTime, () => ({
    drone: drone.snapshot(),
    mission: mission.save?.(),
    camera: {
      gRate: game.gRate,
      destination: game.destination,
      camYaw: game.camYaw,
      compPitch: game.compPitch,
      compRoll: game.compRoll,
    },
    sticks: { ...sticks },
    gimbal: game.gimbal,
  }));
  const vmax = drone.vmax || 20;
  if (drone.armed && !drone.onGround) trail.push(drone.pos, drone.speed / vmax, game.simTime);
}

function crashGestures(dt) {
  // remote-only way out of the crash card: hold the left stick up / down
  const g = game.gesture;
  g.up = sticks.throttle > 0.8 ? g.up + dt : 0;
  g.down = sticks.throttle < -0.8 ? g.down + dt : 0;
  const bar = $('gestureBar');
  if (bar) bar.style.width = `${Math.min(1, Math.max(g.up, g.down)) * 100}%`;
  if (g.up >= 1) rewind(5);
  else if (g.down >= 1) resetToPad();
}

const tmpQ = new THREE.Quaternion();
const X_AXIS = new THREE.Vector3(1, 0, 0);
// Follow position without speed-dependent zoom. Ignore inverted pitch when
// estimating heading so loops don't suddenly send the camera to the nose.
let chaseYaw = null;
const orbit = { yaw: 0, pitch: 0, id: null, zoom: 0 };
const groundScreen = new THREE.Vector3();
const view = renderer.domElement;
view.addEventListener('pointerdown', (e) => {
  if (settings.view !== 'chase' || e.button !== 0) return;
  orbit.id = e.pointerId;
  view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove', (e) => {
  if (orbit.id !== e.pointerId) return;
  orbit.yaw -= e.movementX * 0.012;
  orbit.yaw = Math.atan2(Math.sin(orbit.yaw), Math.cos(orbit.yaw));
  orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + e.movementY * 0.012, -1.97, 1.04);
});
view.addEventListener('lostpointercapture', () => {
  orbit.id = null;
});

const cameraOffset = new THREE.Vector3(),
  cameraEuler = new THREE.Euler();
function cameraPose() {
  // the drone's own camera (used for FPV view and for framing scores)
  const offset = cameraOffset.set(0, 0.02, -0.1).applyQuaternion(drone.quat);
  fpvCam.position.copy(drone.pos).add(offset);
  if (drone.isAcro) {
    tmpQ.setFromAxisAngle(X_AXIS, settings.uptilt * DEG);
    fpvCam.quaternion.copy(drone.quat).multiply(tmpQ);
  } else {
    // Neo 2 gimbal: horizon stays level, the wheel tilts the camera
    fpvCam.quaternion.setFromEuler(
      cameraEuler.set(drone.tiltPitch + game.compPitch, game.camYaw, drone.tiltRoll + game.compRoll, 'YXZ'),
    );
    if (drone.trick?.kind === 'flip') fpvCam.quaternion.multiply(turn(drone));
  }
  const vib = settings.handling.vibration * DEG * drone.throttleOut;
  if (vib) fpvCam.rotateX(vib * Math.sin(game.simTime * 157));
  fpvCam.updateMatrixWorld();
}
// The nearest distance a camera draws. The smaller it is, the worse far
// surfaces can be told apart (at 90 m: 1 cm with 0.05, 1.5 mm with 0.35), and
// thin details on far buildings start to flicker. So it is only that small
// when something really is close to the lens.
const NEAR = [
  [0.35, 1.1],
  [0.16, 0.5],
]; // [distance, free room needed around the camera]
const gapToDrone = new THREE.Vector3();
function clearView(cam) {
  const p = cam.position;
  const room = cam === fpvCam ? Infinity : gapToDrone.subVectors(p, drone.pos).length() - 0.25;
  let near = 0.05;
  for (const [n, free] of NEAR) {
    const need = cam.near >= n ? free : free * 1.25; // no switching to and fro
    if (p.y - world.ground(p.x, p.z, p.y) > need && room > need && !world.collides(p, need)) {
      near = n;
      break;
    }
  }
  if (cam.near === near) return cam;
  cam.near = near;
  cam.updateProjectionMatrix();
  return cam;
}
function updateCameras(dt) {
  return clearView(placeCameras(dt));
}
function placeCameras(dt) {
  cameraPose();
  if (settings.view === 'fpv') {
    chaseYaw = null;
    droneMesh.visible = false;
    return fpvCam;
  }
  droneMesh.visible = true;
  if (settings.view === 'ground') {
    chaseYaw = null;
    return observer.update(
      drone.pos,
      chaseCam.aspect,
      settings.groundFov,
      settings.groundTrack,
      mission.id === 'nose' ? 4 : -8,
    );
  }
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(drone.quat);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(drone.quat);
  if (chaseYaw === null) chaseYaw = drone.yaw;
  if (up.y > 0.06 && Math.hypot(fwd.x, fwd.z) > 0.25) {
    const delta = Math.atan2(-fwd.x, -fwd.z) - chaseYaw;
    chaseYaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 9));
  }
  if (orbit.id === null) {
    orbit.yaw *= Math.exp(-dt * 9);
    orbit.pitch *= Math.exp(-dt * 9);
  }
  const yaw = chaseYaw + orbit.yaw,
    elev = 0.48 - 0.36 * (chaseLow += ((world.wonder?.inside ? 1 : 0) - chaseLow) * (1 - Math.exp(-dt * 0.9))) + orbit.pitch;
  orbit.zoom += ((orbit.id === null ? 0 : 1) - orbit.zoom) * (1 - Math.exp(-dt * 14));
  const radius = 1.84 - 0.58 * orbit.zoom;
  const range = Math.cos(elev) * radius;
  chaseCam.position.set(Math.sin(yaw) * range, Math.sin(elev) * radius, Math.cos(yaw) * range).add(drone.pos);
  chaseCam.position.y = Math.max(world.ground(chaseCam.position.x, chaseCam.position.z, chaseCam.position.y) + 0.15, chaseCam.position.y);
  // Keep the camera out of rocks, buildings and containers by pulling it in
  // toward the drone. Thin things (gates, wires, poles, fences) are ignored
  // so flying through a gate doesn't make the camera jump, and the pull is
  // smoothed: in quickly, back out slowly.
  const toCam = chaseCam.position.clone().sub(drone.pos);
  let free = 1;
  for (let k = 1; k <= 8; k++) {
    if (bulky(drone.pos.clone().addScaledVector(toCam, k / 8), 0.12)) {
      free = Math.max(0.15, (k - 1) / 8);
      break;
    }
  }
  camFree += (free - camFree) * (1 - Math.exp(-dt * (free < camFree ? 18 : 4)));
  chaseCam.position.copy(drone.pos).addScaledVector(toCam, camFree);
  chaseCam.lookAt(drone.pos.x, drone.pos.y + 0.24 * (1 - orbit.zoom), drone.pos.z);
  return chaseCam;
}

// Large solid objects only (for the chase camera).
let camFree = 1;
let chaseLow = 0; // behind the open door it looks up at the sky
function bulky(p, r) {
  if (world.bulky?.(p, r)) return true;
  for (const b of world.boxes) {
    if (Math.min(b.max.x - b.min.x, b.max.z - b.min.z) < 0.5) continue;
    if (p.x > b.min.x - r && p.x < b.max.x + r && p.y > b.min.y - r && p.y < b.max.y + r && p.z > b.min.z - r && p.z < b.max.z + r)
      return true;
  }
  for (const c of world.cylinders)
    if (c.r >= 0.5 && p.y > c.y0 - r && p.y < c.y1 + r && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < (c.r + r) ** 2) return true;
  for (const q of world.spheres)
    if (q.r >= 0.5 && (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 < (q.r + r) ** 2) return true;
  return false;
}

let acc = 0;
let last = performance.now();
let command = sticks;
const labUpdate = buildLab({
  s: settings,
  rc,
  input,
  save,
  mode: () => drone.mode,
  refresh(restart, test) {
    video.resize();
    controls.reset();
    applyAcro();
    for (const id of ['fov', 'rate', 'expo', 'uptilt', 'twr', 'sportMul', 'deadzone']) {
      const el = $(id);
      el.value = settings[id];
      const value = Number(el.value);
      $(id + 'V').textContent =
        id === 'deadzone'
          ? (value * 100).toFixed(1) + '%'
          : value + ({ rate: '°/s', fov: '°', uptilt: '°', sportMul: '×' }[id] || '');
    }
    if (restart) {
      setMode(settings.mode);
      setTask(test ? 'free' : settings.task);
    }
    if (test) {
      panel.classList.remove('open');
      updatePause(0);
    }
    save();
    syncPanel();
  },
});
// Move the drone to where it is at the exact moment of this picture, a few
// milliseconds before or after the last physics step. Returns the undo.
const leadPos = new THREE.Vector3(),
  leadQuat = new THREE.Quaternion(),
  leadTurn = new THREE.Quaternion(),
  leadAxis = new THREE.Vector3();
function lead(t) {
  if (!drone.armed || drone.onGround || isPaused()) return () => {};
  leadPos.copy(drone.pos);
  leadQuat.copy(drone.quat);
  const yaw = game.camYaw;
  drone.pos.addScaledVector(drone.vel, t);
  if (drone.isAcro) {
    const rate = drone.rates.length();
    if (rate > 0)
      drone.quat.multiply(leadTurn.setFromAxisAngle(leadAxis.copy(drone.rates).divideScalar(rate), rate * t));
  } else game.camYaw += drone.motion.spin * t;
  return () => {
    drone.pos.copy(leadPos);
    drone.quat.copy(leadQuat);
    game.camYaw = yaw;
  };
}

// The HUD text is rebuilt every frame but rarely changes. Touch the page only
// when it did, otherwise the browser lays the HUD out again every frame.
function buffered(el) {
  const html = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  let shown = null,
    next = html.get.call(el);
  Object.defineProperty(el, 'innerHTML', { get: () => next, set: (v) => (next = v) });
  return () => {
    if (next !== shown) html.set.call(el, (shown = next));
  };
}
const flushHud = ['djiTop', 'telem', 'osd', 'rc', 'task', 'center', 'mark'].map((k) => buffered(hud[k]));
let mapTick = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (duo.driving) {
    // the other person flies; here is only the car
    const cam = duo.drive(dt, chaseCam);
    view.style.cursor = '';
    world.update(dt, now / 1000, cam);
    world.grass.update(cam);
    quality.watch(dt);
    video.pipe.eager = true;
    video.draw(scene, cam, now);
    requestAnimationFrame(frame);
    return;
  }
  command = input.read();
  calibrationStep();
  if (motion.live && !drone.isAcro && !isPaused()) {
    // the camera looks where the controller points; the dial tilts it further
    // only before take-off and while returning or landing
    if (drone.armed && !drone.onGround && !drone.landing && !returning()) motion.look = 0;
    game.destination = THREE.MathUtils.clamp(pointing(motion, settings.motionSens) + motion.look, -90, 70) * DEG;
    if (game.autoClimb) {
      if (drone.armed && drone.pos.y - drone.rest < 1.2 && Math.abs(command.throttle) < 0.2) {
        command = { ...command, throttle: 0.5, pitch: 0, roll: 0, yaw: 0 };
      } else game.autoClimb = false;
    }
  }
  sticks = command;
  labUpdate(now, command, dt);
  buttonUpdate(now);
  updatePause(dt);
  if (game.crash && !game.pause.size) crashGestures(dt);

  if (!isPaused()) {
    // Nearest whole number of steps, so a steady screen gets the same number
    // of steps every frame. The rest (at most half a step) is added in lead().
    acc += dt;
    for (let n = Math.round(acc / STEP); n > 0 && !isPaused(); n--) {
      physicsStep(STEP);
      acc -= STEP;
    }
  } else {
    acc = 0;
    controls.reset();
    if (drone.isAcro && !drone.acro.centerHover && input.source !== 'keyboard') {
      controls.filtered.throttle = -1;
      controls.last = { ...controls.last, throttle: -1 };
    }
  }

  const back = lead(acc);
  if (duo.on) {
    duo.step(dt); // the race goes on for the other one, paused here or not
    world.race.lead(duo.acc);
  } else if (!isPaused()) world.race.lead(acc);
  droneMesh.position.copy(drone.pos);
  droneMesh.quaternion.copy(drone.quat);
  droneMesh.userData.update(drone.armed, drone.throttleOut, game.simTime);

  const cam = updateCameras(dt);
  $('orientation').hidden =
    settings.view === 'fpv' || !settings.showHud || (mission.id === 'nose' && !settings.noseHints);
  const info = $('groundInfo');
  info.hidden = settings.view !== 'ground' || !settings.showHud;
  if (!info.hidden) {
    const c = observer.camera;
    const v = groundScreen.copy(drone.pos).project(c);
    const missing = v.z > 1 || v.z < -1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
    info.textContent =
      'From ground · ' +
      c.position.distanceTo(drone.pos).toFixed(1) +
      ' m · ' +
      c.fov +
      '°' +
      (missing ? ' · out of view, zoom out or turn tracking on' : settings.groundTrack ? ' · tracking' : ' · fixed direction');
  }
  world.kid?.update(isPaused() ? 0 : dt, drone);
  world.yard?.update(isPaused() ? 0 : dt, drone);
  world.wonder?.update(isPaused() ? 0 : dt, drone, cam, renderer, world, settings.sound);
  world.cavern?.update(isPaused() ? 0 : dt, drone, cam, world, settings.sound);
  world.autos?.update(dt, drone, cam, renderer, scene, { level: quality.level, card: settings.showHud });
  if (duo.on) duo.film(cam);
  view.style.cursor = settings.view === 'chase' ? (orbit.id === null ? 'grab' : 'grabbing') : '';
  world.update(dt, now / 1000, cam);
  world.grass.update(cam);
  quality.watch(dt);
  updateHud(cam);
  updateSound();
  guide(drone, now, controls, game.simTime);
  if (assist.phase || remoteLive() || capture.video || capture.recording) {
    hud.rc.innerHTML += '<br>' + [assist.phase, capture.label].filter(Boolean).join(' · ');
  }
  for (const flush of flushHud) flush();
  video.pipe.eager = world.race.near(cam.position, 90); // car shadows must keep up with the cars
  if (video.draw(scene, cam, now)) capture.afterDraw();
  back();

  if (panel.classList.contains('open')) {
    const r = rc.raw;
    $('rcraw').textContent = rc.connected
      ? `Raw: left X ${r.lx}, left Y ${r.ly}, right X ${r.rx}, right Y ${r.ry}, wheel ${r.wheel} (centre 0, full ±660)`
      : '';
  }
  requestAnimationFrame(frame);
}

world.nature.build(scene);
surfaceAll(scene);
mergeStill(scene);
const quality = new Quality({
  resting: () => (duo.driving ? Math.abs(duo.driver.v) < 1 : isPaused() || !drone.armed || drone.onGround),
  world,
  video,
  bake: (size) => {
    world.nature.pose();
    bakeField(renderer, scene, size);
  },
  onChange: (label) => ($('qualityNow').textContent = label),
});
segment('qualitySeg', (v) => {
  settings.quality = v;
  quality.choose(v);
  syncPanel();
  save();
});
quality.choose(settings.quality);
world.nature.update(fpvCam);
video.pipe.warm(scene, [fpvCam, chaseCam]);
quality.probe(scene, fpvCam);
document.getElementById('loading').remove();

duo = new Duo({
  world,
  drone,
  rc,
  input,
  settings,
  save,
  flash,
  place: PLACE,
  goTo,
  ownReach,
  pace: paceCars,
  setSpeed: setRaceSpeed,
  droneMesh: () => droneMesh,
  map: () => minimap,
  resetVideo: () => {
    video.reset();
    video.resize(); // puts the lens back
  },
  toPad: resetToPad,
  toFree: () => setTask('free'),
  closePanel: () => panel.classList.remove('open'),
});
resetToPad();
setTask(settings.task);
paceCars();
syncPanel();
if (!localStorage.getItem('neoSimSeenPanel')) {
  panel.classList.add('open');
  localStorage.setItem('neoSimSeenPanel', '1');
}
requestAnimationFrame(frame);

// keep keyboard focus off buttons so Space / arrows always fly the drone
addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button');
  if (b) b.blur();
});

// for debugging and tests in the console
window.sim = {
  duo,
  drone,
  world,
  rc,
  input,
  game,
  settings,
  missions,
  observer,
  setView,
  get mission() {
    return mission;
  },
  setTask,
  setMode,
  rewind,
  resetToPad,
  physicsStep,
  updateCameras,
  setCommand: (c) => (command = c),
  history,
  trail,
  isPaused,
  quality,
  video,
  renderer,
};
