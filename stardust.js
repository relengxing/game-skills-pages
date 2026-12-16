const TAU = Math.PI * 2;
const GOLD = '#ffda89';
const LILAC = '#d7baff';
const random = Math.random;
const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => n * n * (3 - 2 * n);

// Paint the halo and the fine, four-pointed core once per colour.
function spark(color) {
  const image = document.createElement('canvas');
  image.width = image.height = 80;
  const pen = image.getContext('2d');
  pen.translate(40, 40);
  const halo = pen.createRadialGradient(0, 0, 0, 0, 0, 40);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(.12, color);
  halo.addColorStop(.28, color + '6b');
  halo.addColorStop(1, color + '00');
  pen.fillStyle = halo;
  pen.fillRect(-40, -40, 80, 80);
  pen.fillStyle = '#fffbf3';
  pen.beginPath();
  pen.moveTo(0, -38);
  pen.quadraticCurveTo(2, -2, 28, 0);
  pen.quadraticCurveTo(2, 2, 0, 38);
  pen.quadraticCurveTo(-2, 2, -28, 0);
  pen.quadraticCurveTo(-2, -2, 0, -38);
  pen.fill();
  return image;
}

export function stardust(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const noop = () => {};
    return { summon: noop, reveal: noop, settle: noop, stop: noop };
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const gold = spark(GOLD);
  const lilac = spark(LILAC);
  const field = Array.from({ length: 82 }, (_, i) => ({
    x: random(), y: random(), size: (i % 6 ? 3 : 10) + random() * 6,
    speed: .6 + random(), phase: random() * TAU, sprite: i % 3 ? gold : lilac,
  }));
  let width = 0, height = 0, scale = 0;
  let frame = 0, last = 0, clock = 0;
  let visible = true, stopped = false;
  let effect = null, meteor = null, nextMeteor = 2800 + 3000 * random();

  function star(sprite, x, y, size, opacity) {
    ctx.globalAlpha = clamp(opacity);
    ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }

  function sky() {
    const count = Math.min(field.length, Math.ceil(width * height / 7900) + 12);
    const seconds = clock / 1000;
    for (let i = 0; i < count; i++) {
      const p = field[i];
      const phase = p.phase + seconds * p.speed;
      const y = ((p.y + 1 - (seconds * p.speed * .005) % 1) % 1) * height;
      const x = p.x * width + 7 * Math.sin(phase * .46);
      const light = .58 + .32 * Math.sin(phase * 1.5);
      star(p.sprite, x, y, p.size * (.78 + .38 * light), light);
    }
    if (effect || reduced.matches) return;
    if (clock >= nextMeteor) {
      meteor = { birth: clock, x: .52 + random() * .52, y: .03 + random() * .25 };
      nextMeteor = clock + 5700 + random() * 7400;
    }
    if (!meteor) return;
    const t = (clock - meteor.birth) / 920;
    if (t >= 1) { meteor = null; return; }
    const span = Math.min(width, 480);
    const x = meteor.x * width - span * .69 * t;
    const y = meteor.y * height + span * .36 * t;
    const tail = ctx.createLinearGradient(x, y, x + span * .23, y - span * .12);
    tail.addColorStop(0, '#fff0c5');
    tail.addColorStop(1, '#d7baff00');
    ctx.globalAlpha = .67 * Math.sin(t * Math.PI);
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + span * .23, y - span * .12);
    ctx.stroke();
    star(gold, x, y, 13, Math.sin(t * Math.PI));
  }

  function drawEffect() {
    const { burst, rare, color, sprite, birth, motes } = effect;
    const t = (clock - birth) / (burst ? 1200 : 1080);
    if (t >= (burst ? 1 : 1.2)) { effect = null; return; }
    const unit = Math.min(width, height * .72);
    const energy = burst ? (1 - t) ** 2 : smooth(clamp(t)) * clamp((1.2 - t) * 5);
    ctx.save();
    ctx.translate(width / 2, height * .46);
    ctx.globalCompositeOperation = 'lighter';
    const spread = unit * (burst ? .66 + t * .4 : .48 + energy * .18);
    const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, spread);
    bloom.addColorStop(0, color);
    bloom.addColorStop(.46, color + '99');
    bloom.addColorStop(1, color + '00');
    ctx.fillStyle = bloom;
    ctx.globalAlpha = energy * (rare ? .68 : .46);
    ctx.fillRect(-spread, -spread, 2 * spread, 2 * spread);

    if (burst) {
      for (let i = 0; i < (rare ? 3 : 1); i++) {
        const a = clamp((t - i * .085) * 1.32);
        if (a <= 0 || a >= 1) continue;
        const radius = unit * (.08 + .92 * (1 - (1 - a) ** 2));
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.strokeStyle = i === 1 ? GOLD : color;
        ctx.globalAlpha = .13 * (1 - a);
        ctx.lineWidth = 9 * (1 - a);
        ctx.stroke();
        ctx.globalAlpha = .67 * (1 - a) ** 2;
        ctx.lineWidth = 1.5 - a;
        ctx.stroke();
      }
    }

    for (const p of motes) {
      const age = (t - p.delay) / p.life;
      if (age <= 0 || age >= 1) continue;
      // Ray/rectangle intersection keeps the sources along all four edges in portrait.
      const edge = Math.min(width * .5 / Math.abs(p.dx),
        height * (p.dy < 0 ? .46 : .54) / Math.abs(p.dy));
      const reach = burst ? Math.max(edge * .95, unit * .6) * p.range : edge * 1.04;
      const progress = burst ? 1 - (1 - age) ** 3 : age ** 2.1;
      const angle = p.angle + progress * p.turn;
      const distance = reach * (burst ? progress : 1 - progress);
      const x = distance * Math.cos(angle), y = distance * Math.sin(angle);
      const alpha = clamp(age * 8) * clamp((1 - age) * (burst ? 1.9 : 5));
      const trail = burst ? .19 * (1 - age) ** 2 : .1 * Math.sin(age * Math.PI);
      const back = reach * (burst ? Math.max(0, progress - trail) : 1 - progress + trail);
      const from = angle - p.turn * trail;
      const mid = (back + distance) / 2;
      ctx.beginPath();
      ctx.moveTo(back * Math.cos(from), back * Math.sin(from));
      ctx.quadraticCurveTo(mid * Math.cos((angle + from) / 2),
        mid * Math.sin((angle + from) / 2), x, y);
      ctx.strokeStyle = p.accent ? GOLD : color;
      ctx.lineWidth = p.size * .075;
      ctx.globalAlpha = alpha * (p.accent ? .57 : .37);
      ctx.stroke();
      star(p.accent ? gold : sprite, x, y, p.size * (.65 + alpha * .52), alpha);
    }
    ctx.restore();
  }

  function paint() {
    ctx.clearRect(0, 0, width, height);
    sky();
    if (effect) drawEffect();
    ctx.globalAlpha = 1;
  }

  function awake() {
    return !stopped && visible && !document.hidden && width && height;
  }

  function tick(now) {
    frame = 0;
    if (!awake() || reduced.matches) return;
    if (now - last >= (effect ? 15 : 39)) {
      clock += now - last;
      last = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (reduced.matches) effect = meteor = null;
    if (!awake()) return;
    last = performance.now();
    paint();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }

  function resize() {
    if (stopped) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1200000 / (w * h || 1)));
    if (w === width && h === height && dpr === scale) return;
    width = w; height = h; scale = dpr;
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(w ? canvas.width / w : 1, 0, 0, h ? canvas.height / h : 1, 0, 0);
    refresh();
  }

  function play(burst, color, rare) {
    if (stopped || reduced.matches) return;
    if (!/^#[0-9a-f]{6}$/i.test(color)) color = GOLD;
    const count = Math.round((rare ? 112 : 72) * (width > 550 ? 1.25 : 1));
    const motes = Array.from({ length: count }, (_, i) => {
      const angle = TAU * (i + random()) / count;
      const delay = random() * (burst ? .17 : .48);
      return {
        angle, dx: Math.cos(angle), dy: Math.sin(angle), delay,
        life: (1 - delay) * (1 - random() * (burst ? .31 : .12)),
        turn: burst ? (random() - .5) * .21 : .52 + random() * .8,
        size: 4 + random() ** 2 * (rare ? 18 : 12),
        range: .6 + random() * .65, accent: rare && i % 4 === 0,
      };
    });
    meteor = null;
    if (burst) nextMeteor = Math.max(nextMeteor, clock + 3700);
    effect = { birth: clock, burst, rare, color, sprite: spark(color), motes };
    refresh();
  }

  const sizeObserver = window.ResizeObserver ? new ResizeObserver(resize) : null;
  const viewObserver = window.IntersectionObserver ? new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }) : null;
  sizeObserver?.observe(canvas);
  viewObserver?.observe(canvas);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', refresh);
  reduced.addEventListener('change', refresh);
  resize();

  return {
    summon: (color, rare) => play(false, color, rare),
    reveal: (color, rare) => play(true, color, rare),
    settle() {
      if (stopped) return;
      effect = meteor = null;
      nextMeteor = clock + 3500 + random() * 5000;
      refresh();
    },
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      sizeObserver?.disconnect();
      viewObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', refresh);
      reduced.removeEventListener('change', refresh);
      effect = meteor = null;
      ctx.clearRect(0, 0, width, height);
    },
  };
}
