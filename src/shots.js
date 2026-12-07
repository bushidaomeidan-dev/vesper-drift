import { completePlanetScan } from './scan.js';

function collectOtherPlanets(game, primarySys, count) {
  const list = [];
  for (const p of primarySys.planets) {
    if (!p.scanned && list.length < count) {
      list.push({ sys: primarySys, planet: p });
    }
  }
  for (const sys of game.systems) {
    if (sys.id === primarySys.id) continue;
    for (const p of sys.planets) {
      if (!p.scanned && list.length < count) {
        list.push({ sys, planet: p });
      }
    }
    if (list.length >= count) break;
  }
  return list;
}

export function setupShots(game, shot) {
  const { log, ship, scanner } = game;

  if (shot === 'cover') {
    let targetSys = game.systems.find(s => s.planets.some(p => p.type === 'Ringed Giant'));
    let targetPlanet = targetSys?.planets.find(p => p.type === 'Ringed Giant');
    if (!targetSys) {
      targetSys = game.systems.find(s => s.planets.some(p => p.type === 'Gas Giant')) || game.systems[0];
      targetPlanet = targetSys.planets.find(p => p.type === 'Gas Giant') || targetSys.planets[0];
    }

    game.currentSystemId = targetSys.id;
    log.daysPassed = 6;
    ship.fuel = 74;

    const others = [];
    for (const p of targetSys.planets) {
      if (p !== targetPlanet && others.length < 3) others.push(p);
    }
    if (others.length < 3) {
      for (const sys of game.systems) {
        if (sys.id === targetSys.id) continue;
        for (const p of sys.planets) {
          if (p !== targetPlanet && others.length < 3) others.push(p);
        }
        if (others.length >= 3) break;
      }
    }
    for (const p of others) {
      log.addDiscovery(completePlanetScan(p), ship);
    }

    const pos = game.planetPos(targetPlanet);
    ship.x = pos.x - 70;
    ship.y = pos.y + 30;
    ship.angle = Math.atan2(pos.y - ship.y, pos.x - ship.x);
    scanner.start(targetPlanet, 'planet');
    scanner.progress = 0.62;
    log.lastDiscoveryAt = performance.now();
    game.state = 'SYSTEM';
  } else if (shot === 'chart') {
    const stationSys = game.systems.find(s => s.hasStation) || game.systems[0];
    game.currentSystemId = stationSys.id;
    log.daysPassed = 9;
    ship.fuel = 82;

    let surveyedCount = 0;
    for (const sys of game.systems) {
      if (surveyedCount >= 3) break;
      for (const p of sys.planets) {
        if (!p.scanned) {
          log.addDiscovery(completePlanetScan(p), ship);
        }
      }
      sys.surveyed = true;
      surveyedCount++;
    }
    game.state = 'CHART';
  } else if (shot === 'survey') {
    const exoticSys = game.systems.find(s => s.planets.some(p => p.type === 'Exotic')) || game.systems[0];
    const exotic = exoticSys.planets.find(p => p.type === 'Exotic') || exoticSys.planets[0];
    game.currentSystemId = exoticSys.id;
    log.daysPassed = 14;
    ship.fuel = 68;

    const extras = collectOtherPlanets(game, exoticSys, 3).filter(x => x.planet !== exotic).slice(0, 2);
    for (const item of extras) {
      log.addDiscovery(completePlanetScan(item.planet), ship);
    }
    log.addDiscovery(completePlanetScan(exotic), ship);
    exoticSys.surveyed = exoticSys.planets.every(p => p.scanned);

    const pos = game.planetPos(exotic);
    ship.x = pos.x - 58;
    ship.y = pos.y + 24;
    ship.angle = Math.atan2(pos.y - ship.y, pos.x - ship.x);
    log.lastDiscoveryAt = performance.now();
    game.state = 'SYSTEM';
  } else if (shot === 'station') {
    const stationSys = game.systems.find(s => s.hasStation) || game.systems[0];
    game.currentSystemId = stationSys.id;
    ship.credits = 840;
    ship.fuel = 38;
    ship.hull = 76;
    log.daysPassed = 11;
    log.addEntry(`Day 11 — Docked at ${stationSys.name} Station`, 11);
    game.state = 'STATION';
  }
}
