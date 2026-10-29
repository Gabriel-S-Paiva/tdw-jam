// Direções no ecrã (y para baixo): na vista isométrica as setas seguem o ecrã, não a grelha.
const ARROWS = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };

// Liga rato/toque e teclado às ações do jogo.
// Um toque curto é um clique; carregar numa peça deslizante e arrastar move-a pelo carril.
export function bindInput(canvas, actions) {
  let down = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const dragging = actions.press(e.clientX, e.clientY, e.pointerType);
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType, dragging, moved: false };
    if (down.dragging) canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (down && down.id === e.pointerId) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 12) down.moved = true;
      if (down.dragging && down.moved) actions.drag(e.clientX, e.clientY);
    } else if (e.pointerType === 'mouse') {
      actions.hover(e.clientX, e.clientY);
    }
  });

  const finish = (e, cancelled) => {
    if (!down || down.id !== e.pointerId) return;
    const d = down;
    down = null;
    if (d.dragging && d.moved) actions.release(cancelled);
    else if (!cancelled && !d.moved) actions.tap(e.clientX, e.clientY, d.type);
    else if (d.dragging) actions.release(true);
  };
  canvas.addEventListener('pointerup', (e) => finish(e, false));
  canvas.addEventListener('pointercancel', (e) => finish(e, true));
  canvas.addEventListener('pointerleave', () => actions.hover(null, null));

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) {
      if (e.key === ' ' || e.key === 'Enter') return;
    }
    if (e.key in ARROWS) {
      e.preventDefault();
      actions.move(ARROWS[e.key]);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      actions.activateSelected();
    } else if (e.key === 'h' || e.key === 'H') {
      actions.hint();
    } else if (e.key === 'z' || e.key === 'Z') {
      actions.undo();
    } else if (e.key === 'r' || e.key === 'R') {
      if (!e.ctrlKey && !e.metaKey) actions.reset();
    }
  });
}
