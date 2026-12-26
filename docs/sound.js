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
    for (const n of names) decode(n, "./assets/sound/" + n + ".mp3").catch(unavailable);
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

  function voice(group, name, delay, level, speed=1, offset=0, hold=0, fade=.18, pan=0) {
    const buffer = samples.get(name);
    if (!enabled || !buffer) return;
    const start = (group?.start ?? context.currentTime) + delay;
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
    gain.gain.linearRampToValueAtTime(level,start+.004);
    if (hold) {
      gain.gain.setValueAtTime(level,start+hold);
      gain.gain.linearRampToValueAtTime(0,start+hold+fade);
      source.start(start,offset);
      source.stop(start+hold+fade+.005);
    } else source.start(start,offset);
    playing.add(source);
    group?.sources.add(source);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      playing.delete(source);
      if (group && group.sources.delete(source) && !group.sources.size) {
        group.bus.disconnect();
        if (slash === group) slash = null;
      }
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

  let lastClick = -1, lastTurn = -1;
  function play(cue) {
    if (!enabled || !context) return;
    const now=context.currentTime;
    switch (cue) {
      case "slash": {
        cancelSlash();
        slash = {start:now, bus:context.createGain(), sources:new Set()};
        const hit = (...args) => voice(slash,...args);
        // The lock closes at .278. The blade catches the light at 1.054.
        hit("clasp",0,.181,1,.03,.404,.154);
        hit("draw",.535,.265,.67,.07,.633,.21);
        hit("glint",.88,5.2,.52,0,.26,.17,.28);
        // Align the low sweep and the first crack with the split, using
        // their measured transient offsets in the original recordings.
        const impact = 1.519;
        hit("sweep",impact-.316/.94,.66,.94);
        hit("sever",impact-.088/.85,.36,.85,0,.36,.43);
        // Tune the brass overtones to the D and A in the ambient bed.
        hit("unlock",2.01,.103,.377,.05,.47,.87);
        if (!slash.sources.size) { slash = null; break; }
        slash.bus.connect(volume);
        const music = musicGain.gain;
        music.cancelScheduledValues(now);
        music.setValueAtTime(musicLevel,now+1.14);
        music.linearRampToValueAtTime(.093,now+1.43);
        music.setValueAtTime(.093,now+1.725);
        music.linearRampToValueAtTime(musicLevel,now+2.49);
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
