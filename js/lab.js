import { defaults, curve, clamp } from './handling.js';
import { keys, shape, optics } from './controls.js';
import { bench, metrics, fit } from './bench.js';

const groups = {
  'Stick curves · DJI': [
    ['pitch', 'Pitch expo', 0, 0.85, 0.01],
    ['roll', 'Roll expo', 0, 0.85, 0.01],
    ['yaw', 'Yaw expo', 0, 0.85, 0.01],
    ['throttle', 'Climb expo', 0, 0.85, 0.01],
    ['wheel', 'Wheel expo', 0, 0.85, 0.01],
  ],
  'Airframe and braking · DJI': [
    ['accel', 'Acceleration ×', 0.4, 1.4, 0.01],
    ['brake', 'Release braking', 0.4, 1.3, 0.01],
    ['reverse', 'Reverse braking', 0.4, 1.4, 0.01],
    ['jerk', 'Jerk m/s³', 20, 120, 1],
    ['attitude', 'Tilt response ms', 30, 150, 5],
    ['lift', 'Climb response', 0.5, 1.3, 0.05],
    ['yawMax', 'S turn rate °/s', 60, 240, 1],
    ['yawAccel', 'Turn accel. °/s²', 100, 1500, 10],
    ['yawBrake', 'Turn braking °/s²', 100, 1800, 10],
    ['guide', 'Heading, speed and release prediction lines'],
  ],
  'Manual flight · A / M': [
    ['pitchRate', 'M pitch rate ×', 0.2, 1.5, 0.05],
    ['rollRate', 'M roll rate ×', 0.2, 1.5, 0.05],
    ['yawRate', 'Yaw rate ×', 0.2, 1.5, 0.05],
    ['pitchTrim', 'Pitch expo trim', -0.45, 0.45, 0.01],
    ['rollTrim', 'Roll expo trim', -0.45, 0.45, 0.01],
    ['yawTrim', 'Yaw expo trim', -0.45, 0.45, 0.01],
    ['fpvThrottle', 'Throttle expo', 0, 0.8, 0.01],
    ['wash', 'Prop wash', 0, 0.2, 0.01],
  ],
  'Wind and thrust · shared': [
    ['wind', 'Base wind m/s', 0, 15, 0.5],
    ['direction', 'Blows towards ° (N = 0)', 0, 360, 5],
    ['gust', 'Gusts m/s', 0, 6, 0.25],
    ['drag', 'Drag ×', 0.4, 2, 0.05],
    ['motor', 'Motor response ms', 10, 90, 5],
    ['ground', 'Ground effect', 0, 0.1, 0.005],
  ],
  'Input and video · added delay': [
    ['filter', 'Input smoothing ms', 0, 100, 1],
    ['control', 'Control delay ms', 0, 100, 1],
    ['video', 'Video delay ms', 0, 200, 1],
    ['jitter', 'Delay jitter ms', 0, 30, 1],
    ['fps', 'Video frame limit', { 0: 'Unlimited', 30: '30 FPS', 60: '60 FPS', 120: '120 FPS' }],
  ],
  'Camera and sound': [
    ['axis', 'FOV measured', { diagonal: 'Diagonal', horizontal: 'Horizontal', vertical: 'Vertical' }],
    ['aspect', 'Aspect ratio', { auto: 'Full window', wide: '16 : 9', classic: '4 : 3' }],
    ['gSpeed', 'Gimbal speed °/s', 15, 120, 5],
    ['gSmooth', 'Gimbal smoothing ms', 0, 250, 5],
    ['gFollow', 'Yaw follow ms', 0, 180, 5],
    ['compensation', 'Roll compensation limit °', 0, 60, 1],
    ['exposure', 'Exposure ×', 0.6, 1.5, 0.05],
    ['vibration', 'Camera shake °', 0, 0.6, 0.01],
    ['lens', 'Edge distortion', -0.1, 0.1, 0.01],
    ['soundView', 'Sound position', { auto: 'Follow view (first person = onboard)', aboard: 'Onboard', outside: 'Outside', phone: 'At the phone (fades with distance)' }],
    ['windAudio', 'Wind noise', 0, 1, 0.05],
  ],
};
const profiles = {
  'Neo 2 · S': ['S', {}, 100],
  'Smooth filming': ['N', { pitch: 0.4, roll: 0.4, yaw: 0.5, gSmooth: 165, yawAccel: 300 }, 100],
  'High-speed challenge 1.5×': ['S', { brake: 1 }, 100, 1.5],
  'FPV beginner': ['A', { axis: 'vertical', fpvThrottle: 0.25 }, 78],
  'FPV Acro': ['M', { axis: 'vertical', filter: 0 }, 90],
};
const $ = (id) => document.getElementById(id);
const labels = ['Pitch', 'Roll', 'Yaw', 'Climb', 'Wheel'];
const colors = ['#56ddac', '#75bfff', '#ffbe68', '#d692ff', '#f27b86'];
const physical = ['lx', 'ly', 'rx', 'ry', 'wheel'];
export function buildLab({ s, rc, input, save, refresh, mode }) {
  const lab = $('lab'),
    h = s.handling;
  lab.innerHTML = `<summary>Flight handling lab <small>ENGINE 2.0</small></summary>
 <div class="note">Handling values and field of view are estimates. Changes apply immediately; switching presets restarts the exercise. Save first to keep your current settings.</div>
 <div class="row"><select id="profiles" aria-label="Profile"></select><button id="loadPreset">Apply</button><button id="storePreset">Save as</button></div>
 <div class="row"><button id="testFlight" class="primary">Test flight</button><button id="restoreLab">Restore S defaults</button></div>
 <div id="labStatus" role="status"></div>
 <details><summary>Remote calibration and diagnostics</summary>
 <p class="note">Let go of both sticks and the wheel for the 1-second sample. Then, when prompted, move both sticks around their full range twice and turn the wheel to both ends. Deadzones are percentages and override the shared setting.</p>
 <button id="calibrate">Start calibration</button> <button id="resetCal">Clear calibration</button>
 <p id="calStatus"></p><table><thead><tr><th>Axis</th><th>Raw</th><th>Calibrated</th><th>After curve</th><th>Deadzone</th></tr></thead>
 <tbody>${keys.map((k, i) => `<tr><td>${labels[i]}</td><td id="raw${k}"></td><td id="in${k}"></td><td id="out${k}"></td><td><input type="number" aria-label="${labels[i]} deadzone" id="dz${k}" min="0" max="20" step=".1"></td></tr>`).join('')}</tbody></table><div class="note" id="timing"></div></details>
 ${Object.entries(groups)
   .map(
     ([name, rows], i) => `<details><summary>${name} <span class="changed-count" id="chg-${i}"></span></summary>
 <div class="row"><button class="group-reset" data-group="${i}">Restore this group’s defaults</button></div>
 ${i === 0 ? '<canvas id="curves" width="600" height="240"></canvas>' : ''}
 ${i === 1 ? '<p class="note">White line: heading. Yellow line: current speed. Cyan line: estimated path if you centre the sticks now. The prediction ignores collisions.</p>' : ''}
 ${i === 2 ? '<p class="note">Multipliers and trims apply to the base A/M rate and expo set in this panel. Yaw in A is limited to 200°/s.</p>' : ''}
 ${i === 4 ? '<p class="note">Added on top of your device’s own delay. Only the flight picture is delayed; the flight data stays live.</p>' : ''}
 ${i === 5 ? '<div id="angles" class="note"></div><div class="row"><button id="phone">Phone 16:9</button><button id="wide">FPV wide</button></div>' : ''}
 ${rows
   .map(
     ([k, label, min, max, step], j) =>
       `<div class="row"><label for="lab-${k}" style="color:${i === 0 ? colors[j] : 'inherit'}">${label}</label>${
         min == null
           ? `<input type="checkbox" id="lab-${k}">`
           : typeof min === 'object'
             ? `<select id="lab-${k}">${Object.entries(min)
                 .map(([v, x]) => `<option value="${v}">${x}</option>`)
                 .join('')}</select>`
             : `<input type="range" min="${min}" max="${max}" step="${step}" id="lab-${k}"><output id="val-${k}"></output>`
       }</div>`,
   )
   .join('')}</details>`,
   )
   .join('')}
 <details><summary>Compare with a real drone · S 1×, no wind</summary>
 <p class="note">All handling values are currently estimates. Measure a real Neo 2 as described below, fill in the “Measured” column and press “Fit values” to bring the simulator closer to the real drone. You do not need every item; it adjusts the ones you fill in.</p>
 <ol class="note measure-steps">
  <li><b>Preparation</b>: find an open place with no wind (or a light breeze), S mode, about 10 m high. Record the screen in DJI Fly (or film it with another phone), then step through the frames to read speed and time.</li>
  <li><b>Speed at 1 s / 2 s</b>: from a still hover, push the right stick fully forward in one go and note the horizontal speed (H.S) DJI Fly shows at 1 and 2 seconds.</li>
  <li><b>Stopping distance / time</b>: fly at full stick for over 6 seconds to reach top speed, then let go. Measure the seconds and metres from release until the speed drops below 0.2 m/s (use the map or ground markers such as pitch lines).</li>
  <li><b>Half-stick speed</b>: hold the right stick halfway until the speed settles, then note it.</li>
  <li><b>180° turn</b>: from a hover, push the left stick fully right and time how long the nose takes to turn half a circle.</li>
  <li><b>Climb / descent at 0.5 s</b>: from a hover, push the left stick fully up and note the vertical speed (V.S) at 0.5 seconds. Centre it for 1 second, then pull fully down and measure again.</li>
  <li><b>60° camera tilt</b>: with the gimbal level, turn the wheel all the way and time the camera going from 0° to -60°.</li>
 </ol>
 <p class="note">Averaging 2–3 measurements is more accurate. The simulated test always uses S 1×, no wind and calibrated input, without video delay.</p>
 <table><thead><tr><th>Test</th><th>Simulated</th><th>Measured</th><th>Difference</th></tr></thead><tbody>${Object.entries(
   metrics,
 )
   .map(
     ([k, v]) =>
       `<tr><td>${v}</td><td id="m-${k}"></td><td><input type="number" min="0" step=".01" aria-label="${v}" id="t-${k}"></td><td id="d-${k}"></td></tr>`,
   )
   .join('')}</tbody></table>
 <div class="row"><button id="measure">Measure again</button><button id="fit">Fit values</button><button id="undoFit">Undo</button><button id="csv">Export curves</button></div><p id="fitStatus"></p>
 <p class="note">Field of view and end-to-end delay are measured separately. Below, horizontal field of view is worked out from a reference object on one level plane; delay is the real drone minus this computer.</p><div class="row">Full picture width <input type="number" min=".01" id="widthM" aria-label="Full width in metres"> m · distance <input type="number" min=".01" id="distM" aria-label="Distance in metres"> m</div>
 <div class="row">Real drone <input type="number" min="0" id="remoteMs" aria-label="Real drone in milliseconds"> ms · this computer <input type="number" id="localMs" min="0" aria-label="This computer in milliseconds"> ms</div>
 <button id="applyOptics">Work out field of view and added video delay</button><p id="opticsStatus"></p>
 <textarea id="memo" placeholder="Notes from real measurements"></textarea></details>`;
  const rows = Object.values(groups).flat();
  function draw() {
    const ctx = $('curves').getContext('2d');
    ctx.clearRect(0, 0, 600, 240);
    keys.forEach((k, i) => {
      ctx.strokeStyle = colors[i];
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= 600; x += 3) ctx.lineTo(x, 238 - 236 * curve(x / 600, h[k]));
      ctx.stroke();
    });
    const a = optics(
      s.fov,
      h.axis,
      h.aspect === 'wide' ? 16 / 9 : h.aspect === 'classic' ? 4 / 3 : innerWidth / innerHeight,
    );
    $('angles').textContent =
      'Horizontal ' +
      a.horizontal.toFixed(1) +
      '° · vertical ' +
      a.vertical.toFixed(1) +
      '° · diagonal ' +
      a.diagonal.toFixed(1) +
      '°';
  }
  function sync() {
    for (const [k] of rows) {
      const el = $('lab-' + k);
      if (el.type === 'checkbox') el.checked = h[k];
      else el.value = h[k];
      if ($('val-' + k)) $('val-' + k).textContent = h[k];
    }
    markChanged();
    keys.forEach(
      (k) => ($('dz' + k).value = +((s.zones?.[k] ?? (k === 'wheel' ? 0.02 : s.deadzone)) * 100).toFixed(1)),
    );
    draw();
  }
  // Highlight parameters that differ from the default and count them per
  // group, so it is easy to see (and undo) what has been changed.
  function markChanged() {
    Object.values(groups).forEach((groupRows, i) => {
      let n = 0;
      for (const [k] of groupRows) {
        const changed = h[k] !== defaults[k];
        if (changed) n++;
        $('lab-' + k).closest('.row').classList.toggle('changed', changed);
      }
      $('chg-' + i).textContent = n ? `${n} changed` : '';
    });
  }
  lab.querySelectorAll('.group-reset').forEach((b) => {
    b.onclick = () => {
      const [name, groupRows] = Object.entries(groups)[+b.dataset.group];
      for (const [k] of groupRows) h[k] = defaults[k];
      sync();
      save();
      refresh(false);
      $('labStatus').textContent = 'Restored “' + name + '”';
    };
  });
  for (const [k] of rows)
    $('lab-' + k).oninput = (e) => {
      const el = e.target;
      h[k] = el.type === 'checkbox' ? el.checked : typeof defaults[k] === 'number' ? +el.value : el.value;
      if ($('val-' + k)) $('val-' + k).textContent = h[k];
      markChanged();
      save();
      draw();
      refresh(false);
    };
  const files = JSON.parse(localStorage.getItem('neo2Profiles') || '[]');
  function list() {
    $('profiles').replaceChildren(
      ...[...Object.keys(profiles), ...files.map((x) => 'My profile · ' + x.name)].map((x, i) => new Option(x, i)),
    );
  }
  list();
  const fields = [
    'mode',
    'fov',
    'rate',
    'expo',
    'twr',
    'centerHover',
    'uptilt',
    'sportMul',
    'stickMode',
    'invert',
    'zones',
    'range',
    'rcCenter',
    'deadzone',
    'sound',
  ];
  $('storePreset').onclick = () => {
    const name = prompt('Profile name', 'My handling ' + (files.length + 1))?.trim();
    if (!name) return;
    const file = structuredClone({ name, h, settings: Object.fromEntries(fields.map((k) => [k, s[k]])) });
    files.push(file);
    localStorage.setItem('neo2Profiles', JSON.stringify(files));
    list();
    $('profiles').selectedIndex = $('profiles').length - 1;
    $('labStatus').textContent = 'Saved ' + name;
  };
  function load(i) {
    const preset = Object.values(profiles)[i];
    if (preset) {
      const [m, params, fov, mul = 1] = preset;
      Object.assign(h, defaults, params);
      Object.assign(s, {
        mode: m,
        fov,
        sportMul: mul,
        rate: 500,
        expo: 0.45,
        twr: 3.5,
        centerHover: true,
        uptilt: m === 'A' ? 10 : 20,
      });
    } else {
      const file = files[i - Object.keys(profiles).length];
      Object.assign(s, structuredClone(file.settings));
      Object.assign(h, defaults, file.h);
    }
    before = null;
    sync();
    refresh(true);
    $('labStatus').textContent = 'Applied ' + $('profiles').selectedOptions[0].text;
  }
  $('restoreLab').onclick = () => {
    $('profiles').selectedIndex = 0;
    load(0);
  };
  $('loadPreset').onclick = () => load($('profiles').selectedIndex);
  $('testFlight').onclick = () => refresh(true, true);
  $('phone').onclick = () => {
    h.aspect = 'wide';
    h.axis = 'diagonal';
    s.fov = 100;
    sync();
    refresh(false);
  };
  $('wide').onclick = () => {
    h.aspect = 'classic';
    h.axis = 'vertical';
    s.fov = 90;
    sync();
    refresh(false);
  };
  $('lab-axis').addEventListener('change', draw);
  $('fov').addEventListener('input', draw);
  $('deadzone').addEventListener('input', () => {
    delete s.zones;
    sync();
    save();
  });
  addEventListener('resize', draw);
  keys.forEach(
    (k) =>
      ($('dz' + k).onchange = (e) => {
        s.zones ??= {};
        s.zones[k] = clamp(+e.target.value, 0, 20) / 100;
        sync();
        save();
      }),
  );
  let samples = null,
    range = null,
    started = 0,
    packet = -1;
  const status = $('calStatus');
  $('resetCal').onclick = () => {
    samples = range = null;
    delete s.range;
    delete s.zones;
    s.rcCenter = { lx: 0, ly: 0, rx: 0, ry: 0, wheel: 0 };
    sync();
    save();
    status.textContent = 'Cleared';
    $('calibrate').textContent = 'Start calibration';
  };
  $('calibrate').onclick = () => {
    if (!rc.live) {
      status.textContent = 'Connect the remote first';
      return;
    }
    if (!range) {
      samples = [];
      started = performance.now();
      status.textContent = 'Let go of the sticks and wheel…';
      return;
    }
    if (physical.some((k) => range[k].min > -0.5 || range[k].max < 0.5)) {
      status.textContent = 'Not enough travel. Move both sticks and the wheel to both ends.';
      return;
    }
    s.range = range;
    s.zones = {};
    const names = s.stickMode === 2 ? ['ry', 'rx', 'lx', 'ly', 'wheel'] : ['ly', 'rx', 'lx', 'ry', 'wheel'];
    keys.forEach((k, i) => {
      const axis = names[i],
        avg = samples.reduce((n, a) => n + a[axis], 0) / samples.length;
      s.rcCenter[axis] = avg;
      s.range[axis].noise = Math.max(...samples.map((a) => Math.abs(a[axis] - avg)));
      s.zones[k] = Math.min(0.2, 0.012 + s.range[axis].noise);
    });
    status.textContent = 'Calibration complete. Centre jitter and travel saved.';
    samples = range = null;
    $('calibrate').textContent = 'Start calibration';
    sync();
    save();
  };
  function sample(now) {
    if (!samples) return;
    if (!rc.live || !$('panel').classList.contains('open')) {
      samples = range = null;
      status.textContent = 'Calibration cancelled';
      $('calibrate').textContent = 'Start calibration';
      return;
    }
    if (packet === rc.packetCount) return;
    packet = rc.packetCount;
    const a = rc.axes;
    if (range) {
      physical.forEach((k) => {
        range[k].min = Math.min(range[k].min, a[k]);
        range[k].max = Math.max(range[k].max, a[k]);
      });
      status.textContent =
        'Circle both sticks twice, then turn the wheel · ' +
        physical.map((k) => k + ' ' + Math.round((range[k].max - range[k].min) * 50) + '%').join(' ');
      return;
    }
    if (physical.some((k) => Math.abs(a[k]) > 0.12)) {
      samples = null;
      status.textContent = 'Centre sampling failed. Let go and try again.';
      return;
    }
    samples.push(a);
    if (now - started > 1000 && samples.length >= 8) {
      range = Object.fromEntries(physical.map((k) => [k, { min: 0, max: 0 }]));
      $('calibrate').textContent = 'Finish calibration';
    }
  }
  let before;
  const targets = () =>
    Object.fromEntries(
      Object.keys(metrics)
        .map((k) => [k, +$('t-' + k).value])
        .filter(([, v]) => Number.isFinite(v) && v > 0),
    );
  function measure() {
    const { out, trace } = bench(h),
      goals = targets();
    for (const k in metrics) {
      $('m-' + k).textContent = out[k]?.toFixed(2) ?? '—';
      $('d-' + k).textContent = goals[k] && out[k] ? (out[k] - goals[k]).toFixed(2) : '—';
    }
    s.targets = goals;
    save();
    return trace;
  }
  $('measure').onclick = measure;
  $('measure').closest('details').ontoggle = (e) => {
    if (e.target.open) measure();
  };
  $('applyOptics').onclick = () => {
    const w = +$('widthM').value,
      d = +$('distM').value,
      remote = $('remoteMs').value,
      local = $('localMs').value;
    const report = [];
    if (w > 0 && d > 0) {
      const angle = Math.round((360 / Math.PI) * Math.atan(w / (2 * d)));
      if (angle >= 35 && angle <= 150) {
        s.fov = angle;
        h.axis = 'horizontal';
        report.push('Horizontal ' + angle + '°');
      } else report.push('Horizontal field of view is outside 35–150°');
    }
    if (remote && local && +remote >= 0 && +local >= 0) {
      h.video = clamp(Math.round(remote - local - h.control), 0, 200);
      report.push('After subtracting control delay, added ' + h.video + ' ms');
    }
    $('opticsStatus').textContent = report.join(' · ') || 'Enter one complete set of values';
    sync();
    refresh(false);
  };
  $('memo').value = s.memo || '';
  $('memo').onchange = (e) => {
    s.memo = e.target.value;
    save();
  };
  for (const k in metrics) {
    $('t-' + k).value = s.targets?.[k] ?? '';
    $('t-' + k).onchange = measure;
  }
  $('fit').onclick = () => {
    if (!Object.keys(targets()).length) {
      $('fitStatus').textContent = 'Fill in at least one positive value first.';
      return;
    }
    before = { ...h };
    Object.assign(h, fit(h, targets()));
    measure();
    sync();
    refresh(false);
    $('fitStatus').textContent =
      'Fitted values applied · acceleration ' +
      h.accel +
      ' / release ' +
      h.brake +
      ' / pitch expo ' +
      h.pitch +
      ' / turn ' +
      h.yawMax +
      '°/s · climb ' +
      h.lift +
      ' · gimbal ' +
      h.gSpeed +
      '°/s';
  };
  $('undoFit').onclick = () => {
    if (before) {
      Object.assign(h, before);
      before = null;
      measure();
      sync();
      refresh(false);
      $('fitStatus').textContent = 'Undone';
    }
  };
  $('csv').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([
        'time_s,speed_mps\n' +
          measure()
            .map((r) => r.map((x) => x.toFixed(4)).join(','))
            .join('\n'),
      ]),
    );
    a.download = 'neo2-s.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  sync();
  let next = 0;
  return (now, sticks, dt) => {
    sample(now);
    if (!lab.open || now < next || !$('panel').classList.contains('open')) return;
    next = now + 100;
    const fpv = ['A', 'M'].includes(mode()),
      out = shape(sticks, h, fpv);
    if (fpv) {
      for (const k of keys.slice(0, 3)) out[k] = curve(out[k], clamp(s.expo + h[k + 'Trim'], 0, 0.95));
      out.throttle = curve(out.throttle, h.fpvThrottle);
    }
    const fmt = (x) => Math.round(x * 100) + '%';
    const a = rc.live ? rc.axes : null;
    const raw = a
      ? {
          pitch: s.stickMode === 2 ? a.ry : a.ly,
          roll: a.rx,
          yaw: a.lx,
          throttle: s.stickMode === 2 ? a.ly : a.ry,
          wheel: a.wheel,
        }
      : input.raw || sticks;
    keys.forEach((k) => {
      $('raw' + k).textContent = fmt(raw[k]);
      $('in' + k).textContent = fmt(sticks[k]);
      $('out' + k).textContent = fmt(out[k]);
    });
    $('timing').textContent =
      input.source +
      ' · frame interval ' +
      Math.round(dt * 1000) +
      ' ms' +
      (rc.live
        ? ' · ' + rc.hz + ' Hz · last packet ' + Math.max(0, Math.round(now - rc.lastPacketAt)) + ' ms ago'
        : '') +
      (s.range
        ? ' · max centre offset ' +
          (100 * Math.max(...physical.map((k) => s.range[k]?.noise || 0))).toFixed(1) +
          '%'
        : '');
  };
}
