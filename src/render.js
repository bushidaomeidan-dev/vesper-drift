import { RNG } from './rng.js';
import { lanePrice } from './galaxy.js';
import { FUEL_PRICE, REPAIR_PRICE } from './ship.js';

const FONT_UI = '600 15px system-ui, -apple-system, sans-serif';
const FONT_SM = '500 13px system-ui, -apple-system, sans-serif';
const FONT_XS = '500 11px system-ui, -apple-system, sans-serif';
const FONT_MONO = '600 14px ui-monospace, SFMono-Regular, Menlo, monospace';
const FONT_TITLE = '700 24px system-ui, -apple-system, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
    this._bgCache = new Map();
  }

  _panel(x, y, w, h, radius = 10, fill = 'rgba(8,14,28,0.82)', stroke = 'rgba(120,200,255,0.35)') {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, radius);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _text(txt, x, y, font = FONT_UI, color = '#f1f5f9', align = 'left') {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(txt, x, y);
    ctx.restore();
  }

  _getSystemBg(system) {
    const key = system ? `${system.id}:${system.name}` : 'default';
    if (this._bgCache.has(key)) return this._bgCache.get(key);
    const rng = new RNG(`bg-${key}`);
    const layers = [
      { speed: 0.15, count: 90, size: 1, alpha: 0.45 },
      { speed: 0.35, count: 65, size: 1.4, alpha: 0.65 },
      { speed: 0.7, count: 35, size: 2, alpha: 0.9 }
    ].map(layer => ({
      ...layer,
      stars: Array.from({ length: layer.count }, () => ({
        x: rng.range(0, this.width),
        y: rng.range(0, this.height),
        twinkle: rng.range(0, Math.PI * 2),
        tint: rng.next() > 0.8 ? '#bae6fd' : '#ffffff'
      }))
    }));
    const nebulae = Array.from({ length: 3 }, () => ({
      x: rng.range(180, this.width - 180),
      y: rng.range(120, this.height - 120),
      r: rng.range(180, 320),
      alpha: rng.range(0.06, 0.12)
    }));
    const data = { layers, nebulae };
    this._bgCache.set(key, data);
    return data;
  }

  _hexToRgba(hex, alpha) {
    const h = (hex || '#7dd3fc').replace('#', '');
    const num = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  drawBackground(system, time = 0) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, '#040711');
    grad.addColorStop(0.5, '#070d1f');
    grad.addColorStop(1, '#050914');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    const bg = this._getSystemBg(system);
    const tint = system?.starColor || '#7dd3fc';

    for (const neb of bg.nebulae) {
      const ng = ctx.createRadialGradient(neb.x, neb.y, 10, neb.x, neb.y, neb.r);
      ng.addColorStop(0, this._hexToRgba(tint, neb.alpha));
      ng.addColorStop(0.55, this._hexToRgba('#38bdf8', neb.alpha * 0.45));
      ng.addColorStop(1, 'rgba(5,9,20,0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const layer of bg.layers) {
      for (const s of layer.stars) {
        const sx = (s.x + time * layer.speed * 4) % this.width;
        const pulse = 0.75 + 0.25 * Math.sin(time * 1.4 + s.twinkle);
        ctx.globalAlpha = layer.alpha * pulse;
        ctx.fillStyle = s.tint;
        ctx.fillRect(sx, s.y, layer.size, layer.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawPlanetBody(planet, x, y, starX, starY) {
    const ctx = this.ctx;
    const r = planet.radius;
    const dx = starX - x;
    const dy = starY - y;
    const d = Math.hypot(dx, dy) || 1;
    const lx = x + (dx / d) * r * 0.45;
    const ly = y + (dy / d) * r * 0.45;

    if (planet.rings) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(253, 224, 150, 0.52)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.75, r * 0.48, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180, 210, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.05, r * 0.56, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(lx, ly, r * 0.12, x, y, r * 1.25);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.22, planet.color);
    grad.addColorStop(0.78, this._hexToRgba(planet.color, 0.72));
    grad.addColorStop(1, '#040814');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    if (planet.bands) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let i = -3; i <= 3; i += 2) {
        ctx.fillRect(x - r, y + i * (r * 0.22), r * 2, r * 0.14);
      }
      ctx.fillStyle = 'rgba(15,23,42,0.18)';
      for (let i = -2; i <= 2; i += 2) {
        ctx.fillRect(x - r, y + i * (r * 0.22), r * 2, r * 0.11);
      }
    } else if (planet.type === 'Ice') {
      ctx.fillStyle = 'rgba(240,249,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.78, r * 0.75, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.8, r * 0.7, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (planet.type === 'Lava') {
      const prng = new RNG(planet.name);
      ctx.strokeStyle = 'rgba(255, 175, 64, 0.85)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        const a = prng.range(0, Math.PI * 2);
        ctx.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2);
        ctx.lineTo(x + Math.cos(a + 0.5) * r * 0.75, y + Math.sin(a + 0.5) * r * 0.75);
        ctx.stroke();
      }
    } else {
      const prng = new RNG(planet.name);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      for (let i = 0; i < 7; i++) {
        const ang = prng.range(0, Math.PI * 2);
        const dist = prng.range(0, r * 0.65);
        const cr = prng.range(r * 0.1, r * 0.24);
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, cr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Terminator shadow on far side from star
    const shade = ctx.createRadialGradient(lx, ly, r * 0.4, x - (dx / d) * r * 0.65, y - (dy / d) * r * 0.65, r * 1.35);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(0.65, 'rgba(2,6,18,0.28)');
    shade.addColorStop(1, 'rgba(2,6,18,0.78)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();

    if (planet.rings) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(253, 224, 150, 0.72)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.75, r * 0.48, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180, 210, 255, 0.48)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.05, r * 0.56, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    if (planet.crystal) {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawDiscoveryCard(log) {
    if (!log.lastDiscovery) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - log.lastDiscoveryAt >= 8000) return;

    const d = log.lastDiscovery;
    const p = d.planet;
    const x = 18;
    const y = this.height - 188;
    const w = 365;
    const h = 136;
    this._panel(x, y, w, h, 10, 'rgba(8,14,28,0.9)', 'rgba(56,189,248,0.55)');

    const stars = '★'.repeat(p.rarity || 1) + '☆'.repeat(Math.max(0, 5 - (p.rarity || 1)));
    this._text('DISCOVERY LOGGED', x + 14, y + 22, FONT_XS, '#38bdf8');
    this._text(stars, x + w - 14, y + 22, FONT_SM, '#fbbf24', 'right');
    this._text(`${p.name} — ${p.type}`, x + 14, y + 46, '700 17px system-ui, sans-serif', '#f8fafc');
    this._text(`Temp: ${p.temp}   Gravity: ${p.gravity}`, x + 14, y + 67, FONT_XS, '#94a3b8');
    this._text(p.flavor, x + 14, y + 88, FONT_XS, '#cbd5e1');

    let reward = `+${d.credits} cr`;
    if (d.crystal) reward += '  ·  Vesper Crystal!';
    if (d.fuelScoop > 0) reward += `  ·  +${d.fuelScoop} Fuel`;
    this._text(reward, x + 14, y + 115, FONT_MONO, d.crystal ? '#c084fc' : '#34d399');
  }

  _drawHUD(game) {
    const { ship, log, currentSystem } = game;
    const ctx = this.ctx;

    // Top bar
    this._panel(14, 12, 920, 44, 10);
    const fuelPct = Math.max(0, Math.min(1, ship.fuel / ship.maxFuel));
    const hullPct = Math.max(0, Math.min(1, ship.hull / ship.maxHull));

    this._text('FUEL', 28, 30, FONT_XS, '#94a3b8');
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(68, 22, 104, 10);
    ctx.fillStyle = fuelPct < 0.25 ? '#f87171' : '#38bdf8';
    ctx.fillRect(68, 22, 104 * fuelPct, 10);
    this._text(`${Math.ceil(ship.fuel)}/${ship.maxFuel}`, 68, 47, FONT_MONO, '#e2e8f0');

    this._text('HULL', 194, 30, FONT_XS, '#94a3b8');
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(234, 22, 84, 10);
    ctx.fillStyle = hullPct < 0.35 ? '#f87171' : '#34d399';
    ctx.fillRect(234, 22, 84 * hullPct, 10);
    this._text(`${Math.ceil(ship.hull)}%`, 234, 47, FONT_MONO, '#e2e8f0');

    this._text(`CREDITS  ${ship.credits} cr`, 348, 39, FONT_MONO, '#fbbf24');
    this._text(`DAY  ${log.daysPassed}/${log.missionDays}`, 528, 39, FONT_MONO, '#e2e8f0');
    this._text(`WORLDS  ${log.worldsSurveyed}/${log.quotaWorlds}`, 654, 39, FONT_MONO, '#38bdf8');
    this._text(`CRYSTALS  ${log.crystalsRecovered}/${log.quotaCrystals}`, 796, 39, FONT_MONO, '#c084fc');

    // Right panel: system name + minimap + latest 5 log entries
    const rx = this.width - 314;
    const ry = 12;
    const rw = 300;
    const rh = 344;
    this._panel(rx, ry, rw, rh, 10);
    this._text(currentSystem.name.toUpperCase(), rx + 14, ry + 26, FONT_UI, currentSystem.starColor);
    if (currentSystem.hasStation) {
      this._text('STATION', rx + rw - 14, ry + 26, FONT_XS, '#fbbf24', 'right');
    }

    // Minimap
    const mx = rx + rw / 2;
    const my = ry + 108;
    const scale = 0.21;
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,18,0.75)';
    ctx.strokeStyle = 'rgba(120,200,255,0.22)';
    ctx.beginPath();
    ctx.arc(mx, my, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = currentSystem.starColor;
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fill();

    for (const p of currentSystem.planets) {
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.arc(mx, my, p.distance * scale, 0, Math.PI * 2);
      ctx.stroke();

      const px = mx + Math.cos(p.angle) * p.distance * scale;
      const py = my + Math.sin(p.angle) * p.distance * scale;
      ctx.fillStyle = p.scanned ? '#34d399' : p.color;
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    const sx = mx + (ship.x - game.starPos.x) * scale;
    const sy = my + (ship.y - game.starPos.y) * scale;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Latest 5 log entries
    this._text("CAPTAIN'S LOG", rx + 14, ry + 196, FONT_XS, '#38bdf8');
    const latest = log.entries.slice(0, 5);
    latest.forEach((entry, idx) => {
      const ly = ry + 216 + idx * 24;
      const clipped = entry.text.length > 42 ? entry.text.slice(0, 41) + '…' : entry.text;
      this._text(clipped, rx + 14, ly, FONT_XS, idx === 0 ? '#f8fafc' : '#94a3b8');
    });

    // Bottom hint bar
    this._panel(14, this.height - 42, this.width - 28, 30, 8);
    const hint = currentSystem.hasStation
      ? 'WASD/Arrows Fly · Space Brake · Click Waypoint · Hold E Scan · F Dock Station · M Chart · L Log · H Help'
      : 'WASD/Arrows Fly · Space Brake · Click Waypoint · Hold E Scan · M Chart · L Log · H Help · Esc Pause';
    this._text(hint, this.width / 2, this.height - 22, FONT_XS, '#cbd5e1', 'center');
  }

  drawSystem(game, time = 0) {
    const ctx = this.ctx;
    const sys = game.currentSystem;
    const { x: starX, y: starY } = game.starPos;

    this.drawBackground(sys, time);

    // Orbit rings
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
    ctx.lineWidth = 1;
    for (const p of sys.planets) {
      ctx.beginPath();
      ctx.arc(starX, starY, p.distance, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Star
    const corona = ctx.createRadialGradient(starX, starY, 6, starX, starY, 64);
    corona.addColorStop(0, '#ffffff');
    corona.addColorStop(0.28, sys.starColor);
    corona.addColorStop(0.6, this._hexToRgba(sys.starColor, 0.25));
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(starX, starY, 64, 0, Math.PI * 2);
    ctx.fill();

    // Station marker
    if (sys.hasStation) {
      const stX = starX + 180;
      const stY = starY + 140;
      ctx.save();
      ctx.translate(stX, stY);
      ctx.rotate(time * 0.25);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.restore();
      this._text('STATION [F]', stX, stY + 26, FONT_XS, '#fbbf24', 'center');
    }

    // Anomaly marker
    if (sys.anomaly && !sys.anomaly.scanned) {
      const ax = sys.anomaly.x;
      const ay = sys.anomaly.y;
      const pulse = 1 + 0.18 * Math.sin(time * 4);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#c084fc';
      ctx.fillStyle = 'rgba(192,132,252,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      this._text(`ANOMALY: ${sys.anomaly.type.toUpperCase()}`, ax, ay + 24, FONT_XS, '#d8b4fe', 'center');
    }

    // Planets
    for (const p of sys.planets) {
      const pos = game.planetPos(p);
      this._drawPlanetBody(p, pos.x, pos.y, starX, starY);
      const sub = p.scanned ? p.type : 'Uncharted';
      const labelColor = p.scanned ? '#34d399' : '#e2e8f0';
      this._text(`${p.name} · ${sub}`, pos.x, pos.y + p.radius + 16, FONT_XS, labelColor, 'center');
    }

    // Waypoint
    if (game.input.waypoint) {
      const wp = game.input.waypoint;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.moveTo(game.ship.x, game.ship.y);
      ctx.lineTo(wp.x, wp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ship particles + ship hull
    const ship = game.ship;
    for (const pt of ship.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / 0.5);
      ctx.fillStyle = pt.life > 0.25 ? '#fbbf24' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flameLen = 14 + Math.sin(time * 40) * 4;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flameLen, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-14, 11);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this._text('ISV MERIDIAN', ship.x, ship.y - 20, FONT_XS, '#7dd3fc', 'center');

    // Scanner progress arc around target
    if (game.scanner.active && game.scanner.target) {
      const target = game.scanner.target;
      const tPos = game.scanner.kind === 'planet' ? game.planetPos(target) : { x: target.x, y: target.y };
      const ringR = game.scanner.kind === 'planet' ? target.radius + 14 : 26;
      const prog = Math.max(0, Math.min(1, game.scanner.progress));

      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tPos.x, tPos.y, ringR + 5 * Math.sin(time * 6), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(tPos.x, tPos.y, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();

      this._text(`SCANNING ${Math.round(prog * 100)}%`, tPos.x, tPos.y - ringR - 10, FONT_MONO, '#38bdf8', 'center');
    }

    this._drawDiscoveryCard(game.log);
    this._drawHUD(game);
  }

  drawChart(game, time = 0) {
    const ctx = this.ctx;
    const current = game.currentSystem;
    const mouse = game.input.mouse;

    this.drawBackground(current, time);

    this._panel(16, 14, this.width - 32, 46, 10);
    this._text('STAR CHART', 32, 43, FONT_TITLE, '#38bdf8');
    this._text(`FUEL ${Math.ceil(game.ship.fuel)}/${game.ship.maxFuel}   ·   DAY ${game.log.daysPassed}/${game.log.missionDays}`, 230, 43, FONT_MONO, '#e2e8f0');
    this._text('Click a connected system to jump · M/Esc back', this.width - 32, 43, FONT_SM, '#cbd5e1', 'right');

    // Lanes
    const drawn = new Set();
    for (const sys of game.systems) {
      for (const cid of sys.connections) {
        const key = sys.id < cid ? `${sys.id}-${cid}` : `${cid}-${sys.id}`;
        if (drawn.has(key)) continue;
        drawn.add(key);
        const other = game.systems[cid];
        const isCurrentLane = sys.id === current.id || other.id === current.id;

        ctx.save();
        ctx.strokeStyle = isCurrentLane ? 'rgba(56, 189, 248, 0.72)' : 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = isCurrentLane ? 2.2 : 1;
        ctx.beginPath();
        ctx.moveTo(sys.x, sys.y);
        ctx.lineTo(other.x, other.y);
        ctx.stroke();
        ctx.restore();

        if (isCurrentLane) {
          const price = lanePrice(sys, other);
          const mx = (sys.x + other.x) / 2;
          const my = (sys.y + other.y) / 2;
          const affordable = game.ship.fuel >= price.fuel;
          this._panel(mx - 34, my - 11, 68, 22, 6, 'rgba(8,14,28,0.9)', affordable ? 'rgba(251,191,36,0.55)' : 'rgba(248,113,113,0.55)');
          this._text(`${price.fuel}f · ${price.days}d`, mx, my + 4, FONT_XS, affordable ? '#fbbf24' : '#f87171', 'center');
        }
      }
    }

    // Nodes
    for (const sys of game.systems) {
      const hovered = Math.hypot(mouse.x - sys.x, mouse.y - sys.y) <= 24;
      const isCurrent = sys.id === current.id;
      const isConnected = current.connections.includes(sys.id);

      if (isCurrent) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 18 + Math.sin(time * 4) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (sys.hasStation) {
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (hovered) {
        ctx.save();
        ctx.strokeStyle = isConnected ? '#34d399' : '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sys.x, sys.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = sys.starColor;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, 9, 0, Math.PI * 2);
      ctx.fill();
      if (sys.surveyed) {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();

      const label = sys.surveyed ? `✓ ${sys.name}` : sys.name;
      this._text(label, sys.x, sys.y + 26, FONT_XS, isCurrent ? '#38bdf8' : sys.surveyed ? '#34d399' : '#e2e8f0', 'center');
    }
  }

  drawStation(game, time = 0) {
    const ctx = this.ctx;
    this.drawSystem(game, time);
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(0, 0, this.width, this.height);

    const pw = 660;
    const ph = 420;
    const px = (this.width - pw) / 2;
    const py = (this.height - ph) / 2;
    this._panel(px, py, pw, ph, 14, 'rgba(8,14,28,0.94)', 'rgba(251,191,36,0.55)');

    const ship = game.ship;
    const sys = game.currentSystem;
    this._text(`STATION SERVICES — ${sys.name.toUpperCase()}`, px + 28, py + 42, FONT_TITLE, '#fbbf24');
    this._text(
      `CREDITS: ${ship.credits} cr   ·   FUEL: ${Math.ceil(ship.fuel)}/${ship.maxFuel}   ·   HULL: ${Math.ceil(ship.hull)}%`,
      px + 28,
      py + 74,
      FONT_MONO,
      '#e2e8f0'
    );

    const missingFuel = Math.max(0, Math.ceil(ship.maxFuel - ship.fuel));
    const refuelCost = missingFuel * FUEL_PRICE;
    const tankPrice = ship.upgradePrice('tank');
    const scanPrice = ship.upgradePrice('scanner');
    const engPrice = ship.upgradePrice('engine');

    const rows = [
      { key: '[1]', label: `Refuel Full (+${missingFuel} fuel)`, cost: missingFuel > 0 ? `${refuelCost} cr` : 'FULL', ok: missingFuel > 0 && ship.credits >= FUEL_PRICE },
      { key: '[2]', label: 'Repair Hull to 100%', cost: ship.hull < ship.maxHull ? `${REPAIR_PRICE} cr` : 'MAX', ok: ship.hull < ship.maxHull && ship.credits >= REPAIR_PRICE },
      { key: '[3]', label: `Fuel Tank Tier ${ship.tiers.tank} -> ${Math.min(3, ship.tiers.tank + 1)}`, cost: tankPrice ? `${tankPrice} cr` : 'MAX', ok: tankPrice !== null && ship.credits >= tankPrice },
      { key: '[4]', label: `Scanner Tier ${ship.tiers.scanner} -> ${Math.min(3, ship.tiers.scanner + 1)}`, cost: scanPrice ? `${scanPrice} cr` : 'MAX', ok: scanPrice !== null && ship.credits >= scanPrice },
      { key: '[5]', label: `Engine Tier ${ship.tiers.engine} -> ${Math.min(3, ship.tiers.engine + 1)}`, cost: engPrice ? `${engPrice} cr` : 'MAX', ok: engPrice !== null && ship.credits >= engPrice }
    ];

    rows.forEach((row, i) => {
      const ry = py + 108 + i * 50;
      this._panel(px + 24, ry, pw - 48, 40, 8, 'rgba(15,23,42,0.72)', row.ok ? 'rgba(56,189,248,0.35)' : 'rgba(148,163,184,0.2)');
      this._text(row.key, px + 40, ry + 26, FONT_MONO, '#fbbf24');
      this._text(row.label, px + 88, ry + 26, FONT_UI, '#f1f5f9');
      this._text(row.cost, px + pw - 42, ry + 26, FONT_MONO, row.ok ? '#34d399' : '#94a3b8', 'right');
    });

    this._text('1-5 buy · Esc undock', px + pw / 2, py + ph - 24, FONT_SM, '#cbd5e1', 'center');
  }

  drawLog(game, time = 0) {
    const ctx = this.ctx;
    this.drawSystem(game, time);
    ctx.fillStyle = 'rgba(4, 8, 18, 0.76)';
    ctx.fillRect(0, 0, this.width, this.height);

    const pw = 820;
    const ph = 540;
    const px = (this.width - pw) / 2;
    const py = (this.height - ph) / 2;
    this._panel(px, py, pw, ph, 14, 'rgba(8,14,28,0.95)', 'rgba(56,189,248,0.45)');

    this._text("CAPTAIN'S LOG", px + 28, py + 42, FONT_TITLE, '#38bdf8');
    this._text(
      `Day ${game.log.daysPassed}/${game.log.missionDays} · Worlds ${game.log.worldsSurveyed}/${game.log.quotaWorlds} · Crystals ${game.log.crystalsRecovered}/${game.log.quotaCrystals}`,
      px + pw - 28,
      py + 42,
      FONT_MONO,
      '#e2e8f0',
      'right'
    );

    const entries = game.log.entries.slice(0, 14);
    entries.forEach((e, i) => {
      this._text(e.text, px + 28, py + 84 + i * 30, FONT_SM, i === 0 ? '#f8fafc' : '#cbd5e1');
    });

    this._text('Esc / L back', px + pw / 2, py + ph - 22, FONT_SM, '#94a3b8', 'center');
  }

  drawHelp(game, time = 0) {
    const ctx = this.ctx;
    this.drawSystem(game, time);
    ctx.fillStyle = 'rgba(4, 8, 18, 0.76)';
    ctx.fillRect(0, 0, this.width, this.height);

    const pw = 760;
    const ph = 490;
    const px = (this.width - pw) / 2;
    const py = (this.height - ph) / 2;
    this._panel(px, py, pw, ph, 14, 'rgba(8,14,28,0.95)', 'rgba(56,189,248,0.45)');

    this._text('FLIGHT & SURVEY MANUAL', px + 28, py + 42, FONT_TITLE, '#38bdf8');
    const lines = [
      ['W / Up', 'Main thruster forward (uses fuel)'],
      ['S / Down', 'Retro thruster reverse (uses fuel)'],
      ['A / D or Left / Right', 'Rotate ship'],
      ['Space', 'Inertial brake'],
      ['Click in space', 'Set autopilot waypoint'],
      ['Hold E near target', 'Scan planet or deep-space anomaly'],
      ['M', 'Open Star Chart to jump between systems'],
      ['F', 'Dock at Station (refuel, repair, upgrades)'],
      ['L / H', "Captain's Log / Help"],
      ['Esc', 'Pause or close overlay']
    ];
    lines.forEach(([k, v], i) => {
      const ly = py + 88 + i * 31;
      this._text(k, px + 34, ly, FONT_MONO, '#fbbf24');
      this._text(v, px + 260, ly, FONT_SM, '#e2e8f0');
    });

    this._text(
      `MISSION GOAL: Survey ${game.log.quotaWorlds} worlds and recover ${game.log.quotaCrystals} Vesper crystals within ${game.log.missionDays} days.`,
      px + pw / 2,
      py + ph - 54,
      FONT_UI,
      '#34d399',
      'center'
    );
    this._text('Esc / H back', px + pw / 2, py + ph - 22, FONT_SM, '#94a3b8', 'center');
  }

  drawTitle(game, time = 0) {
    const ctx = this.ctx;
    this.drawSystem(game, time);
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(0, 0, this.width, this.height);

    const pw = 640;
    const ph = 360;
    const px = (this.width - pw) / 2;
    const py = (this.height - ph) / 2;
    this._panel(px, py, pw, ph, 16, 'rgba(8,14,28,0.92)', 'rgba(56,189,248,0.55)');

    this._text('VESPER DRIFT', this.width / 2, py + 76, '800 46px system-ui, -apple-system, sans-serif', '#f8fafc', 'center');
    this._text('DEEP SURVEY', this.width / 2, py + 110, '600 18px ui-monospace, monospace', '#38bdf8', 'center');

    this._text('Pilot the ISV Meridian across 14 uncharted star systems.', this.width / 2, py + 166, FONT_UI, '#cbd5e1', 'center');
    this._text('Survey 15 worlds & recover 3 Vesper crystals before Day 60.', this.width / 2, py + 196, FONT_UI, '#cbd5e1', 'center');
    this._text('Scoop fuel from gas giants, decode anomalies, and upgrade at stations.', this.width / 2, py + 226, FONT_SM, '#94a3b8', 'center');

    this._text('Press Enter to begin', this.width / 2, py + 300, '700 20px system-ui, -apple-system, sans-serif', '#fbbf24', 'center');
  }

  drawEnd(game, win, time = 0) {
    const ctx = this.ctx;
    this.drawSystem(game, time);
    ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
    ctx.fillRect(0, 0, this.width, this.height);

    const pw = 560;
    const ph = 350;
    const px = (this.width - pw) / 2;
    const py = (this.height - ph) / 2;
    this._panel(px, py, pw, ph, 16, 'rgba(8,14,28,0.94)', win ? 'rgba(52,211,153,0.65)' : 'rgba(248,113,113,0.65)');

    this._text(win ? 'SURVEY COMPLETE' : 'MISSION LOST', this.width / 2, py + 66, '800 34px system-ui, -apple-system, sans-serif', win ? '#34d399' : '#f87171', 'center');

    const { log, ship } = game;
    const rows = [
      `Worlds Surveyed: ${log.worldsSurveyed} / ${log.quotaWorlds}`,
      `Vesper Crystals: ${log.crystalsRecovered} / ${log.quotaCrystals}`,
      `Days Elapsed: ${log.daysPassed} / ${log.missionDays}`,
      `Remaining Credits: ${ship.credits} cr`
    ];
    rows.forEach((line, i) => {
      this._text(line, this.width / 2, py + 124 + i * 32, FONT_MONO, '#e2e8f0', 'center');
    });

    const finalScore = log.score(ship, win);
    this._text(`FINAL SCORE: ${finalScore}`, this.width / 2, py + 272, '700 22px ui-monospace, monospace', '#fbbf24', 'center');
    this._text('Press R to restart', this.width / 2, py + 316, FONT_UI, '#cbd5e1', 'center');
  }

  drawPausedOverlay() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
    ctx.fillRect(0, 0, this.width, this.height);
    this._panel(this.width / 2 - 170, this.height / 2 - 60, 340, 120, 12, 'rgba(8,14,28,0.94)', 'rgba(56,189,248,0.55)');
    this._text('PAUSED', this.width / 2, this.height / 2 - 6, FONT_TITLE, '#38bdf8', 'center');
    this._text('Press Esc to resume', this.width / 2, this.height / 2 + 28, FONT_SM, '#cbd5e1', 'center');
  }
}
