// Interface em DOM por cima do canvas: ecrã inicial, semestre e nível, desfazer, reiniciar, som,
// factos do curso, cartões entre anos e ecrã final.
import logoUrl from '../assets/tdw-logo.svg';
import sinalUrl from '../assets/sinal-logo.svg';
import texts, { format } from '../content/index.js';

const ui = texts.ui;

// Ruído de estática para o interior da fenda digital, gerado uma vez e usado como fundo em CSS.
function staticNoise() {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const img = g.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = v * (0.6 + Math.random() * 0.4);
    img.data[i + 1] = v * 0.5;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.random() < 0.55 ? 255 : 0;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}
document.documentElement.style.setProperty('--static', `url(${staticNoise()})`);
// Os textos vêm de ficheiros de tradução: escapam-se antes de entrar no HTML.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SOUND_ON = '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>';
const SOUND_FX = '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/>';
const SOUND_OFF ='<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m17 9 5 6"/><path d="m22 9-5 6"/>';

export function createHud(root, { onUndo, onReset, onHint, onSkip, onMenu, onSound, onNavigate, onBonus, onRiftHover, onTribute, foundSignals = () => new Set(), sound: soundState }) {
  const el = document.createElement('div');
  el.className = 'hud';
  el.innerHTML = `
    <div class="hud-top">
      <div class="hud-info" aria-live="polite">
        <span class="hud-caption"></span>
        <span class="hud-level"></span>
      </div>
      <div class="hud-right">
      <button type="button" class="hud-btn" data-action="menu" aria-label="${esc(ui.menu)}" title="${esc(ui.menu)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>
      </button>
      <div class="sound">
        <button type="button" class="hud-btn hud-sound" aria-haspopup="true" aria-expanded="false" aria-controls="sound-menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"></svg>
        </button>
        <div id="sound-menu" class="sound-menu" role="group" aria-label="${esc(ui.sound)}">
          <button type="button" class="sound-opt" data-kind="music">
            <span class="switch" aria-hidden="true"></span>
            <span class="sound-label">${esc(ui.soundMusic)}</span>
            <span class="sound-state"></span>
          </button>
          <button type="button" class="sound-opt" data-kind="all">
            <span class="switch" aria-hidden="true"></span>
            <span class="sound-label">${esc(ui.soundAll)}</span>
            <span class="sound-state"></span>
          </button>
        </div>
      </div>
      </div>
    </div>
    <div class="hud-actions">
      <button type="button" class="hud-skip" data-action="skip" hidden>${esc(ui.skip)}</button>
      <button type="button" class="hud-btn" data-action="hint" aria-label="${esc(ui.hint)}" title="${esc(ui.hint)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>
      </button>
      <button type="button" class="hud-btn" data-action="undo" aria-label="${esc(ui.undo)}" title="${esc(ui.undo)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>
      </button>
      <button type="button" class="hud-btn" data-action="reset" aria-label="${esc(ui.reset)}" title="${esc(ui.reset)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
      </button>
    </div>
    <img class="logo hud-logo" src="${logoUrl}" alt="${esc(ui.logoAlt)}" width="1106" height="426" />
    <div class="facts" aria-live="polite"></div>
    <div class="veil"></div>
    <section class="intro" aria-labelledby="intro-title">
      <h1 id="intro-title" class="intro-title"><img class="sinal-logo" src="${sinalUrl}" alt="SINAL" width="1144" height="417" /></h1>
      <div class="intro-lines"></div>
      <nav class="intro-menu" aria-label="${esc(ui.menuLabel)}"></nav>
      <div class="intro-footer">
        <img class="logo logo-small" src="${logoUrl}" alt="${esc(ui.logoAlt)}" width="1106" height="426" />
        <p class="intro-course"></p>
      </div>
    </section>
    <section class="card done" hidden role="dialog" aria-modal="true" aria-labelledby="done-title">
      <div class="panel">
        <span class="gem" aria-hidden="true"></span>
        <p class="eyebrow done-caption"></p>
        <h2 id="done-title" class="panel-title done-title"></h2>
        <ul class="done-facts"></ul>
        <button type="button" class="card-btn">${esc(ui.continue)}</button>
      </div>
    </section>
    <section class="card zone" hidden role="dialog" aria-modal="true" aria-labelledby="zone-title">
      <div class="panel">
        <span class="gem" aria-hidden="true"></span>
        <p class="eyebrow zone-year"></p>
        <h2 id="zone-title" class="panel-title zone-name"></h2>
        <p class="zone-line"></p>
        <ul class="zone-items"></ul>
        <button type="button" class="card-btn">${esc(ui.continue)}</button>
      </div>
    </section>
    <section class="card end" hidden role="dialog" aria-modal="true" aria-labelledby="end-line">
      <div class="panel">
        <span class="gem" aria-hidden="true"></span>
        <p id="end-line" class="end-line"></p>
        <p class="end-sub"></p>
        <p class="end-count"></p>
        <p class="end-signals"></p>
        <img class="logo logo-end" src="${logoUrl}" alt="${esc(ui.logoAlt)}" width="1106" height="426" />
        <h2 class="end-course"></h2>
        <p class="end-school"></p>
        <p class="end-details"></p>
        <div class="end-actions">
          <a class="card-btn end-link" target="_blank" rel="noopener"></a>
          <button type="button" class="card-btn end-again">${esc(ui.backToMenu)}</button>
          <button type="button" class="card-btn end-info">${esc(texts.info.button)}</button>
        </div>
      </div>
    </section>
    <div class="constellation" hidden aria-live="polite">
      <p class="eyebrow constellation-caption"></p>
      <ul class="constellation-stars"></ul>
    </div>
    <section class="card tribute" hidden role="dialog" aria-modal="true" aria-labelledby="tribute-title">
      <div class="panel panel-tribute">
        <span class="gem" aria-hidden="true"></span>
        <h2 id="tribute-title" class="panel-title tribute-title"></h2>
        <ul class="tribute-stars"></ul>
        <p class="tribute-line"></p>
        <p class="tribute-progress"></p>
        <button type="button" class="card-btn tribute-close">${esc(ui.close)}</button>
      </div>
    </section>
    <section class="card bonus" hidden role="dialog" aria-modal="true" aria-labelledby="bonus-title">
      <div class="panel panel-bonus">
        <span class="gem" aria-hidden="true"></span>
        <div class="bonus-head">
          <h2 id="bonus-title" class="eyebrow">${esc(ui.bonusTitle)}</h2>
          <button type="button" class="hud-btn bonus-close" aria-label="${esc(ui.close)}" title="${esc(ui.close)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"/><path d="M18 6 6 18"/></svg>
          </button>
        </div>
        <div class="bonus-frame">
          <iframe title="${esc(ui.bonusTitle)}" allow="autoplay; fullscreen" src="about:blank"></iframe>
        </div>
      </div>
    </section>
    <section class="card info" hidden role="dialog" aria-modal="true" aria-labelledby="info-title">
      <div class="panel panel-info">
        <span class="gem" aria-hidden="true"></span>
        <h2 id="info-title" class="panel-title info-title">${esc(texts.info.title)}</h2>
        <div class="info-body" tabindex="0"></div>
        <p class="info-footer">${esc(texts.info.footer)}</p>
        <div class="info-actions">
          <a class="card-btn info-licenses" href="${import.meta.env.BASE_URL}licencas.txt" target="_blank" rel="noopener">${esc(texts.info.licenses)}</a>
          <button type="button" class="card-btn info-close">${esc(texts.info.close)}</button>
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
  $('[data-action="hint"]').addEventListener('click', onHint);
  $('[data-action="skip"]').addEventListener('click', onSkip);

  // Menu de som: abre ao passar o rato; no toque e no teclado, abre e fecha ao carregar no botão.
  const soundWrap = $('.sound');
  function renderSound({ music, all }) {
    sound.querySelector('svg').innerHTML = !all ? SOUND_OFF : !music ? SOUND_FX : SOUND_ON;
    const summary = !all ? ui.soundStateNone : !music ? ui.soundStateFx : ui.soundStateAll;
    sound.setAttribute('aria-label', summary);
    sound.title = summary;
    for (const opt of el.querySelectorAll('.sound-opt')) {
      const on = opt.dataset.kind === 'all' ? all : music;
      opt.setAttribute('aria-pressed', String(on));
      opt.querySelector('.sound-state').textContent = on ? ui.on : ui.off;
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

  // Painel de informações: objetivo, como jogar, equipa, desenvolvimento e créditos.
  const info = $('.info');
  const make = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? '' });
  $('.info-body').replaceChildren(
    ...texts.info.sections.map((sec) => {
      const box = make('section', 'info-section');
      box.append(make('h3', 'eyebrow', sec.title));
      for (const t of sec.text ?? []) box.append(make('p', '', t));
      if (sec.list) {
        const ul = make('ul', 'info-list');
        ul.append(...sec.list.map((t) => make('li', '', t)));
        box.append(ul);
      }
      return box;
    }),
  );
  let infoOpener = null;
  const closeInfo = () => {
    info.classList.remove('on');
    info.hidden = true;
    infoOpener?.focus({ preventScroll: true });
  };
  const openInfo = (opener) => {
    infoOpener = opener;
    info.hidden = false;
    $('.info-body').scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => info.classList.add('on')));
    $('.info-close').focus({ preventScroll: true });
  };
  $('.info-close').addEventListener('click', closeInfo);
  $('.end-info').addEventListener('click', (e) => openInfo(e.currentTarget));

  // Jogo desbloqueado: o tdw-ware num iframe, que só carrega ao abrir e é descarregado ao fechar
  // (assim não pesa no arranque e o som dele para quando se fecha).
  const bonus = $('.bonus');
  const frame = bonus.querySelector('iframe');
  let bonusOpener = null;
  const closeBonus = () => {
    if (bonus.hidden) return;
    frame.src = 'about:blank';
    bonus.classList.remove('on');
    bonus.hidden = true;
    onBonus?.(false);
    bonusOpener?.focus({ preventScroll: true });
  };
  const openBonus = (opener) => {
    bonusOpener = opener;
    bonus.hidden = false;
    frame.src = `${import.meta.env.BASE_URL}tdw-ware/index.html`;
    requestAnimationFrame(() => requestAnimationFrame(() => bonus.classList.add('on')));
    onRiftHover?.(false);
    onBonus?.(true);
    frame.focus();
  };
  $('.bonus-close').addEventListener('click', closeBonus);

  // Easter egg em homenagem aos professores: escrever "TDW" no menu inicial abre um cartão com os sinais
  // escondidos. Os professores já encontrados aparecem acesos; os que faltam, como uma estrela apagada.
  const tribute = texts.tribute;
  const tributeCard = $('.tribute');
  let tributeOpener = null;
  const starItem = (p, i, delay) => {
    const li = document.createElement('li');
    li.style.animationDelay = `${delay + i * 0.35}s`;
    if (foundSignals().has(p.initials)) {
      li.append(make('span', 'tribute-initials', p.initials), make('span', 'tribute-name', p.name));
    } else {
      li.classList.add('missing');
      li.append(make('span', 'tribute-initials', '?'), make('span', 'tribute-name', tribute.unknown));
    }
    return li;
  };
  const progressLine = () => format(tribute.progress, { n: foundSignals().size, total: tribute.professors.length });
  const closeTribute = () => {
    if (tributeCard.hidden) return;
    tributeCard.classList.remove('on');
    tributeCard.hidden = true;
    tributeOpener?.focus({ preventScroll: true });
  };
  const openTribute = () => {
    if (!tributeCard.hidden) return;
    tributeOpener = document.activeElement;
    $('.tribute-title').textContent = tribute.secretTitle;
    $('.tribute-line').textContent = tribute.secretLine;
    $('.tribute-progress').textContent = progressLine();
    $('.tribute-stars').replaceChildren(...tribute.professors.map((p, i) => starItem(p, i, 0.5)));
    tributeCard.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => tributeCard.classList.add('on')));
    $('.tribute-close').focus({ preventScroll: true });
    onTribute?.(tribute.professors.map((p) => foundSignals().has(p.initials)));
  };
  $('.tribute-close').addEventListener('click', closeTribute);
  let typed = '';
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeTribute();
    if (!el.classList.contains('intro-on') || e.key.length !== 1) return;
    typed = (typed + e.key.toUpperCase()).slice(-3);
    if (typed === 'TDW') {
      typed = '';
      openTribute();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeBonus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !info.hidden) closeInfo();
  });

  let factTimer = null;

  return {
    // Ecrã inicial com menu de jogo: setas para escolher, Enter para confirmar.
    // Com `resume` (a meio do jogo) há "Continuar" e "Recomeçar". Resolve com 'resume' ou 'restart'.
    showIntro(intro, { resume = false, unlocked = false } = {}) {
      const section = $('.intro');
      const title = $('.intro-title');
      title.querySelector('img').alt = intro.title;
      $('.intro-lines').replaceChildren(
        ...intro.lines.map((t, i) => {
          const p = Object.assign(document.createElement('p'), { textContent: t });
          p.style.animationDelay = `${0.25 + i * 0.25}s`;
          return p;
        }),
      );

      const choices = resume
        ? [[ui.continue, 'resume'], [ui.restart, 'restart']]
        : [[intro.button, 'resume']];
      // Depois de acabar o SINAL, aparece a opção do jogo desbloqueado, com efeito glitch.
      if (unlocked) choices.push([ui.unlocked, 'bonus']);
      choices.push([texts.info.button, 'info']);
      const menu = $('.intro-menu');
      const items = choices.map(([label, choice], i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = choice === 'bonus' ? 'menu-item glitch' : 'menu-item';
        b.dataset.choice = choice;
        b.style.animationDelay = `${0.45 + intro.lines.length * 0.25 + i * 0.08}s`;
        const text = make('span', 'menu-label', label);
        text.dataset.text = label;
        if (choice === 'bonus') {
          // A fenda digital: o brilho fica num invólucro, porque o recorte dentado cortaria a sombra.
          const glow = make('span', 'rift-glow');
          glow.setAttribute('aria-hidden', 'true');
          glow.append(make('span', 'rift'));
          b.append(glow);
          // Ruídos de interferência enquanto o rato ou o foco do teclado estiverem na fenda.
          b.addEventListener('pointerenter', () => onRiftHover?.(true));
          b.addEventListener('pointerleave', () => onRiftHover?.(false));
          b.addEventListener('focus', () => b.matches(':focus-visible') && onRiftHover?.(true));
          b.addEventListener('blur', () => onRiftHover?.(false));
        }
        b.append(make('span', 'menu-gem'), text, make('span', 'menu-gem'));
        return b;
      });
      menu.replaceChildren(...items);
      // Com o jogo desbloqueado, a fenda também perturba o título de vez em quando.
      section.classList.toggle('rift-on', unlocked);

      let current = -1;
      const select = (i, { sound = true, focus = true } = {}) => {
        i = (i + items.length) % items.length;
        if (i !== current && sound && current !== -1) onNavigate?.();
        current = i;
        items.forEach((b, j) => b.classList.toggle('selected', j === i));
        if (focus) items[i].focus({ preventScroll: true });
      };
      items.forEach((b, i) => {
        b.addEventListener('pointerenter', () => select(i));
        b.addEventListener('focus', () => select(i, { focus: false }));
      });
      menu.onkeydown = (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          select(current + (e.key === 'ArrowDown' ? 1 : -1));
        }
      };

      $('.intro-course').textContent = intro.footer;
      // Recomeça as animações de entrada quando se volta ao menu.
      section.classList.remove('out');
      section.hidden = false;
      for (const n of [title, $('.intro-footer')]) {
        n.style.animation = 'none';
        void n.offsetWidth;
        n.style.animation = '';
      }
      el.classList.add('intro-on');
      return new Promise((resolve) => {
        const done = (choice) => {
          section.classList.add('out');
          el.classList.remove('intro-on');
          onRiftHover?.(false);
          menu.onkeydown = null;
          setTimeout(() => {
            if (section.classList.contains('out')) section.hidden = true;
          }, 900);
          resolve(choice);
        };
        for (const b of items) {
          b.onclick = () => {
            if (b.dataset.choice === 'info') openInfo(b);
            else if (b.dataset.choice === 'bonus') openBonus(b);
            else done(b.dataset.choice);
          };
        }
        setTimeout(() => select(0, { sound: false }), 100);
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
    // Esconde o HUD do jogo (semestre, nível e botões) durante a cena final.
    setChrome(on) {
      el.classList.toggle('finale-on', !on);
    },
    // Cena final: cinco estrelas, uma por professor, a aparecer por cima do logótipo TDW.
    // Só as encontradas acendem; com todas, a legenda passa a ser a homenagem completa.
    showConstellation() {
      const box = $('.constellation');
      const all = foundSignals().size >= tribute.professors.length;
      $('.constellation-caption').textContent = all ? tribute.constellation : progressLine();
      $('.constellation-stars').replaceChildren(...tribute.professors.map((p, i) => starItem(p, i, 0.2)));
      box.hidden = false;
    },
    hideConstellation() {
      $('.constellation').hidden = true;
    },
    showSkip(on) {
      $('[data-action="skip"]').hidden = !on;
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
      // As unidades curriculares aparecem uma a uma, como as torres a acender.
      $('.zone-items').querySelectorAll('li').forEach((li, i) => (li.style.animationDelay = `${0.35 + i * 0.06}s`));
      return openCard($('.zone'), $('.zone .card-btn'));
    },
    showEnd(end, towers, signals = 0) {
      $('.end-signals').textContent = format(tribute.endCount, { n: signals, total: tribute.professors.length });
      $('.end-line').textContent = end.line;
      $('.end-sub').textContent = end.sub;
      $('.end-count').textContent = format(end.count, { n: towers });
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
