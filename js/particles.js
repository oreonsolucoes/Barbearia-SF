// Partículas douradas animadas no fundo dos painéis (admin e gestão).
// Canvas fixo atrás do conteúdo; pausa quando a aba fica oculta e
// respeita "reduzir movimento" (nesse caso desenha um quadro estático).
(function () {
  if (window.__sfParticles) return;
  window.__sfParticles = true;

  const canvas = document.createElement('canvas');
  canvas.id = 'fundo-particulas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const COR = '212, 175, 55';          // dourado da marca
  const DIST = 130;                    // distância máxima das linhas
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, dpr = 1, parts = [], raf = 0;

  function criar() {
    const n = Math.min(90, Math.max(24, Math.round((w * h) / 16000)));
    parts = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      r: Math.random() * 1.6 + 0.9,
      a: Math.random() * 0.4 + 0.55
    }));
  }

  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    criar();
    if (reduzir) quadro(false);
  }

  function quadro(mover) {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (mover) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -10) p.x = w + 10; else if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10; else if (p.y > h + 10) p.y = -10;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + COR + ',' + p.a + ')';
      ctx.fill();
      for (let j = i + 1; j < parts.length; j++) {
        const q = parts[j];
        const dx = p.x - q.x, dy = p.y - q.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < DIST * DIST) {
          ctx.strokeStyle = 'rgba(' + COR + ',' + (0.34 * (1 - Math.sqrt(d2) / DIST)) + ')';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
    }
  }

  function loop() { quadro(true); raf = requestAnimationFrame(loop); }
  function iniciar() { if (!raf && !reduzir) raf = requestAnimationFrame(loop); }
  function parar() { cancelAnimationFrame(raf); raf = 0; }

  function montar() {
    document.body.insertBefore(canvas, document.body.firstChild);
    medir();
    iniciar();
  }
  if (document.body) montar(); else document.addEventListener('DOMContentLoaded', montar);

  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(medir, 150); });
  document.addEventListener('visibilitychange', () => document.hidden ? parar() : iniciar());
})();
