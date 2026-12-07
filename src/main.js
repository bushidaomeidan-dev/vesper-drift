import { createGalaxy, lanePrice } from './galaxy.js';
import { Ship } from './ship.js';
import { Log } from './log.js';
import { Scanner } from './scan.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { AudioSys } from './audio.js';
import { setupShots } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'vesper-drift-1';
const shot = params.get('shot');

export class Game {
  constructor(canvas) {
    this.systems = createGalaxy(seed);
    this.ship = new Ship();
    this.log = new Log();
    this.scanner = new Scanner(this.ship);
    this.input = new Input();
    this.input.attach(canvas);
    this.renderer = new Renderer(canvas);
    this.audio = new AudioSys();

    this.currentSystemId = 0;
    this.state = 'TITLE';
    this.starPos = { x: 640, y: 360 };
    this.ship.x = 520;
    this.ship.y = 430;
    this.time = 0;

    this.log.addEntry('Mission started: survey 15 worlds, recover 3 Vesper crystals in 60 days.', 0);
  }

  get currentSystem() {
    return this.systems[this.currentSystemId];
  }

  planetPos(planet) {
    return {
      x: this.starPos.x + Math.cos(planet.angle) * planet.distance,
      y: this.starPos.y + Math.sin(planet.angle) * planet.distance
    };
  }

  nearestScannable() {
    const sys = this.currentSystem;
    let bestPlanet = null;
    let bestDist = Infinity;

    for (const p of sys.planets) {
      if (p.scanned) continue;
      const pos = this.planetPos(p);
      const d = Math.hypot(this.ship.x - pos.x, this.ship.y - pos.y);
      const reach = Math.max(70, p.radius + 38);
      if (d <= reach && d < bestDist) {
        bestDist = d;
        bestPlanet = p;
      }
    }
    if (bestPlanet) {
      return { target: bestPlanet, kind: 'planet' };
    }

    if (sys.anomaly && !sys.anomaly.scanned) {
      const d = Math.hypot(this.ship.x - sys.anomaly.x, this.ship.y - sys.anomaly.y);
      if (d <= 70) {
        return { target: sys.anomaly, kind: 'anomaly' };
      }
    }
    return null;
  }

  _nearestStationSystem() {
    const visited = new Set([this.currentSystemId]);
    const queue = [this.currentSystemId];
    while (queue.length > 0) {
      const id = queue.shift();
      const sys = this.systems[id];
      if (sys.hasStation) return sys;
      for (const nextId of sys.connections) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push(nextId);
        }
      }
    }
    return this.systems[0];
  }

  _updateAutopilot(axes, dt) {
    if (axes.w || axes.a || axes.s || axes.d || axes.up || axes.down || axes.left || axes.right || axes.space) {
      this.input.waypoint = null;
      return axes;
    }
    const wp = this.input.waypoint;
    if (!wp) return axes;

    if (wp.target) {
      if (wp.kind === 'planet') {
        const pos = this.planetPos(wp.target);
        wp.x = pos.x;
        wp.y = pos.y;
      } else if (wp.kind === 'anomaly') {
        wp.x = wp.target.x;
        wp.y = wp.target.y;
      }
    }

    const dx = wp.x - this.ship.x;
    const dy = wp.y - this.ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(this.ship.vx, this.ship.vy);
    if (dist <= 26) {
      if (speed < 10) {
        this.input.waypoint = null;
        return axes;
      }
      return { ...axes, space: true };
    }

    const ux = dx / dist;
    const uy = dy / dist;
    const alongTarget = this.ship.vx * ux + this.ship.vy * uy;
    const awayComp = Math.hypot(this.ship.vx - alongTarget * ux, this.ship.vy - alongTarget * uy);
    const headingSpeed = this.ship.vx * Math.cos(this.ship.angle) + this.ship.vy * Math.sin(this.ship.angle);

    const desiredSpeed = Math.min(240, Math.max(30, dist * 1.2));
    const desired = Math.atan2(dy, dx);
    let diff = desired - this.ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const auto = { ...axes };
    if (diff < -0.06) auto.a = true;
    else if (diff > 0.06) auto.d = true;

    const overspeed = speed > desiredSpeed * 1.15;
    const movingAway = alongTarget < -12 || awayComp > Math.max(35, desiredSpeed * 0.65);
    const sharpTurnAtSpeed = Math.abs(diff) > 0.55 && speed > 45;

    if (overspeed || movingAway || sharpTurnAtSpeed) {
      auto.space = true;
    } else if (Math.abs(diff) < 0.35 && headingSpeed < desiredSpeed && this.ship.fuel > 0) {
      auto.w = true;
    }
    return auto;
  }

  update(dt) {
    this.time += dt;
    const click = this.input.consumeClick();

    if (this.state === 'TITLE') {
      if (this.input.pressed('Enter') || this.input.pressed('NumpadEnter')) {
        this.audio.init();
        this.state = 'SYSTEM';
      }
      this.input.endFrame();
      return;
    }

    if (this.state === 'SYSTEM') {
      if (click) {
        const sys = this.currentSystem;
        let locked = null;
        let bestDist = Infinity;
        for (const p of sys.planets) {
          const pos = this.planetPos(p);
          const d = Math.hypot(click.x - pos.x, click.y - pos.y);
          const pickRadius = Math.max(48, p.radius + 20);
          if (d <= pickRadius && d < bestDist) {
            bestDist = d;
            locked = { x: pos.x, y: pos.y, target: p, kind: 'planet' };
          }
        }
        if (!locked && sys.anomaly) {
          const d = Math.hypot(click.x - sys.anomaly.x, click.y - sys.anomaly.y);
          if (d <= 48) {
            locked = { x: sys.anomaly.x, y: sys.anomaly.y, target: sys.anomaly, kind: 'anomaly' };
          }
        }
        this.input.waypoint = locked || { x: click.x, y: click.y };
      }

      const axes = this._updateAutopilot(this.input.axis(), dt);
      this.ship.update(axes, dt);

      const sys = this.currentSystem;
      for (const p of sys.planets) {
        p.angle += p.speed * dt * 8;
      }

      const holding = !!this.input.keys.KeyE;
      const inActiveRange = () => {
        if (!this.scanner.target) return false;
        if (this.scanner.kind === 'planet') {
          const pos = this.planetPos(this.scanner.target);
          const reach = Math.max(70, this.scanner.target.radius + 38) + 18;
          return Math.hypot(this.ship.x - pos.x, this.ship.y - pos.y) <= reach;
        }
        return Math.hypot(this.ship.x - this.scanner.target.x, this.ship.y - this.scanner.target.y) <= 88;
      };

      if (holding) {
        if (!this.scanner.active || !inActiveRange()) {
          const found = this.nearestScannable();
          if (found) {
            this.scanner.start(found.target, found.kind);
          }
        }
      }

      const scanningNow = holding && this.scanner.active && inActiveRange();
      if (scanningNow) {
        this.audio.scanTick(this.scanner.progress);
      }

      const result = this.scanner.update(scanningNow, dt);
      if (result) {
        if (result.planet) {
          this.log.addDiscovery(result, this.ship);
          sys.surveyed = sys.planets.every(p => p.scanned);
        } else {
          this.log.addAnomaly(result, this.ship);
        }
        this.audio.discovery();
        if (this.log.checkWin()) {
          this.state = 'WIN';
          this.input.endFrame();
          return;
        }
        if (this.log.checkLose()) {
          this.state = 'LOSE';
          this.input.endFrame();
          return;
        }
      }

      if (this.ship.fuel <= 0 && !scanningNow) {
        if (!sys.hasStation) {
          if (this.ship.credits < 20) {
            this.log.addEntry(`Day ${this.log.daysPassed} — Stranded out of fuel away from station.`, this.log.daysPassed);
            this.audio.error();
            this.state = 'LOSE';
            this.input.endFrame();
            return;
          }
          const rescueSys = this._nearestStationSystem();
          const towCost = Math.min(150, this.ship.credits - 20);
          this.ship.credits -= towCost;
          this.log.daysPassed += 2;
          this.currentSystemId = rescueSys.id;
          this.ship.x = 520;
          this.ship.y = 430;
          this.ship.vx = 0;
          this.ship.vy = 0;
          this.input.waypoint = null;
          this.scanner.cancel();
          this.log.addEntry(`Day ${this.log.daysPassed} — Emergency tow to ${rescueSys.name} (-${towCost} cr, +2d)`, this.log.daysPassed);
          this.audio.error();
          if (this.log.checkLose()) {
            this.state = 'LOSE';
            this.input.endFrame();
            return;
          }
        } else if (this.ship.credits < 2) {
          this.log.addEntry(`Day ${this.log.daysPassed} — Tanks empty and insufficient credits to refuel.`, this.log.daysPassed);
          this.audio.error();
          this.state = 'LOSE';
          this.input.endFrame();
          return;
        }
      }

      if (this.input.pressed('KeyM')) {
        this.state = 'CHART';
      } else if (this.input.pressed('KeyF')) {
        if (this.currentSystem.hasStation) {
          this.state = 'STATION';
        } else {
          this.log.addEntry('No station in this system.', this.log.daysPassed);
          this.audio.error();
        }
      } else if (this.input.pressed('KeyL')) {
        this.state = 'LOG';
      } else if (this.input.pressed('KeyH')) {
        this.state = 'HELP';
      } else if (this.input.pressed('Escape')) {
        this.state = 'PAUSED';
      }
    } else if (this.state === 'CHART') {
      if (click) {
        const cur = this.currentSystem;
        for (const cid of cur.connections) {
          const target = this.systems[cid];
          if (Math.hypot(click.x - target.x, click.y - target.y) <= 26) {
            const price = lanePrice(cur, target);
            if (this.ship.fuel < price.fuel) {
              this.log.addEntry(`Not enough fuel to jump to ${target.name} (need ${price.fuel}).`, this.log.daysPassed);
              this.audio.error();
            } else {
              this.ship.fuel -= price.fuel;
              this.log.daysPassed += price.days;
              this.currentSystemId = target.id;
              this.ship.x = 520;
              this.ship.y = 430;
              this.ship.vx = 0;
              this.ship.vy = 0;
              this.input.waypoint = null;
              this.scanner.cancel();
              this.log.addEntry(`Day ${this.log.daysPassed} — Jumped to ${target.name} (-${price.fuel} fuel, +${price.days}d)`, this.log.daysPassed);
              this.audio.jump();
              this.state = this.log.checkLose() ? 'LOSE' : 'SYSTEM';
            }
            break;
          }
        }
      }
      if (this.input.pressed('KeyM') || this.input.pressed('Escape')) {
        this.state = 'SYSTEM';
      }
    } else if (this.state === 'STATION') {
      if (this.input.pressed('Digit1')) {
        const spent = this.ship.refuelFull();
        if (spent > 0) {
          this.log.addEntry(`Day ${this.log.daysPassed} — Refueled ship (-${spent} cr)`, this.log.daysPassed);
          this.audio.buy();
        } else {
          this.audio.error();
        }
      } else if (this.input.pressed('Digit2')) {
        if (this.ship.repair()) {
          this.log.addEntry(`Day ${this.log.daysPassed} — Hull repaired (-120 cr)`, this.log.daysPassed);
          this.audio.buy();
        } else {
          this.audio.error();
        }
      } else if (this.input.pressed('Digit3')) {
        if (this.ship.upgrade('tank')) {
          this.log.addEntry(`Day ${this.log.daysPassed} — Upgraded fuel tank to Tier ${this.ship.tiers.tank}`, this.log.daysPassed);
          this.audio.buy();
        } else {
          this.audio.error();
        }
      } else if (this.input.pressed('Digit4')) {
        if (this.ship.upgrade('scanner')) {
          this.log.addEntry(`Day ${this.log.daysPassed} — Upgraded scanner to Tier ${this.ship.tiers.scanner}`, this.log.daysPassed);
          this.audio.buy();
        } else {
          this.audio.error();
        }
      } else if (this.input.pressed('Digit5')) {
        if (this.ship.upgrade('engine')) {
          this.log.addEntry(`Day ${this.log.daysPassed} — Upgraded engine to Tier ${this.ship.tiers.engine}`, this.log.daysPassed);
          this.audio.buy();
        } else {
          this.audio.error();
        }
      } else if (this.input.pressed('Escape') || this.input.pressed('KeyF')) {
        this.state = 'SYSTEM';
      }
    } else if (this.state === 'LOG') {
      if (this.input.pressed('Escape') || this.input.pressed('KeyL')) {
        this.state = 'SYSTEM';
      }
    } else if (this.state === 'HELP') {
      if (this.input.pressed('Escape') || this.input.pressed('KeyH')) {
        this.state = 'SYSTEM';
      }
    } else if (this.state === 'PAUSED') {
      if (this.input.pressed('Escape')) {
        this.state = 'SYSTEM';
      }
    } else if (this.state === 'WIN' || this.state === 'LOSE') {
      if (this.input.pressed('KeyR')) {
        location.reload();
      }
    }

    this.input.endFrame();
  }

  draw() {
    switch (this.state) {
      case 'TITLE':
        this.renderer.drawTitle(this, this.time);
        break;
      case 'SYSTEM':
        this.renderer.drawSystem(this, this.time);
        break;
      case 'PAUSED':
        this.renderer.drawSystem(this, this.time);
        this.renderer.drawPausedOverlay();
        break;
      case 'CHART':
        this.renderer.drawChart(this, this.time);
        break;
      case 'STATION':
        this.renderer.drawStation(this, this.time);
        break;
      case 'LOG':
        this.renderer.drawLog(this, this.time);
        break;
      case 'HELP':
        this.renderer.drawHelp(this, this.time);
        break;
      case 'WIN':
        this.renderer.drawEnd(this, true, this.time);
        break;
      case 'LOSE':
        this.renderer.drawEnd(this, false, this.time);
        break;
    }
  }
}

function boot() {
  const canvas = document.getElementById('game');
  if (!canvas) return;
  const game = new Game(canvas);
  window.__vesperDrift = game;

  if (shot) {
    setupShots(game, shot);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    if (!shot) {
      game.update(dt);
    }
    game.draw();
    requestAnimationFrame(frame);
  }
  game.draw();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
