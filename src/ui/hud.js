// Interface em DOM por cima do canvas: ecrã inicial, semestre e nível, desfazer, reiniciar, som,
// factos do curso, cartões entre anos e ecrã final.
import logoUrl from '../assets/tdw-logo.svg';
import sinalUrl from '../assets/sinal-logo.svg';

const SOUND_ON = '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>';
const SOUND_FX = '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/>';
const SOUND_OFF ='<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m17 9 5 6"/><path d="m22 9-5 6"/>';

export function createHud(root, { onUndo, onReset, onMenu, onSound, sound: soundState }) {
  const el = document.createElement('div');
  el.className = 'hud';
  el.innerHTML = `
    <div class="hud-top">
      <div class="hud-info" aria-live="polite">
        <span class="hud-caption"></span>
        <span class="hud-level"></span>
      </div>
      <div class="hud-right">
      <button type="button" class="hud-btn" data-action="menu" aria-label="Menu inicial" title="Menu inicial">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>
      </button>
      <div class="sound">
        <button type="button" class="hud-btn hud-sound" aria-haspopup="true" aria-expanded="false" aria-controls="sound-menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"></svg>
        </button>
        <div id="sound-menu" class="sound-menu" role="group" aria-label="Som">
          <button type="button" class="sound-opt" data-kind="music">
            <span class="switch" aria-hidden="true"></span>
            <span class="sound-label">Música de fundo</span>
            <span class="sound-state"></span>
          </button>
          <button type="button" class="sound-opt" data-kind="all">
            <span class="switch" aria-hidden="true"></span>
            <span class="sound-label">Todo o som</span>
            <span class="sound-state"></span>
          </button>
        </div>
      </div>
      </div>
    </div>
    <div class="hud-actions">
      <button type="button" class="hud-btn" data-action="undo" aria-label="Desfazer (Z)" title="Desfazer (Z)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>
      </button>
      <button type="button" class="hud-btn" data-action="reset" aria-label="Reiniciar (R)" title="Reiniciar (R)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
      </button>
    </div>
    <img class="logo hud-logo" src="${logoUrl}" alt="TDW" width="1106" height="426" />
    <div class="facts" aria-live="polite"></div>
    <div class="veil"></div>
    <section class="intro" aria-labelledby="intro-title">
      <h1 id="intro-title" class="intro-title"><img class="sinal-logo" src="${sinalUrl}" alt="SINAL" width="1144" height="417" /></h1>
      <div class="intro-lines"></div>
      <div class="intro-actions">
        <button type="button" class="card-btn intro-btn"></button>
        <button type="button" class="card-btn intro-alt" hidden>Recomeçar</button>
      </div>
      <div class="intro-footer">
        <img class="logo logo-small" src="${logoUrl}" alt="TDW" width="1106" height="426" />
        <p class="intro-course"></p>
      </div>
    </section>
    <section class="card done" hidden role="dialog" aria-modal="true" aria-labelledby="done-title">
      <div class="panel">
        <span class="gem" aria-hidden="true"></span>
        <p class="eyebrow done-caption"></p>
        <h2 id="done-title" class="panel-title done-title"></h2>
        <ul class="done-facts"></ul>
        <button type="button" class="card-btn">Continuar</button>
      </div>
    </section>
    <section class="card zone" hidden role="dialog" aria-modal="true" aria-labelledby="zone-title">
      <div class="panel">
        <span class="gem" aria-hidden="true"></span>
        <p class="eyebrow zone-year"></p>
        <h2 id="zone-title" class="panel-title zone-name"></h2>
        <p class="zone-line"></p>
        <ul class="zone-items"></ul>
        <button type="button" class="card-btn">Continuar</button>
      </div>
    </section>
    <section class="card end" hidden role="dialog" aria-modal="true" aria-labelledby="end-line">
      <div class="panel">
        <span class="gem" aria-hidden="true"></span>
        <p id="end-line" class="end-line"></p>
        <p class="end-sub"></p>
        <p class="end-count"></p>
        <img class="logo logo-end" src="${logoUrl}" alt="TDW" width="1106" height="426" />
        <h2 class="end-course"></h2>
        <p class="end-school"></p>
        <p class="end-details"></p>
        <div class="end-actions">
          <a class="card-btn end-link" target="_blank" rel="noopener"></a>
          <button type="button" class="card-btn end-again">Jogar de novo</button>
        </div>
      </div>
    </section>
  `;
  root.appendChild(el);

  const $ = (s) => el.querySelector(s);
  const facts = $('.facts');
  const veil = $('.veil');
  const sound = $('.hud-sound');
  $('[data-action="undo"]').addEventListener('click', onUndo);
  $('[data-action="reset"]').addEventListener('click', onReset);
  $('[data-action="menu"]').addEventListener('click', onMenu);

  // Menu de som: abre ao passar o rato; no toque e no teclado, abre e fecha ao carregar no botão.
  const soundWrap = $('.sound');
  function renderSound({ music, all }) {
    sound.querySelector('svg').innerHTML = !all ? SOUND_OFF : !music ? SOUND_FX : SOUND_ON;
    const summary = !all ? 'sem som' : !music ? 'só efeitos' : 'música e efeitos';
    sound.setAttribute('aria-label', `Som: ${summary}`);
    sound.title = `Som: ${summary}`;
    for (const opt of el.querySelectorAll('.sound-opt')) {
      const on = opt.dataset.kind === 'all' ? all : music;
      opt.setAttribute('aria-pressed', String(on));
      opt.querySelector('.sound-state').textContent = on ? 'ligado' : 'desligado';
      opt.classList.toggle('dim', opt.dataset.kind === 'music' && !all);
    }
  }
  const setOpen = (open) => {
    soundWrap.classList.toggle('open', open);
    sound.setAttribute('aria-expanded', String(open));
  };
  renderSound(soundState);
  sound.addEventListener('click', () => setOpen(!soundWrap.classList.contains('open')));
  soundWrap.addEventListener('mouseenter', () => sound.setAttribute('aria-expanded', 'true'));
  soundWrap.addEventListener('mouseleave', () => {
    if (!soundWrap.classList.contains('open')) sound.setAttribute('aria-expanded', 'false');
  });
  for (const opt of el.querySelectorAll('.sound-opt')) {
    opt.addEventListener('click', () => renderSound(onSound(opt.dataset.kind)));
  }
  document.addEventListener('pointerdown', (e) => {
    if (soundWrap.contains(e.target)) return;
    setOpen(false);
    if (soundWrap.contains(document.activeElement)) document.activeElement.blur();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && soundWrap.classList.contains('open')) {
      setOpen(false);
      sound.focus();
    }
  });

  // Os botões não ficam com foco depois de um clique, para o espaço continuar a rodar peças.
  el.querySelectorAll('.hud-btn').forEach((b) => b.addEventListener('pointerup', () => b.blur()));

  const list = (ul, items) => {
    ul.replaceChildren(...items.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  };

  // Mostra um cartão e resolve quando o jogador carrega no botão.
  const openCard = (card, btn) =>
    new Promise((resolve) => {
      card.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('on')));
      btn.focus();
      btn.onclick = () => {
        card.classList.remove('on');
        card.hidden = true;
        resolve();
      };
    });

  let factTimer = null;

  return {
    // Ecrã inicial. Com `resume`, o botão principal continua o nível atual e aparece "Recomeçar".
    // Resolve com 'resume' ou 'restart'.
    showIntro(intro, { resume = false } = {}) {
      const section = $('.intro');
      const title = $('.intro-title');
      title.querySelector('img').alt = intro.title;
      $('.intro-lines').replaceChildren(
        ...intro.lines.map((t, i) => {
          const p = Object.assign(document.createElement('p'), { textContent: t });
          p.style.animationDelay = `${0.25 + i * 0.3}s`;
          return p;
        }),
      );
      const btn = $('.intro-btn');
      const alt = $('.intro-alt');
      btn.textContent = resume ? 'Continuar' : intro.button;
      alt.hidden = !resume;
      $('.intro-actions').style.animationDelay = `${0.25 + intro.lines.length * 0.3}s`;
      $('.intro-course').textContent = intro.footer;
      // Recomeça as animações de entrada quando se volta ao menu.
      section.classList.remove('out');
      section.hidden = false;
      for (const n of [title, $('.intro-actions'), $('.intro-footer')]) {
        n.style.animation = 'none';
        void n.offsetWidth;
        n.style.animation = '';
      }
      el.classList.add('intro-on');
      return new Promise((resolve) => {
        const done = (choice) => {
          section.classList.add('out');
          el.classList.remove('intro-on');
          setTimeout(() => {
            if (section.classList.contains('out')) section.hidden = true;
          }, 900);
          resolve(choice);
        };
        btn.onclick = () => done('resume');
        alt.onclick = () => done('restart');
        setTimeout(() => btn.focus({ preventScroll: true }), 100);
      });
    },
    setLevel(index, total, caption) {
      $('.hud-caption').textContent = caption ?? '';
      $('.hud-level').textContent = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    },
    // Mostra um ou mais factos; somem sozinhos ao fim de `ms` (0 = ficam).
    showFacts(lines, ms = 0) {
      clearTimeout(factTimer);
      facts.replaceChildren(...lines.map((t) => Object.assign(document.createElement('p'), { textContent: t })));
      facts.classList.add('on');
      if (ms) factTimer = setTimeout(() => facts.classList.remove('on'), ms);
    },
    hideFacts() {
      clearTimeout(factTimer);
      facts.classList.remove('on');
    },
    fade(on) {
      veil.classList.toggle('on', on);
      return new Promise((r) => setTimeout(r, 600));
    },
    // Fim de nível: semestre, nome do nível e o facto de cada torre, a acender um a um.
    showLevelDone({ caption, name, facts: lines }) {
      $('.done-caption').textContent = caption ?? '';
      $('.done-title').textContent = name;
      $('.done-facts').replaceChildren(
        ...lines.map((t, i) => {
          const li = document.createElement('li');
          li.style.animationDelay = `${0.45 + i * 0.35}s`;
          li.append(Object.assign(document.createElement('span'), { className: 'spark', ariaHidden: 'true' }), t);
          return li;
        }),
      );
      return openCard($('.done'), $('.done .card-btn'));
    },
    showZone(zone) {
      $('.zone-year').textContent = zone.title;
      $('.zone-name').textContent = zone.name;
      $('.zone-line').textContent = zone.line;
      list($('.zone-items'), zone.items);
      return openCard($('.zone'), $('.zone .card-btn'));
    },
    showEnd(end, towers) {
      $('.end-line').textContent = end.line;
      $('.end-sub').textContent = end.sub;
      $('.end-count').textContent = `Acendeste ${towers} torres. Cada uma é uma parte do curso.`;
      $('.end-course').textContent = end.course;
      $('.end-school').textContent = end.school;
      $('.end-details').textContent = end.details;
      const link = $('.end-link');
      link.href = end.link;
      link.textContent = end.linkLabel;
      return openCard($('.end'), $('.end-again'));
    },
  };
}
