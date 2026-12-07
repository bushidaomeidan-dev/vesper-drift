export const FUEL_PRICE = 2;
export const REPAIR_PRICE = 120;
export const UPGRADE_PRICES = [150, 300];

const ENGINE_MULTS = [1, 1.35, 1.8];
const SCAN_RATES = [1, 1.6, 2.4];
const TANK_CAPS = [100, 150, 220];

export class Ship {
  constructor() {
    this.x = 520;
    this.y = 430;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.fuel = 100;
    this.maxFuel = 100;
    this.credits = 500;
    this.hull = 100;
    this.maxHull = 100;
    this.thrusting = false;
    this.reverse = false;
    this.particles = [];
    this.tiers = { tank: 1, scanner: 1, engine: 1 };
  }

  update(keys, dt) {
    const k = keys || {};
    const engineMult = ENGINE_MULTS[this.tiers.engine - 1];

    if (k.a || k.left) this.angle -= 2.6 * dt;
    if (k.d || k.right) this.angle += 2.6 * dt;

    this.thrusting = false;
    this.reverse = false;

    if ((k.w || k.up) && this.fuel > 0) {
      this.thrusting = true;
      this.vx += Math.cos(this.angle) * 140 * engineMult * dt;
      this.vy += Math.sin(this.angle) * 140 * engineMult * dt;
      this.fuel = Math.max(0, this.fuel - 3.2 * dt);
    }

    if ((k.s || k.down) && this.fuel > 0) {
      this.reverse = true;
      this.vx -= Math.cos(this.angle) * 70 * dt;
      this.vy -= Math.sin(this.angle) * 70 * dt;
      this.fuel = Math.max(0, this.fuel - 1.6 * dt);
    }

    if (k.space) {
      const brake = Math.max(0, 1 - 2.2 * dt);
      this.vx *= brake;
      this.vy *= brake;
    }

    const drag = Math.max(0, 1 - 0.12 * dt);
    this.vx *= drag;
    this.vy *= drag;

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 260) {
      const s = 260 / speed;
      this.vx *= s;
      this.vy *= s;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const margin = 24;
    if (this.x < margin) {
      this.x = margin;
      this.vx = 0;
    } else if (this.x > 1280 - margin) {
      this.x = 1280 - margin;
      this.vx = 0;
    }
    if (this.y < margin) {
      this.y = margin;
      this.vy = 0;
    } else if (this.y > 720 - margin) {
      this.y = 720 - margin;
      this.vy = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    if (this.thrusting) {
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      for (let i = 0; i < 2; i++) {
        const jitter = (Math.random() - 0.5) * 36;
        const speedBack = 70 + Math.random() * 50;
        this.particles.push({
          x: this.x - cos * 14 + (Math.random() - 0.5) * 4,
          y: this.y - sin * 14 + (Math.random() - 0.5) * 4,
          vx: this.vx - cos * speedBack - sin * jitter,
          vy: this.vy - sin * speedBack + cos * jitter,
          life: 0.5
        });
      }
    }
  }

  scanRate() {
    return SCAN_RATES[this.tiers.scanner - 1];
  }

  refuelFull() {
    const missing = Math.max(0, this.maxFuel - this.fuel);
    if (missing <= 0 || this.credits < FUEL_PRICE) return 0;
    const unitsNeeded = Math.ceil(missing);
    const affordableUnits = Math.floor(this.credits / FUEL_PRICE);
    const unitsBought = Math.min(unitsNeeded, affordableUnits);
    if (unitsBought <= 0) return 0;
    const spent = unitsBought * FUEL_PRICE;
    this.credits -= spent;
    this.fuel = Math.min(this.maxFuel, this.fuel + unitsBought);
    return spent;
  }

  repair() {
    if (this.hull >= this.maxHull || this.credits < REPAIR_PRICE) return false;
    this.credits -= REPAIR_PRICE;
    this.hull = this.maxHull;
    return true;
  }

  upgradePrice(track) {
    const tier = this.tiers[track];
    if (!tier || tier >= 3) return null;
    return UPGRADE_PRICES[tier - 1];
  }

  upgrade(track) {
    const price = this.upgradePrice(track);
    if (price === null || this.credits < price) return false;
    this.credits -= price;
    this.tiers[track] += 1;
    if (track === 'tank') {
      this.maxFuel = TANK_CAPS[this.tiers.tank - 1];
      this.fuel = Math.min(this.maxFuel, this.fuel + 50);
    }
    return true;
  }
}
