// Capture the rendered canvas locally, without desktop or microphone access.
export class Capture {
  constructor(canvas, flash) {
    this.canvas = canvas;
    this.flash = flash;
    this.video = false;
    this.pending = false;
  }
  get recording() {
    return this.recorder?.state === 'recording';
  }
  get label() {
    return this.recording
      ? '🔴 REC ' + Math.floor((performance.now() - this.start) / 1000) + ' s'
      : this.video
        ? 'Video'
        : 'Photo';
  }
  toggle() {
    if (this.recording) {
      this.flash('Press the shutter to stop recording first');
      return;
    }
    this.video = !this.video;
    this.flash('Switched to ' + this.label);
  }
  add(blob, ext) {
    if (!blob?.size) {
      this.flash('Capture failed, please try again');
      return;
    }
    const a = document.createElement('a'),
      row = document.createElement('div'),
      del = document.createElement('button');
    a.href = URL.createObjectURL(blob);
    a.download = 'Neo-' + Date.now() + '.' + ext;
    a.textContent = 'Save ' + ext.toUpperCase() + ' · ' + new Date().toLocaleTimeString();
    del.textContent = 'Remove';
    del.onclick = () => {
      URL.revokeObjectURL(a.href);
      row.remove();
    };
    row.className = 'row';
    row.append(a, del);
    document.getElementById('captures').prepend(row);
    this.flash('Captured · save it in Settings under “Remote buttons and switch”');
  }
  shutter() {
    if (!this.video) {
      this.pending = true;
      return;
    }
    if (this.recording) {
      this.recorder.stop();
      return;
    }
    let stream;
    try {
      stream = this.canvas.captureStream(30);
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const mime = recorder.mimeType || chunks[0]?.type || 'video/webm';
        this.add(new Blob(chunks, { type: mime }), mime.includes('mp4') ? 'mp4' : 'webm');
      };
      recorder.start(1000);
      this.start = performance.now();
      this.recorder = recorder;
      this.flash('Recording · press the shutter again to stop');
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      this.flash('Cannot record. Check that your browser supports canvas recording');
    }
  }
  afterDraw() {
    if (!this.pending) return;
    this.pending = false;
    this.canvas.toBlob((blob) => this.add(blob, 'png'));
  }
}
