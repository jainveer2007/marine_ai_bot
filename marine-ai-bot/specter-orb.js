(function () {
  function initOrb(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      w = canvas.clientWidth || 300;
      h = canvas.clientHeight || 60;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();

    const blobs = [
      { rx: 0.28, ry: 0.55, speedX: 0.11, speedY: 0.17, phaseX: 0,   phaseY: 1.3, size: 0.9,  color: [51, 199, 173] },
      { rx: 0.55, ry: 0.45, speedX: 0.15, speedY: 0.09, phaseX: 2.1, phaseY: 0.4, size: 0.75, color: [47, 141, 222] },
      { rx: 0.72, ry: 0.60, speedX: 0.09, speedY: 0.13, phaseX: 4.2, phaseY: 2.7, size: 0.65, color: [51, 199, 173] },
      { rx: 0.42, ry: 0.40, speedX: 0.13, speedY: 0.11, phaseX: 1.0, phaseY: 3.5, size: 0.55, color: [30, 95, 130] }
    ];

    const start = performance.now();
    let raf;

    function frame(now) {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      blobs.forEach(function (b) {
        const cx = w * (0.5 + 0.5 * b.rx * Math.sin(t * b.speedX + b.phaseX));
        const cy = h * (0.5 + 0.5 * b.ry * Math.cos(t * b.speedY + b.phaseY));
        const radius = Math.min(w, h) * b.size * (0.7 + 0.15 * Math.sin(t * 0.6 + b.phaseX));

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        const [r, g, bl] = b.color;
        grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + bl + ',0.55)');
        grad.addColorStop(0.5, 'rgba(' + r + ',' + g + ',' + bl + ',0.18)');
        grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + bl + ',0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else {
        raf = requestAnimationFrame(frame);
      }
    });
  }

  function boot() {
    document.querySelectorAll('.composer-orb, .specter-orb').forEach(initOrb);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();