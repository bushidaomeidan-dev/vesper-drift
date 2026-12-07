import { RNG } from './rng.js';

const SYSTEM_NAMES = ['Vesper Prime', 'Caldera', 'Ithlune', 'Kaldan', 'Oryx', 'Zypher', 'Thorne', 'Mura', 'Drax', 'Selene', 'Veldara', 'Xylos', 'Pryme', 'Juno'];
const STAR_COLORS = ['#ffd9a0','#a0c8ff','#ffb0a0','#fff3c4','#c4b5fd','#fda4af'];
const PLANET_TYPES = [
    { name: 'Ocean', rarity: 1, color: '#1e90ff' },
    { name: 'Verdant', rarity: 1, color: '#228b22' },
    { name: 'Desert', rarity: 1, color: '#edc9af' },
    { name: 'Ice', rarity: 2, color: '#f0f8ff' },
    { name: 'Lava', rarity: 2, color: '#ff4500' },
    { name: 'Gas Giant', rarity: 3, color: '#da70d6', fuel: true, bands: true },
    { name: 'Ringed Giant', rarity: 4, color: '#ffd700', fuel: true, rings: true, bands: true },
    { name: 'Exotic', rarity: 5, color: '#9370db', crystal: true }
];
const ANOMALY_TYPES = ['derelict', 'signal', 'crystal-cluster'];

const FLAVORS = {
    'Ocean': ['Deep blue waves conceal ancient secrets.', 'Bioluminescent reefs glow in the dark.', 'Endless water hides colossal life forms.'],
    'Verdant': ['Lush jungles teem with unknown life.', 'Towering trees reach toward the sun.', 'Vibrant ecosystems thrive in the heat.'],
    'Desert': ['Scorching sands stretch beyond horizon.', 'Ancient rock formations weather the storms.', 'Dry winds howl through empty canyons.'],
    'Ice': ['Frozen plains sparkle under dim stars.', 'Glaciers carve paths through silent lands.', 'Bitter cold permeates every structure.'],
    'Lava': ['Rivers of molten rock sear the ground.', 'Volcanic plumes choke the thin air.', 'Eruptions create islands of new earth.'],
    'Gas Giant': ['Swirling clouds hide endless depths.', 'Powerful storms rage across the poles.', 'Atmosphere rich in harvestable fuel.'],
    'Ringed Giant': ['Majestic rings glisten with icy dust.', 'Gravity wells pull in cosmic debris.', 'Beautiful bands span the dark sky.'],
    'Exotic': ['Strange crystals pulse with energy.', 'Bizarre geometry defies known physics.', 'Neon skies shift in impossible patterns.']
};

export function createGalaxy(seed) {
    const rng = new RNG(seed);
    const systems = [];

    // System placement with separation
    for (let i = 0; i < 14; i++) {
        let x, y, valid = false;
        for (let attempt = 0; attempt < 40; attempt++) {
            x = rng.range(100, 1180);
            y = rng.range(100, 620);
            if (systems.every(s => Math.hypot(s.x - x, s.y - y) > 150)) {
                valid = true;
                break;
            }
        }
        systems.push({
            id: i,
            name: SYSTEM_NAMES[i],
            x, y,
            starColor: rng.pick(STAR_COLORS),
            planets: [],
            connections: [],
            stations: [],
            anomaly: null,
            hasStation: false,
            surveyed: false
        });
    }

    // Stations
    systems[0].stations.push('Refuel', 'Repair', 'Upgrade');
    systems[0].hasStation = true;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const sorted = [...systems].slice(1).sort((a, b) => dist(systems[0], b) - dist(systems[0], a));
    sorted[0].stations.push('Refuel', 'Repair', 'Upgrade');
    sorted[0].hasStation = true;
    sorted[1].stations.push('Refuel', 'Repair', 'Upgrade');
    sorted[1].hasStation = true;

    // Connectivity
    // 1. Prim MST
    const connected = [0];
    const unconnected = Array.from({length: 13}, (_, i) => i + 1);
    while (unconnected.length > 0) {
        let minD = Infinity, from = -1, to = -1;
        for (const i of connected) {
            for (const j of unconnected) {
                const d = dist(systems[i], systems[j]);
                if (d < minD) { minD = d; from = i; to = j; }
            }
        }
        systems[from].connections.push(to);
        systems[to].connections.push(from);
        connected.push(to);
        unconnected.splice(unconnected.indexOf(to), 1);
    }
    // 2. 4 extra nearest-neighbor lanes (deduped)
    for (let i = 0; i < 4; i++) {
        let s1 = rng.int(0, 14), s2 = rng.int(0, 14);
        if (s1 === s2) { i--; continue; }
        if (!systems[s1].connections.includes(s2)) {
            systems[s1].connections.push(s2);
            systems[s2].connections.push(s1);
        }
    }

    // Planets
    for (const sys of systems) {
        const numPlanets = rng.int(2, 6);
        for (let i = 0; i < numPlanets; i++) {
            // Rarity biased by distance
            const dFromStart = dist(sys, systems[0]);
            let type;
            if (dFromStart > 400 && rng.next() > 0.5) {
                 type = PLANET_TYPES[rng.int(4, 8)]; // Exotic/Gas/Ringed
            } else {
                 type = PLANET_TYPES[rng.int(0, 5)]; // Ocean/Verdant/Desert/Ice/Lava
            }
            
            sys.planets.push({
                ...type,
                type: type.name,
                rings: !!type.rings,
                bands: !!type.bands,
                fuel: !!type.fuel,
                crystal: !!type.crystal,
                name: generatePlanetName(rng),
                radius: type.name.includes('Giant') ? rng.range(30, 42) : rng.range(16, 26),
                distance: 90 + i * 55 + rng.range(0, 20),
                angle: rng.range(0, Math.PI * 2),
                speed: rng.range(0.001, 0.003) * (rng.next() > 0.5 ? 1 : -1),
                scanned: false,
                scanValue: type.rarity * 30 + rng.int(0, 61),
                temp: `${rng.int(100, 1000)} K`,
                gravity: `${rng.range(0.5, 3).toFixed(1)} g`,
                flavor: rng.pick(FLAVORS[type.name])
            });
        }
    }
    
    // Anomalies
    const anomalySystems = [...systems].slice(1).sort(() => rng.next() - 0.5).slice(0, 5);
    for (const sys of anomalySystems) {
        sys.anomaly = {
            type: rng.pick(ANOMALY_TYPES),
            x: rng.range(300, 980),
            y: rng.range(150, 550),
            scanned: false
        };
    }

    // Guarantee every seed is winnable (>= 4 crystal sources) and has >= 1 Ringed Giant
    const promotePlanet = (planet, type) => {
        planet.type = type.name;
        planet.rarity = type.rarity;
        planet.color = type.color;
        planet.rings = !!type.rings;
        planet.bands = !!type.bands;
        planet.fuel = !!type.fuel;
        planet.crystal = !!type.crystal;
        if (type.name.includes('Giant')) {
            planet.radius = Math.max(planet.radius, 34);
        }
        planet.scanValue = type.rarity * 30 + rng.int(0, 61);
        planet.flavor = rng.pick(FLAVORS[type.name]);
    };

    const outerSystems = [...systems].slice(1).sort((a, b) => dist(systems[0], b) - dist(systems[0], a));
    const ringedType = PLANET_TYPES.find(t => t.name === 'Ringed Giant');
    const exoticType = PLANET_TYPES.find(t => t.name === 'Exotic');

    if (!systems.some(s => s.planets.some(p => p.rings))) {
        const candidate = outerSystems[0].planets.find(p => !p.crystal) || outerSystems[0].planets[0];
        if (candidate) promotePlanet(candidate, ringedType);
    }

    let crystalCount = systems.reduce((n, s) => n + s.planets.filter(p => p.crystal).length + (s.anomaly?.type === 'crystal-cluster' ? 1 : 0), 0);
    for (const sys of outerSystems) {
        if (crystalCount >= 4) break;
        const candidate = sys.planets.find(p => !p.crystal && !p.rings);
        if (candidate) {
            promotePlanet(candidate, exoticType);
            crystalCount++;
        }
    }

    return systems;
}

function generatePlanetName(rng) {
    const pre = ['Ka', 'Vel', 'Tha', 'Mir', 'Sol', 'Nyx', 'Zor', 'Xen'];
    const suf = ['ara', 'une', 'ion', 'eth', 'os', 'ia', 'th', 'ar'];
    return rng.pick(pre) + rng.pick(suf);
}

export function lanePrice(a, b) {
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    return {
        fuel: Math.max(4, Math.round(d / 38)),
        days: 1 + Math.round(d / 420)
    };
}
