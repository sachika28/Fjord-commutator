(function () {
  window.GFC = window.GFC || {};

  const CHANNEL_TOP = 76;
  const CHANNEL_BOTTOM = 564;

  // Deterministic pseudo-random helper so every level has consistent, fair, tested layouts
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCrystalLine(startX, endX, y, step, kindCycle) {
    const list = [];
    let i = 0;
    for (let x = startX; x <= endX; x += step) {
      const kind = kindCycle[i % kindCycle.length];
      list.push({ x, y, kind, collected: false });
      i++;
    }
    return list;
  }

  const LEVELS = [
    // LEVEL 1: Basic Alignment
    {
      id: 1,
      name: 'Basic Alignment',
      shortDesc: 'Learn rotor rotation & brush alignment.',
      length: 2500,
      timeLimit: 75,
      rotors: 1,
      baseRpm: 120,
      cycleSec: 6.2,
      drainA: 0.75,
      drainB: 0.65,
      hint: 'Move with WASD/Arrows. When the rotor flashes red/amber, press E (or click the brush!) to flip alignment and keep DC flowing.',
      icebergs: [],
      walls: [],
      spinners: [],
      fallingRate: 0,
      crystals: [
        ...makeCrystalLine(500, 1100, 320, 150, ['A', 'B']),
        ...makeCrystalLine(1300, 2100, 250, 160, ['A', 'B']),
        ...makeCrystalLine(1450, 2050, 390, 200, ['B', 'A'])
      ],
      powerups: []
    },

    // LEVEL 2: Dual Battery Challenge
    {
      id: 2,
      name: 'Dual Battery Challenge',
      shortDesc: 'Balance Battery A & Battery B gauges.',
      length: 3000,
      timeLimit: 80,
      rotors: 1,
      baseRpm: 150,
      cycleSec: 5.4,
      drainA: 1.85,
      drainB: 1.75,
      hint: 'Watch Battery A (Cyan) & Battery B (Amber)! Collect matching crystals to keep both powered. Steady steering saves power.',
      icebergs: [
        { x: 920, y: 210, r: 30, vx: 0, vy: 0 },
        { x: 1450, y: 420, r: 34, vx: 0, vy: 0 },
        { x: 1980, y: 290, r: 32, vx: 0, vy: 0 },
        { x: 2450, y: 380, r: 30, vx: 0, vy: 0 }
      ],
      walls: [],
      spinners: [],
      fallingRate: 0,
      crystals: [
        ...makeCrystalLine(420, 2650, 165, 240, ['A', 'A', 'B']),
        ...makeCrystalLine(540, 2650, 470, 240, ['B', 'B', 'A']),
        { x: 1700, y: 320, kind: 'DUAL', collected: false }
      ],
      powerups: []
    },

    // LEVEL 3: Moving Icebergs
    {
      id: 3,
      name: 'Moving Icebergs',
      shortDesc: 'Dodge drifting icebergs with faster rotors.',
      length: 3400,
      timeLimit: 85,
      rotors: 1,
      baseRpm: 185,
      cycleSec: 4.8,
      drainA: 1.65,
      drainB: 1.65,
      hint: 'Moving icebergs patrol the channel! Avoid collisions—impacts drain both batteries and knock brushes out of phase.',
      icebergs: [
        { x: 680, y: 220, r: 34, vx: 0, vy: 95, minY: 130, maxY: 500 },
        { x: 1050, y: 450, r: 38, vx: 0, vy: -110, minY: 130, maxY: 500 },
        { x: 1420, y: 300, r: 36, vx: 45, vy: 105, minX: 1280, maxX: 1580, minY: 125, maxY: 510 },
        { x: 1850, y: 180, r: 40, vx: 0, vy: 130, minY: 135, maxY: 505 },
        { x: 2200, y: 480, r: 35, vx: -50, vy: -120, minX: 2050, maxX: 2350, minY: 130, maxY: 505 },
        { x: 2620, y: 310, r: 42, vx: 0, vy: 145, minY: 140, maxY: 500 },
        { x: 2980, y: 220, r: 36, vx: 0, vy: -135, minY: 135, maxY: 505 }
      ],
      walls: [],
      spinners: [],
      fallingRate: 0,
      crystals: [
        ...makeCrystalLine(480, 3050, 320, 260, ['A', 'B']),
        { x: 1240, y: 150, kind: 'A', collected: false },
        { x: 1640, y: 490, kind: 'B', collected: false },
        { x: 2420, y: 150, kind: 'DUAL', collected: false }
      ],
      powerups: []
    },

    // LEVEL 4: Split Fjord
    {
      id: 4,
      name: 'Split Fjord',
      shortDesc: 'Two separate lanes & dual commutator targets.',
      length: 3800,
      timeLimit: 95,
      rotors: 2,
      baseRpm: 195,
      cycleSec: 5.0,
      drainA: 1.7,
      drainB: 1.75,
      hint: 'Dual Targets & Split Fjord! Press Q (or click a rotor widget) to switch targets, and E to flip brushes on each.',
      icebergs: [
        { x: 950, y: 185, r: 28, vx: 0, vy: 85, minY: 125, maxY: 255 },
        { x: 1480, y: 455, r: 30, vx: 0, vy: -95, minY: 385, maxY: 515 },
        { x: 2150, y: 185, r: 32, vx: 0, vy: 95, minY: 125, maxY: 255 },
        { x: 2700, y: 440, r: 32, vx: 0, vy: -105, minY: 385, maxY: 515 },
        { x: 3260, y: 320, r: 36, vx: 0, vy: 125, minY: 140, maxY: 500 }
      ],
      // Glacier ridge dividing Upper Lane (76..285) and Lower Lane (355..564) with crossover gaps
      walls: [
        { x: 640, y: 290, w: 620, h: 60 },
        { x: 1500, y: 290, w: 680, h: 60 },
        { x: 2420, y: 290, w: 660, h: 60 }
      ],
      spinners: [],
      fallingRate: 0,
      crystals: [
        ...makeCrystalLine(720, 1200, 185, 220, ['A', 'A']),
        ...makeCrystalLine(720, 1200, 455, 220, ['B', 'B']),
        ...makeCrystalLine(1600, 2100, 185, 230, ['B', 'A']),
        ...makeCrystalLine(1600, 2100, 455, 230, ['A', 'B']),
        { x: 1380, y: 320, kind: 'DUAL', collected: false },
        { x: 2300, y: 320, kind: 'DUAL', collected: false },
        ...makeCrystalLine(2500, 3000, 185, 220, ['A', 'B']),
        ...makeCrystalLine(2500, 3000, 455, 220, ['B', 'A'])
      ],
      powerups: []
    },

    // LEVEL 5: Energy Rush
    {
      id: 5,
      name: 'Energy Rush',
      shortDesc: 'Use High-Speed Dash & gather crystal chains.',
      length: 4400,
      timeLimit: 78,
      rotors: 1,
      baseRpm: 225,
      cycleSec: 4.2,
      drainA: 2.35,
      drainB: 2.05,
      hint: 'Press SPACE (or Dash button) for High-Speed Dash! It spends Battery A—chain energy crystals along the rush to stay charged.',
      icebergs: [
        { x: 750, y: 320, r: 44, vx: 0, vy: 150, minY: 135, maxY: 505 },
        { x: 1180, y: 200, r: 40, vx: 0, vy: -160, minY: 135, maxY: 505 },
        { x: 1620, y: 430, r: 42, vx: 70, vy: 145, minX: 1480, maxX: 1760, minY: 135, maxY: 505 },
        { x: 2100, y: 300, r: 46, vx: 0, vy: 175, minY: 140, maxY: 500 },
        { x: 2560, y: 200, r: 42, vx: 0, vy: -170, minY: 135, maxY: 505 },
        { x: 3020, y: 420, r: 46, vx: -65, vy: 165, minX: 2880, maxX: 3180, minY: 140, maxY: 500 },
        { x: 3520, y: 280, r: 44, vx: 0, vy: 185, minY: 135, maxY: 505 },
        { x: 3940, y: 360, r: 40, vx: 0, vy: -180, minY: 135, maxY: 505 }
      ],
      walls: [],
      spinners: [],
      fallingRate: 0,
      crystals: [
        ...makeCrystalLine(440, 1040, 200, 150, ['A', 'B', 'A']),
        ...makeCrystalLine(1120, 1820, 440, 150, ['B', 'A', 'B']),
        ...makeCrystalLine(1900, 2700, 190, 160, ['A', 'B']),
        ...makeCrystalLine(2800, 3600, 450, 160, ['B', 'A']),
        { x: 1500, y: 320, kind: 'DUAL', collected: false },
        { x: 2400, y: 320, kind: 'DUAL', collected: false },
        { x: 3320, y: 320, kind: 'DUAL', collected: false },
        { x: 3800, y: 220, kind: 'A', collected: false },
        { x: 3800, y: 420, kind: 'B', collected: false }
      ],
      powerups: []
    },

    // LEVEL 6: Frozen Maze
    {
      id: 6,
      name: 'Frozen Maze',
      shortDesc: 'Narrow ice corridors & rotating barriers.',
      length: 4200,
      timeLimit: 100,
      rotors: 1,
      baseRpm: 235,
      cycleSec: 4.0,
      drainA: 1.85,
      drainB: 1.85,
      hint: 'Navigate tight glacier maze walls and rotating ice turbine blades! Time your dashes through spinning gaps.',
      icebergs: [
        { x: 1850, y: 320, r: 30, vx: 0, vy: 115, minY: 150, maxY: 490 },
        { x: 3450, y: 240, r: 32, vx: 0, vy: -120, minY: 145, maxY: 495 }
      ],
      walls: [
        // Chicane maze barriers
        { x: 620, y: 76, w: 70, h: 290 },
        { x: 980, y: 274, w: 70, h: 290 },
        { x: 1360, y: 76, w: 70, h: 260 },
        { x: 1360, y: 440, w: 70, h: 124 },
        { x: 2120, y: 220, w: 420, h: 55 },
        { x: 2120, y: 385, w: 420, h: 55 },
        { x: 2920, y: 76, w: 75, h: 270 },
        { x: 3260, y: 294, w: 75, h: 270 }
      ],
      spinners: [
        { x: 1700, y: 320, len: 125, speed: 1.55, blades: 2, angle: 0 },
        { x: 2720, y: 320, len: 145, speed: -1.75, blades: 3, angle: 0.7 },
        { x: 3680, y: 320, len: 140, speed: 1.9, blades: 2, angle: 1.2 }
      ],
      fallingRate: 0,
      crystals: [
        { x: 655, y: 440, kind: 'A', collected: false },
        { x: 1015, y: 175, kind: 'B', collected: false },
        { x: 1395, y: 385, kind: 'DUAL', collected: false },
        ...makeCrystalLine(2180, 2480, 330, 140, ['A', 'B']),
        { x: 2330, y: 140, kind: 'B', collected: false },
        { x: 2330, y: 500, kind: 'A', collected: false },
        { x: 2955, y: 430, kind: 'A', collected: false },
        { x: 3295, y: 185, kind: 'B', collected: false },
        { x: 3680, y: 150, kind: 'DUAL', collected: false }
      ],
      powerups: []
    },

    // LEVEL 7: Double Rotor Challenge
    {
      id: 7,
      name: 'Double Rotor Challenge',
      shortDesc: 'Synchronize two fast rotors simultaneously.',
      length: 4300,
      timeLimit: 95,
      rotors: 2,
      baseRpm: 260,
      cycleSec: 3.6,
      drainA: 1.95,
      drainB: 2.15,
      hint: 'Both rotors spin fast with staggered phase shifts! Use Q+E or click either rotor chip/ring directly to lock DC.',
      icebergs: [
        { x: 760, y: 200, r: 36, vx: 0, vy: 130, minY: 135, maxY: 505 },
        { x: 1200, y: 440, r: 38, vx: 0, vy: -140, minY: 135, maxY: 505 },
        { x: 1720, y: 300, r: 40, vx: 55, vy: 135, minX: 1600, maxX: 1860, minY: 135, maxY: 505 },
        { x: 2240, y: 190, r: 36, vx: 0, vy: 155, minY: 135, maxY: 505 },
        { x: 2760, y: 450, r: 42, vx: -60, vy: -150, minX: 2620, maxX: 2900, minY: 135, maxY: 505 },
        { x: 3320, y: 320, r: 38, vx: 0, vy: 165, minY: 140, maxY: 500 },
        { x: 3780, y: 210, r: 38, vx: 0, vy: -165, minY: 135, maxY: 505 }
      ],
      walls: [
        { x: 1460, y: 280, w: 120, h: 80 },
        { x: 2980, y: 280, w: 140, h: 80 }
      ],
      spinners: [
        { x: 2480, y: 320, len: 125, speed: 1.75, blades: 2, angle: 0.4 }
      ],
      fallingRate: 0,
      crystals: [
        ...makeCrystalLine(460, 3800, 175, 380, ['A', 'B']),
        ...makeCrystalLine(640, 3800, 465, 380, ['B', 'A']),
        { x: 1520, y: 150, kind: 'DUAL', collected: false },
        { x: 3050, y: 490, kind: 'DUAL', collected: false }
      ],
      powerups: []
    },

    // LEVEL 8: Iceberg Storm
    {
      id: 8,
      name: 'Iceberg Storm',
      shortDesc: 'Falling glacier shards & emergency power-ups.',
      length: 4500,
      timeLimit: 95,
      rotors: 2,
      baseRpm: 270,
      cycleSec: 3.7,
      drainA: 2.05,
      drainB: 2.05,
      hint: 'Watch for pulsing red target rings—falling glacier shards crash there! Grab glowing green Emergency Cells to recharge & shield.',
      icebergs: [
        { x: 740, y: 240, r: 40, vx: 0, vy: 145, minY: 140, maxY: 500 },
        { x: 1180, y: 410, r: 42, vx: 0, vy: -155, minY: 140, maxY: 500 },
        { x: 1680, y: 320, r: 44, vx: 65, vy: 145, minX: 1540, maxX: 1840, minY: 140, maxY: 500 },
        { x: 2220, y: 220, r: 42, vx: 0, vy: 165, minY: 140, maxY: 500 },
        { x: 2780, y: 420, r: 44, vx: -65, vy: -160, minX: 2640, maxX: 2940, minY: 140, maxY: 500 },
        { x: 3360, y: 300, r: 46, vx: 0, vy: 170, minY: 145, maxY: 495 },
        { x: 3880, y: 230, r: 42, vx: 0, vy: -170, minY: 140, maxY: 500 }
      ],
      walls: [],
      spinners: [],
      fallingRate: 1.45, // seconds between falling shard spawns
      crystals: [
        ...makeCrystalLine(500, 4050, 210, 360, ['A', 'B']),
        ...makeCrystalLine(680, 4050, 430, 360, ['B', 'A'])
      ],
      powerups: [
        { x: 1420, y: 320, kind: 'EMERGENCY', collected: false },
        { x: 2520, y: 180, kind: 'EMERGENCY', collected: false },
        { x: 3620, y: 440, kind: 'EMERGENCY', collected: false }
      ]
    },

    // LEVEL 9: Extreme Fjord
    {
      id: 9,
      name: 'Extreme Fjord',
      shortDesc: '3 rotors, spinning blades, storm & tight battery.',
      length: 5000,
      timeLimit: 110,
      rotors: 3,
      baseRpm: 295,
      cycleSec: 3.4,
      drainA: 2.35,
      drainB: 2.35,
      hint: 'Triple Commutator Sector! Keep all 3 rotors synced (Q/E or click), weave past rotating blades & falling ice, and ration every dash.',
      icebergs: [
        { x: 860, y: 200, r: 36, vx: 0, vy: 155, minY: 135, maxY: 505 },
        { x: 1420, y: 420, r: 38, vx: 60, vy: -155, minX: 1290, maxX: 1550, minY: 135, maxY: 505 },
        { x: 2450, y: 210, r: 38, vx: 0, vy: 165, minY: 135, maxY: 505 },
        { x: 3280, y: 410, r: 42, vx: -60, vy: -165, minX: 3140, maxX: 3420, minY: 135, maxY: 505 },
        { x: 4080, y: 320, r: 42, vx: 0, vy: 180, minY: 140, maxY: 500 },
        { x: 4460, y: 220, r: 38, vx: 0, vy: -180, minY: 140, maxY: 500 }
      ],
      walls: [
        { x: 1050, y: 76, w: 65, h: 250 },
        { x: 1880, y: 285, w: 380, h: 65 },
        { x: 2860, y: 310, w: 65, h: 254 },
        { x: 3680, y: 76, w: 65, h: 240 }
      ],
      spinners: [
        { x: 1680, y: 320, len: 130, speed: 1.95, blades: 2, angle: 0 },
        { x: 2660, y: 320, len: 140, speed: -2.05, blades: 3, angle: 0.9 },
        { x: 3880, y: 320, len: 135, speed: 2.2, blades: 3, angle: 1.6 }
      ],
      fallingRate: 1.75,
      crystals: [
        ...makeCrystalLine(520, 4600, 165, 360, ['A', 'B']),
        ...makeCrystalLine(700, 4600, 470, 360, ['B', 'A']),
        { x: 2070, y: 170, kind: 'DUAL', collected: false },
        { x: 2070, y: 470, kind: 'DUAL', collected: false }
      ],
      powerups: [
        { x: 1320, y: 320, kind: 'EMERGENCY', collected: false },
        { x: 3060, y: 180, kind: 'EMERGENCY', collected: false },
        { x: 4280, y: 450, kind: 'EMERGENCY', collected: false }
      ]
    },

    // LEVEL 10: Final Glacier Boss
    {
      id: 10,
      name: 'Final Glacier Boss',
      shortDesc: 'Synchronize the Giant Core Dynamo to 100%!',
      isBoss: true,
      length: 1360,
      timeLimit: 135,
      rotors: 3,
      baseRpm: 320,
      cycleSec: 3.3,
      drainA: 2.15,
      drainB: 2.15,
      hint: 'FINAL BOSS: Keep all 3 Dynamo Nodes synchronized (E/Q or click) to charge the Giant Glacier Core to 100% while dodging giant icebergs!',
      boss: {
        x: 920,
        y: 320,
        radius: 108,
        chargeRatePerRotor: 2.55 // ~7.65%/s when all 3 synced -> ~14s of full sync, or ~22-35s realistic fight
      },
      icebergs: [
        // Orbiting / sweeping giant arena icebergs
        { x: 640, y: 170, r: 42, vx: 90, vy: 130, minX: 280, maxX: 1180, minY: 120, maxY: 520 },
        { x: 740, y: 470, r: 44, vx: -105, vy: -125, minX: 280, maxX: 1180, minY: 120, maxY: 520 },
        { x: 480, y: 320, r: 38, vx: 85, vy: -145, minX: 240, maxX: 820, minY: 125, maxY: 515 },
        { x: 1080, y: 200, r: 40, vx: -75, vy: 150, minX: 740, maxX: 1240, minY: 125, maxY: 515 }
      ],
      walls: [],
      spinners: [
        { x: 920, y: 320, len: 195, speed: 0.95, blades: 2, angle: 0 }
      ],
      fallingRate: 1.9,
      crystals: [
        { x: 300, y: 155, kind: 'A', collected: false },
        { x: 300, y: 485, kind: 'B', collected: false },
        { x: 620, y: 140, kind: 'B', collected: false },
        { x: 620, y: 500, kind: 'A', collected: false },
        { x: 1160, y: 160, kind: 'A', collected: false },
        { x: 1160, y: 480, kind: 'B', collected: false }
      ],
      powerups: [
        { x: 520, y: 320, kind: 'EMERGENCY', collected: false },
        { x: 1190, y: 320, kind: 'EMERGENCY', collected: false }
      ]
    }
  ];

  // Deep-clone helper so restarting a level gets fresh mutable arrays
  function getLevelConfig(levelNum) {
    const idx = Math.max(0, Math.min(LEVELS.length - 1, levelNum - 1));
    const src = LEVELS[idx];
    const clone = JSON.parse(JSON.stringify(src));
    clone.channelTop = CHANNEL_TOP;
    clone.channelBottom = CHANNEL_BOTTOM;

    // Add deterministic decorative mountain peaks for background parallax
    const rng = mulberry32(src.id * 9173 + 13);
    clone.mountains = [];
    for (let x = -200; x < clone.length + 1400; x += 140 + rng() * 90) {
      clone.mountains.push({
        x,
        w: 190 + rng() * 140,
        h: 90 + rng() * 95,
        shade: rng()
      });
    }
    return clone;
  }

  window.GFC.Levels = {
    COUNT: LEVELS.length,
    ALL: LEVELS,
    getLevelConfig,
    CHANNEL_TOP,
    CHANNEL_BOTTOM
  };
})();
