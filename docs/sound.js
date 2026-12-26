// No network traffic, sound, or audio context before the visitor opts in.
(() => {
  "use strict";
  const player = document.querySelector(".player");
  const button = player.querySelector(".speaker");
  const status = player.querySelector(".audio-status");
  const label = player.querySelector(".sound-label");
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let context, volume, musicGain, bed, enabled = false, initialized = false;
  const samples = new Map();
  const loading = new Map();
  const playing = new Set();
  let failureTimer, slash;
  const musicLevel = .25;

  function reflect() {
    button.setAttribute("aria-pressed", String(enabled));
    button.title = enabled ? "Mute sound" : "Enable sound";
    label.textContent = enabled ? "Sound on" : "Sound off";
  }

  function unavailable() {
    if (!enabled) return;
    clearTimeout(failureTimer);
    status.textContent = "Audio unavailable";
    failureTimer = setTimeout(() => {status.textContent = "";}, 3000);
  }

  async function decode(name, url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Audio could not be loaded.");
    let buffer = await context.decodeAudioData(await response.arrayBuffer());
    // The two channels of this very quiet shimmer have opposite polarity.
    if (name === "glint") {
      const mono = context.createBuffer(1, buffer.length, buffer.sampleRate);
      mono.copyToChannel(buffer.getChannelData(0), 0);
      buffer = mono;
    }
    samples.set(name,buffer);
  }

  async function prepare() {
    if (!context) {
      context = new AudioEngine();
      volume = context.createGain();
      volume.gain.value = 0;
      volume.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = musicLevel;
      musicGain.connect(volume);
    }
    await context.resume();
    if (initialized) return;
    initialized = true;
    const names = ["clasp","draw","sever","sweep","glint","open","ring","unlock"];
    for (const n of names) {
      const ready = decode(n, "./assets/sound/" + n + ".mp3").catch(unavailable);
      loading.set(n, ready);
      ready.then(() => loading.delete(n));
    }
    await decode("astral", "./assets/astral.mp3");
    bed = context.createBufferSource();
    bed.buffer = samples.get("astral");
    bed.loop = true;
    bed.connect(musicGain);
    bed.start();
  }

  function mute() {
    enabled = false;
    reflect();
    if (!context) return;
    cancelSlash();
    const now = context.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(0,now,.034);
    for (const s of playing) s.stop(now+.14);
    setTimeout(() => { if (!enabled) context.suspend().catch(() => {}); },180);
  }

  async function toggle() {
    if (enabled) { mute(); return; }
    enabled = true;
    reflect();
    window.heroAura?.pulse();
    try {
      const ready = prepare();
      if (context) {
        volume.gain.cancelScheduledValues(context.currentTime);
        volume.gain.setTargetAtTime(1,context.currentTime,.11);
      }
      await ready;
      if (enabled && samples.has("glint")) note("glint", 0, 2.25, .78);
    } catch {
      initialized = false;
      unavailable();
      mute();
    }
  }

  function release(group) {
    if (group.pending || group.sources.size) return;
    group.bus.disconnect();
    if (slash === group) slash = null;
  }

  function voice(group, name, delay, level, speed=1, offset=0, hold=0, fade=.18, pan=0) {
    const buffer = samples.get(name);
    if (!enabled || !buffer) return;
    const now = context.currentTime;
    const cue = (group?.start ?? now) + delay;
    const start = Math.max(cue, now);
    // Opting in and starting the cut together can leave a download in flight.
    // Join the effect at the current frame, never replay a missed attack.
    if (start > cue) {
      offset += (start-cue)*speed;
      if (offset >= buffer.duration || (hold && start+.004 >= cue+hold+fade)) return;
    }
    const output = group?.bus || volume;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    const gain = context.createGain();
    source.connect(gain);
    if (pan && context.createStereoPanner) {
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(output);
    } else gain.connect(output);
    gain.gain.setValueAtTime(0,start);
    // A decoder stall can end during a sound's release. Rejoin that
    // envelope at its current level instead of repeating the attack.
    const attack = hold ? level*Math.min(1,(cue+hold+fade-start-.004)/fade) : level;
    gain.gain.linearRampToValueAtTime(attack,start+.004);
    if (hold) {
      if (start+.004<cue+hold) gain.gain.setValueAtTime(level,cue+hold);
      gain.gain.linearRampToValueAtTime(0,cue+hold+fade);
      source.start(start,offset);
      source.stop(cue+hold+fade+.005);
    } else source.start(start,offset);
    playing.add(source);
    group?.sources.add(source);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      playing.delete(source);
      if (group && group.sources.delete(source)) release(group);
    };
  }

  function note(...args) { voice(null, ...args); }

  // An interrupted cut must leave the gallery and game sounds playable.
  function cancelSlash() {
    if (!slash) return;
    const now = context.currentTime;
    slash.bus.gain.setTargetAtTime(0,now,.008);
    for (const source of slash.sources) source.stop(now+.05);
    slash = null;
    const music = musicGain.gain;
    if (music.cancelAndHoldAtTime) music.cancelAndHoldAtTime(now);
    else music.cancelScheduledValues(now);
    music.setTargetAtTime(musicLevel,now,.06);
  }

  // The bed keeps running while a video buffers. Fade it back to the
  // correct point on the original ducking curve when playback resumes.
  const bedLevels = [[0,musicLevel],[1.676,musicLevel],[2.134,.087],[2.717,.087],
    [3.096,.004],[3.427,.004],[4.071,.103],[4.992,musicLevel]];
  function duck(now,position) {
    const music = musicGain.gain;
    music.cancelScheduledValues(now);
    let from=position;
    if (position>0) {
      from+=.025;
      let target=musicLevel;
      for (let i=1;i<bedLevels.length;i++) {
        const [end,b]=bedLevels[i];
        if (end<from) continue;
        const [start,a]=bedLevels[i-1];
        target=a+(b-a)*(from-start)/(end-start);
        break;
      }
      music.setValueAtTime(music.value,now);
      music.linearRampToValueAtTime(target,now+.025);
    }
    for (const [at,value] of bedLevels) {
      if (at>from) music.linearRampToValueAtTime(value,now+(at-position));
    }
  }

  let lastClick = -1, lastTurn = -1;
  function play(cue,position=0) {
    if (!enabled || !context) return;
    const now=context.currentTime;
    switch (cue) {
      case "slash": {
        cancelSlash();
        const group = {start:now-position, bus:context.createGain(), sources:new Set(), pending:0};
        slash = group;
        const hit = (name,...args) => {
          const ready = loading.get(name);
          if (!ready) return voice(group,name,...args);
          group.pending++;
          ready.then(() => {
            group.pending--;
            if (slash === group) voice(group,name,...args);
            release(group);
          });
        };
        // These stems run at native speed. The lock, release and extended
        // draw land at .390, .880 and 1.680 seconds into the 327-frame cut.
        hit("clasp",0,.285);
        hit("draw",.75,.333);
        hit("glint",2.35363-.086/.625,7.2,.625,0,.189,.145,.18);
        // Air moves right to left, cuts out on black at 3.105,
        // cracks on white at 3.180 and ruptures the horizon at 3.369.
        hit("sever",2.4,.811);
        hit("sweep",3.376-.077/.88,.18,.88,.239,.26,.5);
        // Let the ringing steel decay into the returning music.
        hit("unlock",3.85544,.081,.377,.05,.5,1.03);
        if (!group.sources.size && !group.pending) { slash = null; break; }
        group.bus.connect(volume);
        duck(now,position);
        break;
      }
      case "open": note("open",0,.32,.65,.06,1.4); break;
      case "close": note("sweep",0,.125,1.33,.14); break;
      case "ring":
        if (now-lastClick>.066) note("ring",0,.29,.76,.103, .24,.1);
        lastClick=now;
        break;
      case "win":
        note("ring",0,.34,.69,.103);
        note("unlock",.05,.27,.82,.055);
        break;
      case "select":
        if (now-lastTurn>.22) {
          note("sweep",0,.155,1.18,.15);
          note("glint",.1,1.35,.81);
        }
        lastTurn=now;
        break;
      case "spark": note("glint",0,2.24,.77,0,.58); break;
    }
  }

  if (AudioEngine) {
    player.hidden = false;
    button.addEventListener("click", toggle);
    window.addEventListener("pagehide", mute);
    document.addEventListener("visibilitychange", () => {
      if (!enabled || !context) return;
      if (document.hidden) context.suspend().catch(() => {});
      else context.resume().catch(unavailable);
    });
  }
  window.portfolioSound = {play, mute, cancelSlash};
})();
