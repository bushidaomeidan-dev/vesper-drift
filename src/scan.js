export function completePlanetScan(planet) {
  return {
    planet,
    credits: planet.rarity * 90 + (planet.scanValue || 0),
    crystal: !!planet.crystal,
    fuelScoop: planet.fuel ? 22 : 0
  };
}

export function completeAnomaly(anomaly) {
  const typeResults = {
    'derelict': { credits: 200, crystal: false, extraDays: 0 },
    'signal': { credits: 120, crystal: false, extraDays: 1 },
    'crystal-cluster': { credits: 300, crystal: true, extraDays: 0 }
  };
  const base = typeResults[anomaly.type] || { credits: 0, crystal: false, extraDays: 0 };
  return { anomaly, ...base };
}

export function inRange(ship, x, y, range = 70) {
  return Math.hypot(ship.x - x, ship.y - y) <= range;
}

export class Scanner {
  constructor(ship) {
    this.ship = ship;
    this.active = false;
    this.progress = 0;
    this.target = null;
    this.kind = null;
  }

  start(target, kind) {
    if (this.target !== target || this.kind !== kind) {
      this.progress = 0;
    }
    this.target = target;
    this.kind = kind;
    this.active = true;
  }

  cancel() {
    this.active = false;
    this.progress = 0;
    this.target = null;
    this.kind = null;
  }

  update(holding, dt) {
    if (this.active && holding && this.target) {
      const duration = this.kind === 'planet' ? 2.2 + this.target.rarity * 0.5 : 2.6;
      this.progress += (dt * this.ship.scanRate()) / duration;
      if (this.progress >= 1) {
        const target = this.target;
        const kind = this.kind;
        this.active = false;
        this.progress = 0;
        this.target = null;
        this.kind = null;
        return kind === 'planet' ? completePlanetScan(target) : completeAnomaly(target);
      }
      return null;
    }

    if (!holding) {
      this.progress = Math.max(0, this.progress - dt * 0.15);
      if (this.progress === 0) {
        this.active = false;
        this.target = null;
        this.kind = null;
      }
    }
    return null;
  }
}
