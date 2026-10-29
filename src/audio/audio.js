// Som do jogo, todo sintetizado com Web Audio: música adaptativa por camadas e efeitos.
// Só arranca depois da primeira interação (exigência dos navegadores).

const midi = (m) => 440 * 2 ** ((m - 69) / 12);

// Música do jogo: um tema por ano, cada vez mais sombrio. Um acorde por compasso; percussão em
// 16 semicolcheias (2 = forte, 1 = fraco); `arp` é a ordem das notas do acorde no arpejo.
const ZONE_MUSIC = {
  // 1.º ano: Dm – B♭ – F – C, calmo e aberto.
  1: {
    tempo: 72,
    chords: [[50, 53, 57, 62], [46, 50, 53, 58], [53, 57, 60, 65], [48, 52, 55, 60]],
    drums: [2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 1, 0, 0, 1, 0],
    arp: [0, 1, 2, 3],
  },
  // 2.º ano: Dm – Gm – B♭ – A, a terminar num Lá maior que fica a pedir resolução.
  2: {
    tempo: 80,
    chords: [[50, 53, 57, 62], [43, 50, 55, 58], [46, 50, 53, 58], [45, 52, 57, 61]],
    drums: [2, 0, 0, 1, 0, 0, 1, 0, 2, 0, 1, 0, 0, 1, 1, 0],
    arp: [0, 2, 1, 3],
  },
  // 3.º ano: Dm – E♭ – Cm – B°7, cromático e instável, com percussão insistente.
  3: {
    tempo: 92,
    chords: [[50, 53, 57, 62], [51, 55, 58, 63], [48, 51, 55, 60], [47, 50, 53, 56]],
    drums: [2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 1, 2, 1, 1, 1],
    arp: [0, 3, 1, 2],
  },
};

// Música do ecrã inicial: mais lenta, sem percussão; Dm – B♭ – Gm – A, com sinos por cima.
const MENU_CHORDS = [
  [50, 53, 57, 64],
  [46, 53, 58, 62],
  [43, 50, 55, 58],
  [45, 52, 57, 61],
];
const MENU_TEMPO = 60;
// Melodia de sinos ao longo dos quatro compassos (semicolcheia → nota MIDI).
const MENU_MELODY = {
  0: 81, 4: 77, 8: 74, 12: 76,
  16: 77, 22: 74, 26: 70,
  32: 79, 36: 74, 40: 70, 44: 74,
  48: 76, 52: 73, 56: 69,
};

// Preferências guardadas: 'sinal-som' (todo o som) e 'sinal-musica' (só a música de fundo).
function readOff(key) {
  try {
    return localStorage.getItem(key) === 'off';
  } catch {
    return false;
  }
}

function writeOff(key, off) {
  try {
    localStorage.setItem(key, off ? 'off' : 'on');
  } catch {
    // Sem armazenamento: a preferência vale só para esta sessão.
  }
}

const MUSIC_LEVEL = 0.55;

export function createAudio() {
  let ctx = null;
  let master, musicBus, sfxBus, reverb, noise;
  let layers = [];
  let strings = [];
  let choir = [];
  let muted = readOff('sinal-som');
  let ducked = false;
  let musicMuted = readOff('sinal-musica');
  let zone = 1;
  let droneLfo, darkFifth, darkTritone;
  let crackleTimer = null;
  let mode = 'menu';
  let melody;
  let step = 0;
  let nextTime = 0;
  let chord = 0;
  let timer = null;
  let layerCount = 0;
  let swellUntil = 0;

  function impulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
    }
    return buf;
  }

  function noiseBuffer() {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Bus com saída seca e envio para a reverberação.
  function bus(level, wet) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(master);
    const send = ctx.createGain();
    send.gain.value = wet;
    g.connect(send).connect(reverb);
    return g;
  }

  function gainNode(value, dest) {
    const g = ctx.createGain();
    g.gain.value = value;
    if (dest) g.connect(dest);
    return g;
  }

  function osc(type, freq, dest, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    o.connect(dest);
    o.start();
    return o;
  }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    ctx.resume();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    master = gainNode(muted ? 0 : 0.9, comp);
    reverb = ctx.createConvolver();
    reverb.buffer = impulse(4, 3);
    reverb.connect(gainNode(0.9, master));
    noise = noiseBuffer();

    musicBus = bus(musicMuted ? 0 : MUSIC_LEVEL, 0.5);
    sfxBus = bus(0.8, 0.35);

    // Drone grave: sempre presente desde o início.
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 180;
    droneFilter.Q.value = 2;
    const drone = gainNode(0.16, musicBus);
    droneFilter.connect(drone);
    osc('sawtooth', midi(38), droneFilter, -7);
    osc('sawtooth', midi(38), droneFilter, 7);
    osc('sine', midi(26), gainNode(0.9, drone));
    droneLfo = osc('sine', 0.07, gainNode(90, droneFilter.frequency));
    // Vozes escuras do drone: uma quinta grave a partir do 2.º ano e um trítono dissonante no 3.º.
    darkFifth = gainNode(0, droneFilter);
    osc('sawtooth', midi(33), darkFifth, 4);
    darkTritone = gainNode(0, droneFilter);
    osc('sawtooth', midi(32), darkTritone, -5);
    osc('sawtooth', midi(44), gainNode(0.4, darkTritone), 6);

    // Camadas: 0 percussão, 1 cordas, 2 coro, 3 arpejo.
    layers = [0, 1, 2, 3].map(() => gainNode(0, musicBus));

    // Cordas: quatro vozes de duas serras desafinadas, filtradas.
    const stringFilter = ctx.createBiquadFilter();
    stringFilter.type = 'lowpass';
    stringFilter.frequency.value = 1300;
    stringFilter.connect(layers[1]);
    strings = ZONE_MUSIC[1].chords[0].map((n) => {
      const v = gainNode(0.045, stringFilter);
      return [osc('sawtooth', midi(n), v, -9), osc('sawtooth', midi(n), v, 9)];
    });

    // Coro: serras com vibrato por um banco de formantes (vogal "a").
    const formants = gainNode(1, null);
    for (const [f, q, g] of [[750, 7, 1], [1150, 9, 0.55], [2700, 12, 0.2]]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      formants.connect(bp).connect(gainNode(g * 2.2, layers[2]));
    }
    const vibrato = gainNode(8, null);
    osc('sine', 5.2, vibrato);
    choir = ZONE_MUSIC[1].chords[0].slice(1).map((n) => {
      const o = osc('sawtooth', midi(n + 12), gainNode(0.05, formants));
      vibrato.connect(o.detune);
      return o;
    });

    melody = gainNode(0, musicBus);

    // Os browsers só deixam tocar depois de uma interação: o primeiro clique, toque ou tecla desbloqueia.
    const unlock = () => {
      if (ctx.state !== 'running' && !document.hidden) ctx.resume();
    };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(ev, unlock, true);

    nextTime = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 25);
    applyLayers();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    });
  }

  function stepDuration() {
    return 60 / (mode === 'menu' ? MENU_TEMPO : ZONE_MUSIC[zone].tempo) / 4;
  }

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    while (nextTime < ctx.currentTime + 0.15) {
      playStep(step, nextTime);
      nextTime += stepDuration();
      step = (step + 1) % 64;
    }
  }

  function playStep(s, t) {
    const inBar = s % 16;
    const music = ZONE_MUSIC[zone];
    const chords = mode === 'menu' ? MENU_CHORDS : music.chords;
    if (inBar === 0) {
      chord = Math.floor(s / 16) % chords.length;
      const notes = chords[chord];
      strings.forEach((pair, i) => pair.forEach((o) => o.frequency.setTargetAtTime(midi(notes[i]), t, 0.25)));
      choir.forEach((o, i) => o.frequency.setTargetAtTime(midi(notes[i + 1] + 12), t, 0.4));
    }
    if (mode === 'menu') {
      if (MENU_MELODY[s]) bell(t, midi(MENU_MELODY[s]), 0.05, 4.5, melody);
      return;
    }
    const hit = music.drums[inBar];
    if (hit) drum(t, hit === 2 ? 1 : 0.45, layers[0]);
    if (zone === 3 && inBar % 2 === 1) tick(t, 0.12, layers[0]);
    if (inBar % 2 === 0) {
      const notes = chords[chord];
      const n = notes[music.arp[(inBar / 2) % music.arp.length]] + 24;
      pluck(t, midi(n), layers[3]);
    }
  }

  // ——— instrumentos ———

  function env(g, t, peak, attack, release) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  function drum(t, vel, dest) {
    const g = gainNode(0, dest);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.3);
    o.connect(g);
    env(g, t, 0.9 * vel, 0.005, 0.7);
    o.start(t);
    o.stop(t + 0.8);
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const ng = gainNode(0, dest);
    n.connect(lp).connect(ng);
    env(ng, t, 0.35 * vel, 0.002, 0.15);
    n.start(t);
    n.stop(t + 0.2);
  }

  function tick(t, vel, dest) {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = gainNode(0, dest);
    n.connect(hp).connect(g);
    env(g, t, vel, 0.001, 0.04);
    n.start(t, Math.random());
    n.stop(t + 0.06);
  }

  function pluck(t, freq, dest) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = gainNode(0, dest);
    o.connect(g);
    env(g, t, 0.12, 0.004, 0.35);
    o.start(t);
    o.stop(t + 0.4);
  }

  function bell(t, freq, vel, decay = 2.6, dest = sfxBus) {
    for (const [ratio, amp] of [[1, 1], [2.76, 0.4], [5.4, 0.18], [8.93, 0.08]]) {
      const o = ctx.createOscillator();
      o.frequency.value = freq * ratio;
      const g = gainNode(0, dest);
      o.connect(g);
      env(g, t, vel * amp, 0.003, decay / ratio ** 0.4);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
  }

  function boom(t, vel) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 1.2);
    const g = gainNode(0, sfxBus);
    o.connect(g);
    env(g, t, vel, 0.01, 1.6);
    o.start(t);
    o.stop(t + 1.8);
  }

  function sweep(t, from, to, dur, vel, type = 'bandpass') {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 4;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = gainNode(0, sfxBus);
    n.connect(f).connect(g);
    env(g, t, vel, 0.02, dur);
    n.start(t, Math.random());
    n.stop(t + dur + 0.1);
  }

  function blip(t, from, to, dur, vel, type = 'sine') {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = gainNode(0, sfxBus);
    o.connect(g);
    env(g, t, vel, 0.005, dur);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  const now = () => ctx.currentTime + 0.005;
  const ready = () => ctx && ctx.state === 'running';

  function applyLayers() {
    if (!ctx) return;
    const t = ctx.currentTime;
    // O drone escurece com o ano: no menu as vozes escuras calam-se.
    const inGame = mode !== 'menu';
    darkFifth.gain.setTargetAtTime(inGame && zone >= 2 ? 0.05 : 0, t, 1.5);
    darkTritone.gain.setTargetAtTime(inGame && zone === 3 ? 0.035 : 0, t, 1.5);
    droneLfo.frequency.setTargetAtTime(inGame ? [0, 0.07, 0.11, 0.19][zone] : 0.07, t, 1);
    if (mode === 'menu') {
      // Menu: só cordas, coro e a melodia de sinos.
      [0, 0.5, 0.45, 0].forEach((v, i) => layers[i].gain.setTargetAtTime(v, t, 1.2));
      melody.gain.setTargetAtTime(1, t, 1.2);
      return;
    }
    melody.gain.setTargetAtTime(0, t, 0.6);
    const n = t < swellUntil ? 4 : layerCount;
    const levels = [0.55, 0.7, 0.55, 0.35];
    layers.forEach((g, i) => g.gain.setTargetAtTime(i < n ? levels[i] : 0, t, 0.8));
  }

  return {
    init,
    get muted() {
      return muted;
    },
    setMuted(m) {
      muted = m;
      writeOff('sinal-som', m);
      if (ctx) master.gain.setTargetAtTime(m || ducked ? 0 : 0.9, ctx.currentTime, 0.1);
    },
    // Silencia o SINAL enquanto outro jogo está aberto por cima, sem mexer nas preferências guardadas.
    duck(on) {
      ducked = on;
      if (ctx) master.gain.setTargetAtTime(muted || on ? 0 : 0.9, ctx.currentTime, 0.2);
    },
    get musicMuted() {
      return musicMuted;
    },
    // Desliga só a música de fundo; os efeitos continuam.
    setMusicMuted(m) {
      musicMuted = m;
      writeOff('sinal-musica', m);
      if (ctx) musicBus.gain.setTargetAtTime(m ? 0 : MUSIC_LEVEL, ctx.currentTime, 0.3);
    },
    // Uma camada nova por cada torre acesa, por cima de uma base que cresce de ano para ano.
    setProgress(z, litCount) {
      zone = z;
      layerCount = Math.min(4, z - 1 + litCount);
      applyLayers();
    },

    // 'menu' no ecrã inicial, 'game' durante os níveis; a troca faz-se com um cruzamento suave.
    setMode(m) {
      mode = m;
      applyLayers();
    },
    start() {
      if (!ctx) return;
      const play = () => {
        const t = now();
        boom(t, 0.7);
        [62, 69, 74].forEach((n, i) => bell(t + 0.15 + i * 0.12, midi(n), 0.07, 3.5));
      };
      if (ready()) play();
      else ctx.resume().then(play);
    },
    rotate(rot = 0) {
      if (!ready()) return;
      const t = now();
      sweep(t, 2600, 1800, 0.06, 0.18);
      blip(t, 240 + rot * 30, 150, 0.09, 0.28);
    },
    slide() {
      if (!ready()) return;
      const t = now();
      sweep(t, 350, 1100, 0.28, 0.22);
      blip(t + 0.22, 130, 80, 0.12, 0.25);
    },
    beam() {
      if (!ready()) return;
      blip(now(), 660, 990, 0.25, 0.04);
    },
    tower(index = 0) {
      if (!ready()) return;
      const t = now();
      boom(t, 0.75);
      const root = 74 + [0, 3, 7, 10, 12][index % 5];
      [0, 7, 12].forEach((iv, i) => bell(t + i * 0.05, midi(root + iv), 0.09));
      sweep(t, 9000, 5000, 1.4, 0.05, 'highpass');
    },
    solved() {
      if (!ready()) return;
      const t = now();
      [62, 65, 69, 74, 77, 81].forEach((n, i) => bell(t + 0.25 + i * 0.09, midi(n), 0.08, 3));
      swellUntil = ctx.currentTime + 3.2;
      applyLayers();
      setTimeout(applyLayers, 3300);
    },
    undo() {
      if (!ready()) return;
      blip(now(), 160, 260, 0.1, 0.2);
    },
    reset() {
      if (!ready()) return;
      sweep(now(), 1600, 200, 0.45, 0.2, 'lowpass');
    },
    // Cena final: um sino por torre, a subir pela escala de ré menor.
    chime(i) {
      if (!ready()) return;
      const scale = [0, 2, 3, 5, 7, 8, 10];
      const n = 62 + scale[i % 7] + 12 * Math.floor(i / 7);
      bell(now(), midi(Math.min(n, 98)), 0.045, 2.4);
    },
    // A fenda digital abre-se: um ronco grave que desce e um rasgo de ruído a fechar o filtro.
    rift() {
      if (!ready()) return;
      const t = now();
      boom(t, 0.55);
      blip(t, 70, 32, 1.1, 0.35, 'sawtooth');
      sweep(t, 7000, 220, 0.9, 0.22, 'lowpass');
      sweep(t + 0.05, 1200, 5000, 0.35, 0.12);
    },
    // O jogo desbloqueado aparece no menu: ruído cortado aos solavancos, como um sinal com interferência.
    glitch() {
      if (!ready()) return;
      const t = now();
      for (let i = 0; i < 5; i++) {
        const at = t + i * 0.07 + Math.random() * 0.03;
        sweep(at, 3000 + Math.random() * 3000, 600 + Math.random() * 800, 0.05, 0.12);
        blip(at, 180 + Math.random() * 400, 90, 0.05, 0.07, 'square');
      }
    },
    // Rato por cima do jogo desbloqueado: um estalido forte e, enquanto lá estiver, crepitações ao acaso.
    riftHover(on) {
      clearTimeout(crackleTimer);
      crackleTimer = null;
      if (!on || !ready()) return;
      const crackle = (n, vel) => {
        const t = now();
        for (let i = 0; i < n; i++) {
          const at = t + i * 0.035 + Math.random() * 0.02;
          sweep(at, 5000 + Math.random() * 4000, 400 + Math.random() * 1600, 0.035, vel);
          blip(at, 120 + Math.random() * 900, 60 + Math.random() * 200, 0.03, vel * 0.6, 'square');
        }
      };
      crackle(4, 0.13);
      const loop = () => {
        crackle(1 + Math.floor(Math.random() * 3), 0.06 + Math.random() * 0.05);
        crackleTimer = setTimeout(loop, 160 + Math.random() * 380);
      };
      crackleTimer = setTimeout(loop, 250);
    },
    // Mudar de opção no menu: um toque curto e discreto.
    hover() {
      if (!ready()) return;
      blip(now(), 1500, 1250, 0.035, 0.045, 'triangle');
    },
    ui() {
      if (!ready()) return;
      blip(now(), 900, 700, 0.05, 0.08, 'triangle');
    },
  };
}
