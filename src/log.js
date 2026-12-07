export class Log {
  constructor() {
    this.entries = [];
    this.worldsSurveyed = 0;
    this.crystalsRecovered = 0;
    this.quotaWorlds = 15;
    this.quotaCrystals = 3;
    this.daysPassed = 0;
    this.missionDays = 60;
    this.raritySum = 0;
    this.lastDiscovery = null;
    this.lastDiscoveryAt = 0;
  }

  addEntry(text, day = this.daysPassed) {
    this.entries.unshift({ text, day });
    if (this.entries.length > 40) {
      this.entries.length = 40;
    }
  }

  addDiscovery(result, ship) {
    const { planet, credits, crystal, fuelScoop = 0 } = result;
    ship.credits += credits;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + fuelScoop);
    planet.scanned = true;
    this.worldsSurveyed += 1;
    this.raritySum += planet.rarity || 1;
    if (crystal) {
      this.crystalsRecovered += 1;
    }
    this.lastDiscovery = { planet, credits, crystal: !!crystal, fuelScoop };
    this.lastDiscoveryAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

    let text = `Day ${this.daysPassed} — Surveyed ${planet.name} (${planet.type}): +${credits} cr`;
    if (crystal) text += ' · Vesper crystal recovered';
    if (fuelScoop > 0) text += ` · +${fuelScoop} fuel scooped`;
    this.addEntry(text, this.daysPassed);
  }

  addAnomaly(result, ship) {
    const { anomaly, credits = 0, crystal = false, extraDays = 0 } = result;
    ship.credits += credits;
    if (anomaly) anomaly.scanned = true;
    if (extraDays > 0) {
      this.daysPassed += extraDays;
    }
    if (crystal && this.crystalsRecovered < this.quotaCrystals) {
      this.crystalsRecovered += 1;
    }

    const type = anomaly ? anomaly.type : 'unknown';
    let text;
    if (type === 'derelict') {
      text = `Day ${this.daysPassed} — Salvaged derelict vessel: +${credits} cr`;
    } else if (type === 'signal') {
      text = `Day ${this.daysPassed} — Decoded distress signal: +${credits} cr (+${extraDays}d)`;
    } else if (type === 'crystal-cluster') {
      text = `Day ${this.daysPassed} — Harvested crystal cluster: +${credits} cr · Vesper crystal recovered`;
    } else {
      text = `Day ${this.daysPassed} — Surveyed anomaly (${type}): +${credits} cr`;
    }
    this.addEntry(text, this.daysPassed);
  }

  score(ship, win) {
    return ship.credits + this.raritySum * 40 + (win ? Math.max(0, this.missionDays - this.daysPassed) * 15 : 0);
  }

  checkWin() {
    return this.worldsSurveyed >= this.quotaWorlds && this.crystalsRecovered >= this.quotaCrystals;
  }

  checkLose() {
    return this.daysPassed > this.missionDays;
  }
}
