import { loadRemoteMap, actions, defaults, names, decode, RemoteButtons } from './remote-buttons.js';

export function remotePanel({ rc, motion, settings, save, dispatch, panel }) {
  const box = document.getElementById('buttonPanel');
  const $ = (id) => document.getElementById(id);
  const serial = new RemoteButtons(),
    padKeys = new RemoteButtons();
  let raw = null,
    latest = '',
    lastPad = '',
    next = 0;
  loadRemoteMap(settings);
  settings.padMaps ??= {};
  settings.syncSwitch ??= true;
  box.innerHTML = `<summary>Remote buttons and switch</summary>
 <div id="btnState" role="status"></div>
 <div id="keyLamps">${Object.keys(names)
   .map(
     (k) =>
       `<span id="btn-${k}">${k === 'rth' ? 'Brake' : k === 'fn' ? 'Fn' : k === 'camera' ? 'Switch' : 'Shutter'}</span>`,
   )
   .join('')}</div>
 <label><input id="syncSwitch" type="checkbox"> Follow the C/N/S switch on the remote</label>
 <div class="row"><label><input id="reverseSwitch" type="checkbox"> Swap C and S</label><button id="syncNow">Apply switch position</button></div>
 <div class="note">While this panel is open you can test the buttons without affecting the flight. The mode changes once the switch settles. From A/M, use “Apply switch position” to return to the DJI modes.</div>
 <div id="buttonRows"></div>
 <div class="row"><button id="resetKeys">Restore default buttons</button></div>
 <div class="note">A long press is 0.8 seconds. By default, the brake button brakes at once, and a long press simulates return to home. To take over, centre the sticks and push again, or press brake again. Return to home flies straight back to the H without avoiding obstacles. In A/M the brake button pauses instead.</div>
 <div class="note">By default the shutter button cycles through First person, Follow and From ground. To take pictures, set any button to “Shutter / record”. It captures the current simulated view without flight data or sound. Save recordings below after stopping; refreshing the page clears unsaved files. The power button keeps its normal function.</div>
 <div id="captures"></div>
 <details><summary>USB gamepad / FPV remote</summary><div class="note">With no DJI remote connected, press any gamepad button. Only buttons the browser reports can be assigned.</div><div id="padState"></div><div id="padRows"></div></details>`;
  function rows(el, labels, map) {
    el.replaceChildren();
    const row = document.createElement('div');
    row.className = 'bindingRow';
    row.innerHTML = '<span>Button</span><span>Press</span><span>Long press</span>';
    el.append(row);
    for (const [k, label] of Object.entries(labels)) {
      const r = document.createElement('div');
      r.className = 'bindingRow';
      const title = document.createElement('span');
      title.textContent = label;
      r.append(title);
      for (const suffix of ['', 'Hold']) {
        const id = k + suffix,
          select = document.createElement('select');
        select.setAttribute('aria-label', label + (suffix ? ' long press' : ' press'));
        for (const [v, t] of Object.entries(actions)) select.add(new Option(t, v));
        select.value = map[id] || 'off';
        select.onchange = () => {
          map[id] = select.value;
          save();
        };
        r.append(select);
      }
      el.append(r);
    }
  }
  rows($('buttonRows'), names, settings.remoteMap);
  $('resetKeys').onclick = () => {
    settings.remoteMap = { ...defaults };
    rows($('buttonRows'), names, settings.remoteMap);
    save();
  };
  for (const k of ['syncSwitch', 'reverseSwitch']) {
    $(k).checked = !!settings[k];
    $(k).onchange = () => {
      settings[k] = $(k).checked;
      save();
    };
  }
  const allowed = () => !panel.classList.contains('open') && !document.hidden && document.hasFocus();
  const active = () => rc.live && raw != null && performance.now() - rc.lastButtonsAt < 350;
  $('syncNow').onclick = () => {
    const m = active() && decode(raw, settings.reverseSwitch).mode;
    if (m) {
      dispatch('mode' + m, true);
      latest = 'Applied ' + m;
    }
  };
  const pressed = (keys) => Object.keys(keys).filter((k) => keys[k]);
  let pendingMode = null;
  rc.onButtons = (word, now) => {
    raw = word;
    const { keys, mode } = decode(word, settings.reverseSwitch);
    const list = pressed(keys);
    if (list.length) latest = 'Last button · ' + list.map((k) => names[k]).join(' + ');
    const enabled = allowed() && rc.live;
    const events = serial.feed(keys, mode, now, settings.remoteMap, enabled);
    // Remember a stable selector change while the settings panel is open.
    if (
      !enabled &&
      serial.mode === mode &&
      mode &&
      (panel.classList.contains('open') || !rc.live) &&
      mode !== lastMode
    )
      pendingMode = mode;
    if (serial.mode === mode) lastMode = mode;
    for (const action of events) {
      if (action.startsWith('selector')) {
        pendingMode = null;
        if (settings.syncSwitch) dispatch('mode' + mode, false, true);
      } else dispatch(action);
    }
  };
  let lastMode = null;
  const originalStatus = rc.onStatus;
  rc.onStatus = (status, e) => {
    raw = null;
    pendingMode = lastMode = null;
    latest = '';
    serial.reset();
    originalStatus(status, e);
  };
  function padTick() {
    const pad =
      !rc.live &&
      !rc.everLive &&
      !motion.everLive &&
      Array.from(navigator.getGamepads?.() || []).find((p) => p && p.buttons.length && p.axes.length >= 4);
    const key = pad ? pad.id + '-' + pad.buttons.length : '';
    if (key !== lastPad) {
      lastPad = key;
      padKeys.reset();
      $('padRows').replaceChildren();
      if (pad) {
        const labels = Object.fromEntries(pad.buttons.map((_, i) => ['B' + i, 'B' + i]));
        rows($('padRows'), labels, (settings.padMaps[key] ??= {}));
      }
    }
    if (!pad) {
      if ($('padState').textContent !== 'Not connected') $('padState').textContent = 'Not connected';
      return;
    }
    const keys = Object.fromEntries(pad.buttons.map((b, i) => ['B' + i, b.pressed]));
    if (box.open) $('padState').textContent = pad.id + ' · ' + (pressed(keys).join(' + ') || 'waiting');
    for (const action of padKeys.feed(keys, null, performance.now(), settings.padMaps[key], allowed()))
      dispatch(action);
  }
  return (now) => {
    padTick();
    if (pendingMode && allowed() && rc.live) {
      if (active() && settings.syncSwitch && decode(raw, settings.reverseSwitch).mode === pendingMode)
        dispatch('mode' + pendingMode, false, true);
      pendingMode = null;
    }
    if (!box.open || now < next) return;
    next = now + 60;
    const live = active(),
      data = decode(raw || 0, settings.reverseSwitch);
    $('syncNow').disabled = !live || !data.mode;
    $('btnState').textContent = live
      ? 'Switch ' + (data.mode || '—') + ' · 0x' + raw.toString(16).padStart(4, '0') + ' · ' + latest
      : rc.live
        ? 'Sticks connected, no button signal yet'
        : 'Connect the remote first';
    for (const k in names) $('btn-' + k).classList.toggle('pressed', live && data.keys[k]);
  };
}
