// Advance-Wars-style split-screen battle cinematic + the commander power cut-in.
//
// Layout: a 960 x 540 reference stage, letterboxed into whatever area draw() is given.
// Left half = attacker (faces right), right half = defender (mirrored, faces left).
// Everything that matters is planned up front in the constructor as a timeline of events
// (shots fired, impacts landing, HP steps, deaths); update() just advances the clock and
// fires due events. Particles and projectiles are analytic (position = f(age)), so the
// per-frame cost is a handful of drawImage calls plus <= ~160 tiny shapes.
import type {
  BattleInput,
  BattleSceneApi,
  BattleSceneOptions,
  BattleSide,
  BattleTarget,
  PowerCutInApi,
  SoundCue,
} from '@/art/api';
import { FACTION_ART, NEUTRAL_PALETTE, type FactionPalette } from '@/art/factionArt';
import { BIOMES, GROUND_Y, HALF_W, SCENE_H, drawBattleBuilding, renderBackdrop, type BackdropSpec } from '@/art/battle/backdrops';
import { drawInsignia, insigniaFg } from '@/art/battle/insignia';
import { META, getBattleSprite, memberCount, weaponFor, type BattleMeta, type Cat, type WeaponType } from '@/art/battle/units';
import { clamp01, ctxPixelScale, easeIn, easeOut, hashStr, makeCanvas, mix, rgba, rng, roundRectPath, shade } from '@/art/battle/util';
import { COMMANDER_PORTRAITS, drawPortrait } from '@/art/portraits';
import { BUILDINGS } from '@/game/data/terrain';
import { COMMANDERS } from '@/game/data/commanders';
import { FACTIONS } from '@/game/data/factions';
import { UNITS } from '@/game/data/units';
import type { CommanderId, FactionId } from '@/game/types';

const W = HALF_W * 2;
const H = SCENE_H;
const INTRO = 0.38;
const FADE = 0.28;
const PARTICLE_CAP = 160;
const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

// --- slots (local half coordinates, the front faces x = HALF_W) --------------------------

interface Slot {
  x: number;
  y: number;
  s: number;
}

const SLOTS: Record<Cat, Slot[]> = {
  inf: [
    { x: 402, y: GROUND_Y + 4, s: 1 },
    { x: 330, y: GROUND_Y - 40, s: 0.86 },
    { x: 286, y: GROUND_Y + 30, s: 1.06 },
    { x: 218, y: GROUND_Y - 36, s: 0.86 },
    { x: 168, y: GROUND_Y + 34, s: 1.08 },
  ],
  veh: [
    { x: 334, y: GROUND_Y + 8, s: 1 },
    { x: 222, y: GROUND_Y - 42, s: 0.8 },
    { x: 124, y: GROUND_Y + 40, s: 1.04 },
  ],
  air: [
    { x: 320, y: 236, s: 1 },
    { x: 200, y: 156, s: 0.82 },
    { x: 170, y: 326, s: 1.05 },
  ],
  sea: [
    { x: 300, y: GROUND_Y + 4, s: 1 },
    { x: 196, y: GROUND_Y - 52, s: 0.74 },
    { x: 128, y: GROUND_Y + 50, s: 1.06 },
  ],
};

/** Global multiplier for projectile and explosion sizes (matches the unit scale). */
const FX = 1.45;

// --- weapons -------------------------------------------------------------------------------

type ProjKind = 'tracer' | 'shell' | 'rocket' | 'missile' | 'bomb' | 'torpedo' | 'barrel' | 'streak';

interface WeaponSpec {
  shots: number;
  gap: number;
  stagger: number;
  travel: number;
  proj: ProjKind;
  explosive: boolean;
  cue: SoundCue;
  size: number;
}

const WPN: Record<WeaponType, WeaponSpec> = {
  rifle: { shots: 3, gap: 0.17, stagger: 0.06, travel: 0.16, proj: 'tracer', explosive: false, cue: 'rifle', size: 0.7 },
  mg: { shots: 6, gap: 0.06, stagger: 0.09, travel: 0.15, proj: 'tracer', explosive: false, cue: 'mg', size: 0.8 },
  cannon: { shots: 1, gap: 0, stagger: 0.24, travel: 0.18, proj: 'shell', explosive: true, cue: 'cannon', size: 1 },
  heavyCannon: { shots: 1, gap: 0, stagger: 0.26, travel: 0.17, proj: 'shell', explosive: true, cue: 'heavyCannon', size: 1.4 },
  rocket: { shots: 1, gap: 0, stagger: 0.14, travel: 0.42, proj: 'rocket', explosive: true, cue: 'missile', size: 0.9 },
  shell: { shots: 1, gap: 0.2, stagger: 0.28, travel: 0.3, proj: 'shell', explosive: true, cue: 'heavyCannon', size: 1.3 },
  missile: { shots: 2, gap: 0.1, stagger: 0.2, travel: 0.34, proj: 'missile', explosive: true, cue: 'missile', size: 1.15 },
  flak: { shots: 4, gap: 0.11, stagger: 0.08, travel: 0.2, proj: 'tracer', explosive: true, cue: 'flak', size: 0.75 },
  airMissile: { shots: 2, gap: 0.18, stagger: 0.12, travel: 0.4, proj: 'missile', explosive: true, cue: 'missile', size: 1 },
  gunshipRockets: { shots: 2, gap: 0.12, stagger: 0.14, travel: 0.36, proj: 'rocket', explosive: true, cue: 'missile', size: 0.95 },
  bomb: { shots: 3, gap: 0.12, stagger: 0.15, travel: 0.6, proj: 'bomb', explosive: true, cue: 'bomb', size: 1.3 },
  torpedo: { shots: 1, gap: 0, stagger: 0.25, travel: 0.8, proj: 'torpedo', explosive: true, cue: 'torpedo', size: 1.5 },
  depthCharge: { shots: 2, gap: 0.15, stagger: 0.2, travel: 0.5, proj: 'barrel', explosive: true, cue: 'explosion', size: 1.3 },
  shipGun: { shots: 2, gap: 0.2, stagger: 0.2, travel: 0.2, proj: 'shell', explosive: true, cue: 'cannon', size: 1 },
};

const INDIRECT_GAP = 0.25; // time between a shell leaving the frame and reappearing over the target
const FALL_TIME = 0.28;

// --- runtime records ----------------------------------------------------------------------

interface Member {
  idx: number;
  lx: number;
  ly: number;
  s: number;
  dieAt: number;
  hitAt: number;
  fireAt: number[];
}

interface Flash {
  t0: number;
  m: number;
  muzzle: number;
  size: number;
}

interface SideRT {
  left: boolean;
  unit: BattleSide | null;
  building: BattleTarget | null;
  meta: BattleMeta | null;
  cat: Cat | 'bld';
  members: Member[];
  spec: BackdropSpec;
  back: HTMLCanvasElement | null;
  backPs: number;
  hpShown: number;
  hpTarget: number;
  name: string;
  sub: string;
  pal: FactionPalette;
  emblem: (typeof FACTION_ART)[FactionId]['kit']['emblem'] | null;
  flashes: Flash[];
  pops: { t0: number; text: string; color: string; big: boolean }[];
}

interface Projectile {
  t0: number;
  t1: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: ProjKind;
  arc: number;
  size: number;
}

const PK = { Smoke: 0, Fire: 1, Spark: 2, Debris: 3, Ring: 4, Flash: 5, Splash: 6, Puff: 7, Bubble: 8 } as const;
type PK = (typeof PK)[keyof typeof PK];

interface Particle {
  k: PK;
  t0: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  r0: number;
  r1: number;
  c: string;
  rot: number;
  vr: number;
}

interface Ev {
  t: number;
  run: (silent: boolean) => void;
}

type Surface = 'ground' | 'air' | 'sea' | 'bld';

function surfaceOf(side: SideRT): Surface {
  if (side.cat === 'bld') return 'bld';
  if (side.cat === 'air') return 'air';
  if (side.cat === 'sea') return 'sea';
  return 'ground';
}

function viewFor(cat: Cat | 'bld', terrain: string): BackdropSpec['view'] {
  if (cat === 'air') return 'air';
  if (cat === 'sea' || terrain === 'sea' || terrain === 'reef') return 'sea';
  return 'ground';
}

const dispHp = (hp: number) => Math.max(0, Math.ceil(hp / 10));

// =========================================================================================

export class BattleScene implements BattleSceneApi {
  private t = 0;
  private readonly input: BattleInput;
  private readonly opts: BattleSceneOptions;
  private readonly L: SideRT;
  private readonly R: SideRT;
  private readonly events: Ev[] = [];
  private evIdx = 0;
  private readonly end: number;
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private readonly rand: () => number;
  private shakeT0 = -9;
  private shakeAmp = 0;
  private flashT0 = -9;
  private capturedAt = -1;
  private bannerAt = -1;
  private bldCache = new Map<string, HTMLCanvasElement>();
  private lastCue = new Map<SoundCue, number>();
  private smokeClock = 0;
  private forcedDone = false;
  private readonly ambientSeed: number;

  constructor(input: BattleInput, opts: BattleSceneOptions = {}) {
    this.input = input;
    this.opts = opts;
    const a = input.attacker;
    const seed = hashStr(`${a.kind}|${a.faction}|${a.hpBefore}|${a.hpAfter}|${input.defender?.kind ?? input.building?.kind}|${input.biome}`);
    this.rand = rng(seed);
    this.ambientSeed = seed;
    this.L = this.makeSide(true, a, null, seed);
    this.R = this.makeSide(false, input.defender ?? null, input.building ?? null, seed + 1);
    this.end = this.plan();
  }

  get done(): boolean {
    return this.forcedDone || this.t >= this.end;
  }

  skip(): void {
    if (this.t >= this.end - FADE - 0.001) {
      this.forcedDone = true;
      this.t = this.end;
      return;
    }
    // Run everything that remains silently and park on the final frame (fade still plays).
    const target = this.end - FADE;
    while (this.evIdx < this.events.length) this.events[this.evIdx++].run(true);
    this.t = target;
    this.projectiles = [];
    this.particles = [];
    for (const side of [this.L, this.R]) {
      side.hpShown = side.hpTarget;
      side.flashes = [];
      side.pops = [];
      for (const m of side.members) if (m.dieAt > 0) m.dieAt = -100;
    }
    if (this.capturedAt > 0) this.bannerAt = target - 0.5;
  }

  update(dt: number): void {
    if (this.done) return;
    const step = Math.min(dt, 0.1);
    this.t += step;
    while (this.evIdx < this.events.length && this.events[this.evIdx].t <= this.t) this.events[this.evIdx++].run(false);
    // animate HP counters
    for (const side of [this.L, this.R]) {
      if (side.hpShown > side.hpTarget) side.hpShown = Math.max(side.hpTarget, side.hpShown - 140 * step);
    }
    // continuous smoke from wrecks / falling aircraft (throttled)
    this.smokeClock += step;
    if (this.smokeClock > 0.06) {
      this.smokeClock = 0;
      for (const side of [this.L, this.R]) {
        if (!side.meta || side.cat === 'inf') continue;
        for (const m of side.members) {
          const age = this.t - m.dieAt;
          if (m.dieAt > 0 && age > 0 && age < 0.9) {
            const p = this.memberCenter(side, m);
            const fall = side.cat === 'air' ? 120 * age * age : 0;
            this.addP(PK.Smoke, p.x + (this.rand() - 0.5) * 16, p.y + fall, 0, -30, 0, 6, 16, 0.7, '#3a3434');
            if (side.cat === 'air') this.addP(PK.Fire, p.x, p.y + fall, 0, -10, 0, 7, 2, 0.25, '#ff9a3a');
          }
        }
      }
    }
    const t = this.t;
    if (this.particles.length && this.particles[0].t0 + this.particles[0].life < t) this.particles = this.particles.filter((p) => t - p.t0 < p.life);
    if (this.projectiles.length) this.projectiles = this.projectiles.filter((p) => t < p.t1);
  }

  // --- setup ----------------------------------------------------------------------------

  private makeSide(left: boolean, unit: BattleSide | null, building: BattleTarget | null, seed: number): SideRT {
    const biome = this.input.biome;
    if (unit) {
      const meta = META[unit.kind];
      const art = FACTION_ART[unit.faction];
      const count = memberCount(unit.kind, unit.hpBefore);
      const slots = SLOTS[meta.cat];
      const members: Member[] = [];
      for (let i = 0; i < count; i++) {
        const sl = slots[i];
        const s = unit.kind === 'commander' && i > 0 ? (sl.s * META.rifles.scale) / meta.scale : sl.s;
        members.push({ idx: i, lx: sl.x, ly: sl.y, s, dieAt: 0, hitAt: -9, fireAt: [] });
      }
      const name = unit.kind === 'commander' && unit.commander ? COMMANDERS[unit.commander].name : UNITS[unit.kind].name;
      return {
        left,
        unit,
        building: null,
        meta,
        cat: meta.cat,
        members,
        spec: { biome, terrain: unit.terrain, building: unit.building ?? null, buildingFaction: unit.building ? unit.faction : null, view: viewFor(meta.cat, unit.terrain), seed },
        back: null,
        backPs: 0,
        hpShown: unit.hpBefore,
        hpTarget: unit.hpBefore,
        name,
        sub: FACTIONS[unit.faction].short,
        pal: art.palette,
        emblem: art.kit.emblem,
        flashes: [],
        pops: [],
      };
    }
    const b = building!;
    const pal = b.faction ? FACTION_ART[b.faction].palette : NEUTRAL_PALETTE;
    return {
      left,
      unit: null,
      building: b,
      meta: null,
      cat: 'bld',
      members: [{ idx: 0, lx: 240, ly: GROUND_Y + 12, s: 1, dieAt: 0, hitAt: -9, fireAt: [] }],
      spec: { biome, terrain: 'plains', building: null, buildingFaction: null, view: 'ground', seed },
      back: null,
      backPs: 0,
      hpShown: b.hpBefore,
      hpTarget: b.hpBefore,
      name: BUILDINGS[b.kind].name,
      sub: b.faction ? FACTIONS[b.faction].short : 'Neutral',
      pal,
      emblem: b.faction ? FACTION_ART[b.faction].kit.emblem : null,
      flashes: [],
      pops: [],
    };
  }

  /** Builds the event timeline; returns the scene end time. */
  private plan(): number {
    const A = this.L;
    const D = this.R;
    const a = this.input.attacker;
    let t = INTRO + 0.08;
    const first = this.planVolley(A, D, t, a.hpBefore, D.unit ? D.unit.hpBefore : D.building!.hpBefore, D.unit ? D.unit.hpAfter : D.building!.hpAfter, a.crit);
    let last = first;
    const def = this.input.defender;
    if (def && def.fires && def.hpAfter > 0) {
      t = first + 0.42;
      last = this.planVolley(D, A, t, def.hpAfter, a.hpBefore, a.hpAfter, def.crit);
    }
    if (this.input.building?.captured) {
      this.capturedAt = first + 0.35;
      const at = this.capturedAt;
      this.events.push({
        t: at,
        run: (silent) => {
          this.bannerAt = at;
          // the plate changes hands with the building
          const att = this.input.attacker.faction;
          this.R.pal = FACTION_ART[att].palette;
          this.R.emblem = FACTION_ART[att].kit.emblem;
          this.R.sub = FACTIONS[att].short;
          if (!silent) {
            this.flashT0 = at;
            this.cue('capture');
            const c = this.memberCenter(this.R, this.R.members[0]);
            for (let i = 0; i < 18; i++) {
              const ang = this.rand() * Math.PI * 2;
              this.addP(PK.Spark, c.x, c.y - 40, Math.cos(ang) * 260, Math.sin(ang) * 260, 200, 2, 2, 0.5, '#ffe07a');
            }
          }
        },
      });
      last = Math.max(last, at + 0.5);
    }
    this.events.sort((x, y) => x.t - y.t);
    const anyDeath = [this.L, this.R].some((s) => s.unit && s.unit.hpAfter <= 0);
    const hold = def && def.fires ? 0.62 : 0.82;
    return last + hold + (anyDeath ? 0.3 : 0) + FADE;
  }

  /**
   * Plans one side's volley. hpShooter decides how many members fire; target HP goes from
   * hpFrom to hpTo across the impacts. Returns the time of the last impact.
   */
  private planVolley(S: SideRT, T: SideRT, start: number, hpShooter: number, hpFrom: number, hpTo: number, crit: boolean): number {
    if (!S.unit || !S.meta) return start;
    const kind = S.unit.kind;
    const tcat: Cat | 'bld' = T.cat;
    const weapon = weaponFor(kind, tcat);
    const spec = WPN[weapon];
    // members that are still standing (planned deaths from an earlier volley excluded)
    const shooters = S.members.filter((m) => m.dieAt === 0).slice(0, memberCount(kind, hpShooter));
    interface Shot {
      tf: number;
      ti: number;
      m: Member;
      muzzle: number;
      proj: ProjKind;
      explosive: boolean;
      size: number;
      indirect: boolean;
      cueOnFire: boolean;
    }
    const shots: Shot[] = [];
    const indirect = weapon === 'shell' || weapon === 'missile';
    const nShots = weapon === 'shell' && kind === 'battleship' ? 2 : spec.shots;
    shooters.forEach((m, i) => {
      const base = start + i * spec.stagger + this.rand() * 0.02;
      for (let k = 0; k < nShots; k++) {
        const tf = base + k * spec.gap;
        let muzzle = k % S.meta!.muzzles.length;
        if (kind === 'gunship') muzzle = 0;
        if (kind === 'destroyer') muzzle = weapon === 'flak' ? 1 : weapon === 'depthCharge' ? 2 : 0;
        if (kind === 'gunboat') muzzle = weapon === 'mg' ? 1 : 0;
        if (kind === 'fighter') muzzle = 0;
        const travel = indirect ? spec.travel + INDIRECT_GAP + FALL_TIME : spec.travel;
        shots.push({ tf, ti: tf + travel, m, muzzle, proj: spec.proj, explosive: weapon === 'flak' ? tcat === 'air' : spec.explosive, size: spec.size, indirect, cueOnFire: k === 0 || spec.gap >= 0.15 });
      }
      if (weapon === 'gunshipRockets') {
        // chin-gun burst after the rockets
        for (let k = 0; k < 4; k++) {
          const tf = base + 0.3 + k * 0.06;
          shots.push({ tf, ti: tf + 0.15, m, muzzle: 1, proj: 'tracer', explosive: false, size: 0.7, indirect: false, cueOnFire: k === 0 });
        }
      }
    });
    if (shots.length === 0) return start;
    shots.sort((x, y) => x.ti - y.ti);

    // HP steps + casualties per impact
    const tKind = T.unit?.kind;
    const n = shots.length;
    const dmg = hpFrom - hpTo;
    const alive = T.members.filter((m) => m.dieAt === 0);
    let order: Member[];
    if (tKind === 'commander') order = [...alive].sort((x, y) => y.idx - x.idx);
    else {
      order = [...alive];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    let prevCount = tKind ? memberCount(tKind, hpFrom) : 1;
    let killed = 0;
    let critShown = false;
    const plannedDead = new Set<Member>();

    for (let k = 0; k < n; k++) {
      const shot = shots[k];
      const hpAfter = Math.round(hpFrom - (dmg * (k + 1)) / n);
      const count = tKind ? memberCount(tKind, hpAfter) : 1;
      const deaths = tKind ? Math.max(0, prevCount - count) : 0;
      prevCount = count;
      const victims: Member[] = [];
      for (let d = 0; d < deaths && killed < order.length; d++) victims.push(order[killed++]);
      const pool = alive.filter((m) => !plannedDead.has(m));
      const target = victims[0] ?? pool[Math.floor(this.rand() * Math.max(1, pool.length))] ?? alive[0] ?? T.members[0];
      for (const v of victims) plannedDead.add(v);
      for (const v of victims) v.dieAt = -1; // reserved; real time set when the impact lands
      let tp = this.aimPoint(T, target);
      if ((spec.proj === 'torpedo' || spec.proj === 'barrel') && T.cat !== 'bld') tp = { x: tp.x, y: target.ly + 4 };
      const showCrit = crit && !critShown;
      critShown = critShown || crit;
      const isLast = k === n - 1;

      // fire event
      this.events.push({
        t: shot.tf,
        run: (silent) => {
          if (silent) return;
          this.fire(S, shot.m, shot.muzzle, shot.proj, shot.indirect, shot.tf, shot.ti, tp, shot.size, weapon);
          if (shot.cueOnFire) this.cue(WPN[weapon].cue);
        },
      });
      // impact event
      this.events.push({
        t: shot.ti,
        run: (silent) => {
          T.hpTarget = hpAfter;
          for (const v of victims) v.dieAt = shot.ti;
          if (silent) return;
          this.impact(T, tp, shot.explosive, shot.size, victims, target);
          if (showCrit) {
            this.flashT0 = shot.ti;
            T.pops.push({ t0: shot.ti, text: 'CRITICAL!', color: '#ffd34d', big: true });
            this.cue('crit');
          }
          if (isLast && dmg > 0 && !(T.building && T.building.captured)) {
            const lost = dispHp(hpFrom) - dispHp(hpTo);
            if (lost > 0) T.pops.push({ t0: shot.ti + 0.05, text: `-${lost}`, color: '#ffffff', big: false });
          }
        },
      });
    }
    // Members flagged -1 but never reached (shouldn't happen) fall back to alive.
    return shots[n - 1].ti;
  }

  // --- geometry -------------------------------------------------------------------------

  private memberScale(side: SideRT, m: Member): number {
    return (side.meta?.scale ?? 1) * m.s;
  }

  private toGlobal(side: SideRT, lx: number, ly: number): { x: number; y: number } {
    return { x: side.left ? lx : W - lx, y: ly };
  }

  private memberCenter(side: SideRT, m: Member): { x: number; y: number } {
    if (side.cat === 'bld') return { x: W - 240, y: GROUND_Y - 90 };
    const meta = side.meta!;
    const sc = this.memberScale(side, m);
    const cx = (meta.box[0] + meta.box[2]) / 2;
    const cy = (meta.box[1] + meta.box[3]) / 2;
    return this.toGlobal(side, m.lx + cx * sc, m.ly + cy * sc);
  }

  private aimPoint(side: SideRT, m: Member): { x: number; y: number } {
    if (side.cat === 'bld') return { x: W - 240 + (this.rand() - 0.5) * 190, y: GROUND_Y - 30 - this.rand() * 150 };
    const meta = side.meta!;
    const sc = this.memberScale(side, m);
    const bw = (meta.box[2] - meta.box[0]) * sc;
    const bh = (meta.box[3] - meta.box[1]) * sc;
    const c = this.memberCenter(side, m);
    return { x: c.x + (this.rand() - 0.5) * bw * 0.45, y: c.y + (this.rand() - 0.5) * bh * 0.4 };
  }

  private muzzleGlobal(side: SideRT, m: Member, k: number): { x: number; y: number } {
    const meta = side.meta!;
    const sc = this.memberScale(side, m);
    let mz = meta.muzzles[Math.min(k, meta.muzzles.length - 1)];
    if (side.unit?.kind === 'commander') {
      const w = m.idx === 0 && side.unit.commander ? commanderWeapon(side.unit.commander) : 'carbine';
      mz = w === 'pistol' ? [30, -46] : w === 'rifle' ? [33, -42.5] : [27, -42.5];
    }
    return this.toGlobal(side, m.lx + mz[0] * sc, m.ly + mz[1] * sc);
  }

  // --- effects ----------------------------------------------------------------------------

  private cue(c: SoundCue): void {
    const last = this.lastCue.get(c) ?? -9;
    if (this.t - last < 0.05) return;
    this.lastCue.set(c, this.t);
    this.opts.onCue?.(c);
  }

  private addP(k: PK, x: number, y: number, vx: number, vy: number, g: number, r0: number, r1: number, life: number, c: string, vr = 0): void {
    if (this.particles.length >= PARTICLE_CAP) this.particles.shift();
    this.particles.push({ k, t0: this.t, life, x, y, vx, vy, g, r0, r1, c, rot: this.rand() * 6, vr });
  }

  private fire(S: SideRT, m: Member, muzzle: number, proj: ProjKind, indirect: boolean, tf: number, ti: number, tp: { x: number; y: number }, size: number, weapon: WeaponType): void {
    const mp = this.muzzleGlobal(S, m, muzzle);
    const dir = S.left ? 1 : -1;
    m.fireAt.push(tf);
    S.flashes.push({ t0: tf, m: m.idx, muzzle, size });
    const r = this.rand;
    if (proj === 'shell' || proj === 'rocket' || proj === 'missile') {
      for (let i = 0; i < 3; i++) this.addP(PK.Smoke, mp.x, mp.y, dir * (30 + r() * 50), -10 - r() * 20, 0, 4 * size, 14 * size, 0.6 + r() * 0.3, '#d9d4cc');
    }
    if (weapon === 'rocket' && S.meta?.backblast) {
      const bb = S.meta.backblast;
      const sc = this.memberScale(S, m);
      const bp = this.toGlobal(S, m.lx + bb[0] * sc, m.ly + bb[1] * sc);
      for (let i = 0; i < 5; i++) this.addP(PK.Smoke, bp.x, bp.y, -dir * (60 + r() * 80), -10 + r() * 20, 0, 5, 18, 0.5 + r() * 0.3, '#e8e2d6');
      this.addP(PK.Fire, bp.x, bp.y, -dir * 80, 0, 0, 8, 2, 0.12, '#ffb347');
    }
    if (indirect) {
      // up and out of frame...
      const exitX = mp.x + dir * (90 + r() * 40);
      const upT = WPN[weapon].travel;
      this.projectiles.push({ t0: tf, t1: tf + upT, x0: mp.x, y0: mp.y, x1: exitX, y1: -40, kind: weapon === 'missile' ? 'missile' : 'streak', arc: 0, size: size * FX });
      // ...and back down onto the target
      const fallStart = ti - FALL_TIME;
      const fromX = tp.x - dir * (70 + r() * 40);
      this.projectiles.push({ t0: fallStart, t1: ti, x0: fromX, y0: -50, x1: tp.x, y1: tp.y, kind: weapon === 'missile' ? 'missile' : 'streak', arc: 0, size: size * FX });
      return;
    }
    let y1 = tp.y;
    let arc = 0;
    if (proj === 'barrel') arc = 70;
    if (proj === 'tracer') {
      // tracers scatter a little
      y1 += (r() - 0.5) * 10;
    }
    this.projectiles.push({ t0: tf, t1: ti, x0: mp.x, y0: mp.y, x1: tp.x + (proj === 'tracer' ? (r() - 0.5) * 14 : 0), y1, kind: proj, arc, size: size * FX });
  }

  private impact(T: SideRT, p: { x: number; y: number }, explosive: boolean, size: number, victims: Member[], target: Member): void {
    const surf = surfaceOf(T);
    const r = this.rand;
    if (explosive) {
      this.explode(p.x, p.y, size, surf);
      this.shake(3 + size * 3.5);
      this.cue('explosion');
    } else {
      // small-arms hit: dust or sparks
      if (surf === 'sea') for (let i = 0; i < 3; i++) this.addP(PK.Splash, p.x, p.y + 6, (r() - 0.5) * 60, -80 - r() * 60, 420, 2, 1, 0.45, '#e8f6ff');
      else {
        this.addP(PK.Puff, p.x, p.y, (r() - 0.5) * 30, -20, 0, 3, 9, 0.35, T.cat === 'inf' || surf === 'bld' ? '#cdbb9a' : '#d8d8d8');
        for (let i = 0; i < 3; i++) this.addP(PK.Spark, p.x, p.y, (r() - 0.5) * 260, -r() * 200, 300, 1.5, 1, 0.22, '#ffe7a0');
      }
      this.cue('hit');
    }
    if (!victims.includes(target)) target.hitAt = this.t;
    for (const v of victims) {
      const c = this.memberCenter(T, v);
      if (T.cat !== 'inf' && v !== target) this.explode(c.x, c.y, 1.2, surf);
      if (T.cat !== 'inf') {
        this.explode(c.x + (r() - 0.5) * 20, c.y, 1.6, surf);
        this.shake(8);
      }
    }
  }

  private shake(a: number): void {
    if (this.t - this.shakeT0 < 0.12 && a < this.shakeAmp) return;
    this.shakeT0 = this.t;
    this.shakeAmp = Math.min(10, a);
  }

  private explode(x: number, y: number, size: number, surf: Surface): void {
    const r = this.rand;
    const s = size * FX;
    this.addP(PK.Flash, x, y, 0, 0, 0, 26 * s, 40 * s, 0.13, '#fff6d0');
    this.addP(PK.Ring, x, y, 0, 0, 0, 6 * s, 46 * s, 0.32, surf === 'sea' ? '#ffffff' : '#ffd8a0');
    if (surf === 'sea') {
      for (let i = 0; i < 14; i++) this.addP(PK.Splash, x + (r() - 0.5) * 24 * s, y + 4, (r() - 0.5) * 90 * s, -(160 + r() * 220) * s, 520, 3 + r() * 3, 1.5, 0.7 + r() * 0.3, i % 3 ? '#e8f6ff' : '#9fd6f2');
      for (let i = 0; i < 3; i++) this.addP(PK.Smoke, x + (r() - 0.5) * 20, y - 10, 0, -50, 0, 10 * s, 26 * s, 0.8, '#f4fbff');
    }
    for (let i = 0; i < Math.round(5 * s) + 2; i++) {
      const a = r() * Math.PI * 2;
      const sp = (40 + r() * 90) * s;
      this.addP(PK.Fire, x + (r() - 0.5) * 10 * s, y + (r() - 0.5) * 10 * s, Math.cos(a) * sp, Math.sin(a) * sp - 30, 0, (9 + r() * 8) * s, 2, 0.28 + r() * 0.18, i % 2 ? '#ffb347' : '#ff7a2a');
    }
    for (let i = 0; i < 5; i++) {
      this.addP(PK.Smoke, x + (r() - 0.5) * 24 * s, y + (r() - 0.5) * 14 * s, (r() - 0.5) * 40, -30 - r() * 50, 0, (8 + r() * 6) * s, (22 + r() * 14) * s, 0.9 + r() * 0.5, surf === 'air' ? '#4a4446' : i % 2 ? '#6a625c' : '#8a8078');
    }
    const debris = surf === 'air' ? 4 : 7;
    for (let i = 0; i < debris; i++) {
      this.addP(PK.Debris, x, y, (r() - 0.5) * 300 * s, -(120 + r() * 260) * s, 700, 2 + r() * 2.5, 0, 0.7 + r() * 0.3, i % 2 ? '#2a2624' : '#5a524a', (r() - 0.5) * 20);
    }
    for (let i = 0; i < 6; i++) {
      const a = r() * Math.PI * 2;
      this.addP(PK.Spark, x, y, Math.cos(a) * 340 * s, Math.sin(a) * 340 * s - 60, 400, 1.6, 1, 0.3, '#ffe7a0');
    }
    if (surf === 'ground' || surf === 'bld') this.addP(PK.Puff, x, y + 10 * s, 0, -6, 0, 10 * s, 50 * s, 0.6, '#c8b490');
  }

  // --- drawing ----------------------------------------------------------------------------

  draw(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const t = Math.min(this.t, this.end);
    const s = Math.min(width / W, height / H);
    const ox = (width - W * s) / 2;
    const oy = (height - H * s) / 2;
    const ps = Math.max(0.75, Math.min(2.5, s * ctxPixelScale(ctx)));
    const fadeOut = clamp01((this.end - t) / FADE);
    const fadeIn = clamp01(t / 0.16);
    const alpha = Math.min(fadeOut, fadeIn);
    if (alpha <= 0) return;
    this.ensureBackdrops(ps);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(8,10,18,0.62)';
    ctx.fillRect(0, 0, width, height);

    let sx = 0;
    let sy = 0;
    const sa = t - this.shakeT0;
    if (sa >= 0 && sa < 0.35) {
      const k = this.shakeAmp * Math.exp(-sa * 9);
      sx = Math.sin(t * 83) * k;
      sy = Math.cos(t * 71) * k * 0.7;
    }
    ctx.translate(ox + sx * s, oy + sy * s);
    ctx.scale(s, s);
    ctx.save();
    ctx.beginPath();
    roundRectPath(ctx, 0, 0, W, H, 14);
    ctx.clip();

    const intro = easeOut(t / INTRO);
    this.drawHalf(ctx, this.L, ps, t, -HALF_W * (1 - intro));
    this.drawHalf(ctx, this.R, ps, t, HALF_W * (1 - intro));
    this.drawDivider(ctx, intro);
    this.drawAmbient(ctx, t);
    this.drawProjectiles(ctx, t);
    this.drawParticles(ctx, t);

    const fa = t - this.flashT0;
    if (fa >= 0 && fa < 0.2) {
      ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - fa / 0.2)})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawPops(ctx, this.L, t);
    this.drawPops(ctx, this.R, t);
    if (this.bannerAt > 0 && t >= this.bannerAt) this.drawBanner(ctx, 'CAPTURED!', t - this.bannerAt, this.L.pal);
    ctx.restore();

    this.drawHud(ctx, this.L, t);
    this.drawHud(ctx, this.R, t);
    // frame
    ctx.beginPath();
    roundRectPath(ctx, 0, 0, W, H, 14);
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    roundRectPath(ctx, 4, 4, W - 8, H - 8, 11);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  private ensureBackdrops(ps: number): void {
    for (const side of [this.L, this.R]) {
      if (!side.back || Math.abs(side.backPs - ps) / ps > 0.15) {
        side.back = renderBackdrop(side.spec, ps);
        side.backPs = ps;
      }
    }
  }

  private drawHalf(ctx: CanvasRenderingContext2D, side: SideRT, ps: number, t: number, slide: number): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(side.left ? 0 : HALF_W, 0, HALF_W, H);
    ctx.clip();
    ctx.translate(slide, 0);
    if (!side.left) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }
    if (side.back) ctx.drawImage(side.back, 0, 0, HALF_W, H);
    if (side.cat === 'bld') {
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(HALF_W, 0, HALF_W, H);
      ctx.clip();
      ctx.translate(slide, 0);
      this.drawTargetBuilding(ctx, side, t, ps);
      ctx.restore();
      return;
    }
    const members = [...side.members].sort((a, b) => a.ly - b.ly);
    for (const m of members) this.drawMember(ctx, side, m, t, ps);
    ctx.restore();
  }

  private drawMember(ctx: CanvasRenderingContext2D, side: SideRT, m: Member, t: number, ps: number): void {
    const unit = side.unit!;
    const meta = side.meta!;
    const sc = this.memberScale(side, m);
    const sp = getBattleSprite(unit.kind, unit.faction, unit.commander, m.idx, ps * meta.scale * 1.1);
    let x = m.lx;
    let y = m.ly;
    // idle motion
    if (side.cat === 'air') y += Math.sin(t * 2.6 + m.idx * 1.7) * 4;
    else if (side.cat === 'sea') y += Math.sin(t * 1.7 + m.idx * 2.1) * 1.6;
    else if (side.cat === 'veh') y += Math.sin(t * 60 + m.idx) * 0.35;
    // recoil
    for (const f of m.fireAt) {
      const a = t - f;
      if (a >= 0 && a < 0.3) x -= (side.cat === 'inf' ? 2.5 : 5) * Math.exp(-a * 14) * (a < 0.03 ? a / 0.03 : 1);
    }
    let alpha = 1;
    let rot = 0;
    let img: HTMLCanvasElement = sp.img;
    let overlay: HTMLCanvasElement | null = null;
    let overlayA = 0;
    const dying = m.dieAt > 0 && t >= m.dieAt;
    const gone = m.dieAt === -100;
    if (gone) return;
    if (dying) {
      const age = t - m.dieAt;
      if (side.cat === 'inf') {
        rot = -Math.min(1, age / 0.28) * 1.35;
        alpha = 1 - clamp01((age - 0.35) / 0.4);
      } else {
        if (age < 0.1) {
          overlay = sp.white;
          overlayA = 1;
        } else img = sp.burnt;
        alpha = 1 - clamp01((age - 0.35) / 0.45);
        if (side.cat === 'air') {
          y += 120 * age * age;
          rot = age * 0.9;
        }
        if (side.cat === 'sea') y += age * 22;
      }
      if (alpha <= 0) return;
    } else {
      const ha = t - m.hitAt;
      if (ha >= 0 && ha < 0.1) {
        overlay = sp.white;
        overlayA = 0.85 * (1 - ha / 0.1);
      }
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    const dx = sp.x0 * sc;
    const dy = sp.y0 * sc;
    const dw = sp.w * sc;
    const dh = sp.h * sc;
    ctx.drawImage(img, dx, dy, dw, dh);
    if (overlay && overlayA > 0) {
      ctx.globalAlpha *= overlayA;
      ctx.drawImage(overlay, dx, dy, dw, dh);
      ctx.globalAlpha /= overlayA;
    }
    // live parts
    if (!dying || side.cat === 'air') {
      if (meta.rotor) this.drawRotor(ctx, meta.rotor.x * sc, meta.rotor.y * sc, meta.rotor.r * sc, t * 38 + m.idx, side.pal.ink, false);
      if (meta.tailRotor) this.drawRotor(ctx, meta.tailRotor.x * sc, meta.tailRotor.y * sc, meta.tailRotor.r * sc, t * 55 + m.idx, side.pal.ink, true);
    }
    if (meta.burners && !dying) {
      for (const b of meta.burners) {
        const len = (16 + Math.sin(t * 47 + m.idx * 3) * 4) * sc;
        const bx = b.x * sc;
        const by = b.y * sc;
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.5 * sc);
        ctx.lineTo(bx - len, by);
        ctx.lineTo(bx, by + 3.5 * sc);
        ctx.fillStyle = 'rgba(255,170,60,0.85)';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx, by - 2 * sc);
        ctx.lineTo(bx - len * 0.55, by);
        ctx.lineTo(bx, by + 2 * sc);
        ctx.fillStyle = '#fff2c0';
        ctx.fill();
      }
    }
    if (side.cat === 'sea') this.drawWaterline(ctx, side, m, sc, t);
    ctx.restore();
    // muzzle flashes (local space, after restore so they're not faded by hit overlay)
    for (const f of side.flashes) {
      if (f.m !== m.idx) continue;
      const a = t - f.t0;
      if (a < 0 || a > 0.09) continue;
      let mz = meta.muzzles[Math.min(f.muzzle, meta.muzzles.length - 1)];
      if (unit.kind === 'commander') {
        const w = m.idx === 0 && unit.commander ? commanderWeapon(unit.commander) : 'carbine';
        mz = w === 'pistol' ? [30, -46] : w === 'rifle' ? [33, -42.5] : [27, -42.5];
      }
      let aim = meta.aim;
      if (unit.kind === 'bomber') continue;
      if (unit.kind === 'destroyer' && f.muzzle === 1) aim = -0.6;
      if (unit.kind === 'submarine') continue;
      this.drawMuzzle(ctx, x + mz[0] * sc, y + mz[1] * sc, aim, f.size * sc * (1 - a / 0.09) + 0.3 * sc);
    }
  }

  private drawRotor(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, phase: number, ink: string, tail: boolean): void {
    ctx.save();
    if (tail) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(40,40,40,0.18)';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(phase) * r, y + Math.sin(phase) * r);
      ctx.lineTo(x - Math.cos(phase) * r, y - Math.sin(phase) * r);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(x, y, r, 3.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30,30,30,0.2)';
      ctx.fill();
      const c = Math.cos(phase);
      const c2 = Math.cos(phase + Math.PI / 2);
      ctx.strokeStyle = ink;
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x - r * c, y);
      ctx.lineTo(x + r * c, y);
      ctx.stroke();
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.moveTo(x - r * c2, y);
      ctx.lineTo(x + r * c2, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The sea backdrop's colour at stage height y (matches seaPlane's gradient). */
  private seaColorAt(y: number): string {
    const p = BIOMES[this.input.biome];
    const t = Math.max(0, Math.min(1, (y - 300) / (SCENE_H - 300)));
    if (t < 0.25) return mix(p.seaLight, p.sea, t / 0.25);
    return mix(p.sea, shade(p.sea, -0.35), (t - 0.25) / 0.75);
  }

  private drawWaterline(ctx: CanvasRenderingContext2D, side: SideRT, m: Member, sc: number, t: number): void {
    const meta = side.meta!;
    const sub = side.unit?.kind === 'submarine';
    const x0 = meta.box[0] * sc + 4 * sc;
    const x1 = meta.box[2] * sc - (side.unit?.kind === 'battleship' || side.unit?.kind === 'destroyer' ? 24 : 6) * sc;
    const depth = (sub ? 18 : 9) * sc;
    const lift = sub ? 3 * sc : 0;
    const wave = (x: number) => Math.sin(x * 0.12 + t * 5 + m.idx) * 1.5 * sc - lift;
    // water in front of the hull, in the backdrop's own colour so it blends seamlessly
    const g = ctx.createLinearGradient(0, -lift, 0, depth);
    g.addColorStop(0, this.seaColorAt(m.ly - lift));
    g.addColorStop(1, this.seaColorAt(m.ly + depth));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, wave(x0));
    for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, wave(x));
    ctx.lineTo(x1, wave(x1));
    ctx.quadraticCurveTo(x1 + 10 * sc, depth * 0.5, x1, depth);
    ctx.lineTo(x0, depth);
    ctx.quadraticCurveTo(x0 - 10 * sc, depth * 0.5, x0, wave(x0));
    ctx.closePath();
    ctx.fill();
    // foam along the hull
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = x0 + 6; x <= x1 - 4; x += 8) {
      if (x === x0 + 6) ctx.moveTo(x, wave(x));
      else ctx.lineTo(x, wave(x));
    }
    ctx.stroke();
    // bow wave + stern wake
    const bx = x1 - 6 * sc;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(bx, -lift, (11 + Math.sin(t * 6 + m.idx) * 2) * sc, 3 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(x0 - 6 * sc, 2 * sc - lift, (18 + Math.sin(t * 4 + m.idx) * 3) * sc, 2.4 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawMuzzle(ctx: CanvasRenderingContext2D, x: number, y: number, aim: number, size: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(aim);
    const s = Math.max(0.4, size);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,150,40,0.7)';
    ctx.beginPath();
    ctx.ellipse(10 * s, 0, 16 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff4c0';
    ctx.beginPath();
    ctx.moveTo(0, -4 * s);
    ctx.lineTo(26 * s, 0);
    ctx.lineTo(0, 4 * s);
    ctx.lineTo(6 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4 * s, 0);
    ctx.lineTo(12 * s, -10 * s);
    ctx.lineTo(10 * s, 0);
    ctx.lineTo(12 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawTargetBuilding(ctx: CanvasRenderingContext2D, side: SideRT, t: number, ps: number): void {
    const b = side.building!;
    const captured = this.capturedAt > 0 && t >= this.capturedAt;
    const faction = captured ? this.input.attacker.faction : b.faction;
    const dmg = 1 - side.hpShown / 100;
    const level = Math.min(3, Math.floor(dmg * 4));
    const key = `${b.kind}|${faction}|${captured ? 0 : level}|${ps.toFixed(2)}`;
    let img = this.bldCache.get(key);
    const BS = 1.25;
    const bw = 300 * BS;
    const bh = 300 * BS;
    if (!img) {
      img = makeCanvas(bw * ps, bh * ps);
      const c = img.getContext('2d')!;
      c.scale(ps, ps);
      drawBattleBuilding(c, b.kind, faction, bw / 2, bh - 10, BS, 7, captured ? 0 : level / 3);
      this.bldCache.set(key, img);
    }
    const cx = W - 240;
    const hit = t - side.members[0].hitAt;
    let jx = 0;
    if (hit >= 0 && hit < 0.15) jx = Math.sin(hit * 120) * 3 * (1 - hit / 0.15);
    // ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_Y + 2, 130, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(img, cx - bw / 2 + jx, GROUND_Y + 22 - bh, bw, bh);
    if (captured) {
      const a = t - this.capturedAt;
      if (a < 0.25) {
        ctx.save();
        ctx.globalAlpha *= 1 - a / 0.25;
        ctx.drawImage(this.whiteOf(img), cx - bw / 2, GROUND_Y + 22 - bh, bw, bh);
        ctx.restore();
      }
    }
  }

  private whiteCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

  private whiteOf(img: HTMLCanvasElement): HTMLCanvasElement {
    let w = this.whiteCache.get(img);
    if (!w) {
      w = makeCanvas(img.width, img.height);
      const c = w.getContext('2d')!;
      c.drawImage(img, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w.width, w.height);
      this.whiteCache.set(img, w);
    }
    return w;
  }

  private drawDivider(ctx: CanvasRenderingContext2D, intro: number): void {
    const x = HALF_W;
    ctx.save();
    ctx.globalAlpha *= intro;
    ctx.fillStyle = '#0b0d14';
    ctx.fillRect(x - 5, 0, 10, H);
    ctx.fillStyle = this.L.pal.primary;
    ctx.fillRect(x - 3, 0, 3, H);
    ctx.fillStyle = this.R.pal.primary;
    ctx.fillRect(x, 0, 3, H);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x - 0.5, 0, 1, H);
    ctx.restore();
  }

  private drawAmbient(ctx: CanvasRenderingContext2D, t: number): void {
    const biome = this.input.biome;
    if (biome !== 'snow' && biome !== 'ash') return;
    const r = rng(this.ambientSeed);
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const sx = r() * W;
      const sy = r() * H;
      const sp = 20 + r() * 30;
      if (biome === 'snow') {
        const x = (sx + Math.sin(t * 1.3 + i) * 14 + t * 12) % W;
        const y = (sy + t * sp) % H;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(x, y, 1.2 + (i % 3) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const x = (sx + Math.sin(t * 2 + i) * 10) % W;
        const y = (((sy - t * sp) % H) + H) % H;
        ctx.fillStyle = `rgba(255,${120 + (i % 4) * 25},50,${0.5 + 0.4 * Math.sin(t * 6 + i)})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, t: number): void {
    for (const p of this.projectiles) {
      if (t < p.t0 || t > p.t1) continue;
      const u = (t - p.t0) / (p.t1 - p.t0);
      const pos = (q: number) => {
        let x = p.x0 + (p.x1 - p.x0) * q;
        let y = p.y0 + (p.y1 - p.y0) * q;
        if (p.kind === 'bomb') y = p.y0 + (p.y1 - p.y0) * q * q;
        if (p.arc) y -= p.arc * 4 * q * (1 - q);
        if (p.kind === 'missile' && p.y1 > p.y0 && p.y0 < 0) x += Math.sin(q * 9) * 3;
        return { x, y };
      };
      const c = pos(u);
      const b = pos(Math.max(0, u - 0.04));
      const ang = Math.atan2(c.y - b.y, c.x - b.x);
      const s = p.size;
      switch (p.kind) {
        case 'tracer': {
          const len = 24;
          ctx.strokeStyle = 'rgba(255,190,80,0.35)';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(c.x - Math.cos(ang) * len, c.y - Math.sin(ang) * len);
          ctx.stroke();
          ctx.strokeStyle = '#fff4b8';
          ctx.lineWidth = 2;
          ctx.stroke();
          break;
        }
        case 'shell':
        case 'streak': {
          const len = p.kind === 'streak' ? 40 : 18;
          ctx.strokeStyle = 'rgba(255,160,60,0.45)';
          ctx.lineWidth = 6 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(c.x - Math.cos(ang) * len, c.y - Math.sin(ang) * len);
          ctx.stroke();
          ctx.strokeStyle = '#fff6d0';
          ctx.lineWidth = 2.6 * s;
          ctx.stroke();
          break;
        }
        case 'rocket':
        case 'missile': {
          // smoke trail sampled along the path
          ctx.lineCap = 'round';
          for (let k = 6; k >= 1; k--) {
            const q = Math.max(0, u - k * 0.035);
            const tp = pos(q);
            ctx.fillStyle = `rgba(230,226,218,${0.5 - k * 0.06})`;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y, (2.5 + k * 1.3) * s, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(255,170,60,0.9)';
          ctx.beginPath();
          ctx.moveTo(-6 * s, -2.4 * s);
          ctx.lineTo(-16 * s - Math.sin(t * 60) * 3, 0);
          ctx.lineTo(-6 * s, 2.4 * s);
          ctx.fill();
          ctx.fillStyle = '#e8e4da';
          ctx.fillRect(-7 * s, -2 * s, 12 * s, 4 * s);
          ctx.fillStyle = '#3a3a3a';
          ctx.beginPath();
          ctx.moveTo(5 * s, -2 * s);
          ctx.lineTo(9 * s, 0);
          ctx.lineTo(5 * s, 2 * s);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'bomb': {
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(ang);
          ctx.fillStyle = '#2e3136';
          ctx.beginPath();
          ctx.ellipse(0, 0, 9 * s, 3.6 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-12 * s, -4 * s, 3 * s, 8 * s);
          ctx.restore();
          break;
        }
        case 'torpedo': {
          for (let k = 1; k <= 7; k++) {
            const tp = pos(Math.max(0, u - k * 0.03));
            ctx.strokeStyle = `rgba(255,255,255,${0.6 - k * 0.07})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y - 4 - k * 0.8, 1.5 + (k % 3), 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(ang);
          ctx.fillStyle = '#2e3136';
          ctx.beginPath();
          ctx.ellipse(0, 0, 11, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'barrel': {
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(t * 12);
          ctx.fillStyle = '#3a3c40';
          ctx.fillRect(-4, -5, 8, 10);
          ctx.fillStyle = '#5a5e64';
          ctx.fillRect(-4, -2, 8, 1.6);
          ctx.restore();
          break;
        }
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, t: number): void {
    const glow: Particle[] = [];
    for (const p of this.particles) {
      const a = t - p.t0;
      if (a < 0 || a > p.life) continue;
      if (p.k === PK.Fire || p.k === PK.Flash || p.k === PK.Spark) {
        glow.push(p);
        continue;
      }
      const u = a / p.life;
      const x = p.x + p.vx * a;
      const y = p.y + p.vy * a + 0.5 * p.g * a * a;
      const r = p.r0 + (p.r1 - p.r0) * u;
      switch (p.k) {
        case PK.Smoke:
        case PK.Puff:
          ctx.fillStyle = rgba(p.c, (p.k === PK.Puff ? 0.55 : 0.62) * (1 - u));
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          break;
        case PK.Debris:
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.rot + p.vr * a);
          ctx.fillStyle = p.c;
          ctx.globalAlpha *= 1 - easeIn(u);
          ctx.fillRect(-p.r0, -p.r0 * 0.6, p.r0 * 2, p.r0 * 1.2);
          ctx.restore();
          break;
        case PK.Ring:
          ctx.strokeStyle = rgba(p.c, 0.7 * (1 - u));
          ctx.lineWidth = 3 * (1 - u) + 0.5;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case PK.Splash:
          ctx.fillStyle = rgba(p.c, 0.9 * (1 - u * 0.6));
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          break;
        case PK.Bubble:
          ctx.strokeStyle = rgba('#ffffff', 0.6 * (1 - u));
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.stroke();
          break;
      }
    }
    if (!glow.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of glow) {
      const a = t - p.t0;
      const u = a / p.life;
      const x = p.x + p.vx * a;
      const y = p.y + p.vy * a + 0.5 * p.g * a * a;
      const r = p.r0 + (p.r1 - p.r0) * u;
      if (p.k === PK.Spark) {
        const vx = p.vx;
        const vy = p.vy + p.g * a;
        const l = Math.hypot(vx, vy) || 1;
        ctx.strokeStyle = rgba(p.c, 1 - u);
        ctx.lineWidth = p.r0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - (vx / l) * 7, y - (vy / l) * 7);
        ctx.stroke();
      } else if (p.k === PK.Flash) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(p.c, 0.95 * (1 - u)));
        g.addColorStop(1, rgba(p.c, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = rgba(u < 0.35 ? '#fff0a0' : p.c, 0.85 * (1 - u));
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawPops(ctx: CanvasRenderingContext2D, side: SideRT, t: number): void {
    const cx = side.left ? HALF_W / 2 : W - HALF_W / 2;
    for (const p of side.pops) {
      const a = t - p.t0;
      if (a < 0 || a > 0.95) continue;
      const pop = a < 0.12 ? 0.6 + (a / 0.12) * 0.6 : 1.2 - Math.min(0.2, (a - 0.12) * 1.5);
      const alpha = 1 - clamp01((a - 0.6) / 0.35);
      const y = (p.big ? 150 : 205) - a * 30;
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.translate(cx, y);
      ctx.scale(pop, pop);
      ctx.rotate(p.big ? -0.06 : 0);
      ctx.font = `italic 900 ${p.big ? 46 : 40}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#140c08';
      ctx.lineWidth = 8;
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.big ? '#ff5a2a' : '#ffffff';
      ctx.fillText(p.text, 2, 2);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }

  private drawBanner(ctx: CanvasRenderingContext2D, text: string, a: number, pal: FactionPalette): void {
    const k = easeOut(a / 0.25);
    const cx = W - HALF_W / 2;
    ctx.save();
    ctx.translate(cx + (1 - k) * 300, 140);
    ctx.rotate(-0.05);
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(-190, -30);
    ctx.lineTo(200, -30);
    ctx.lineTo(180, 30);
    ctx.lineTo(-210, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#140c08';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.font = `italic 900 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#140c08';
    ctx.lineWidth = 7;
    ctx.strokeText(text, 0, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  private drawHud(ctx: CanvasRenderingContext2D, side: SideRT, t: number): void {
    const drop = easeOut((t - 0.1) / 0.3);
    const y = -70 + drop * 84;
    const w = 300;
    const h = 62;
    const x = side.left ? 14 : W - 14 - w;
    const pal = side.pal;
    const dir = side.left ? 1 : -1;
    ctx.save();
    // plate
    ctx.beginPath();
    if (side.left) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - 18, y + h);
      ctx.lineTo(x, y + h);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + 18, y + h);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, shade(pal.primary, 0.1));
    g.addColorStop(1, shade(pal.primary, -0.35));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 3, y + 3, w - 24, 3);
    // emblem disc
    const ex = side.left ? x + 31 : x + w - 31;
    ctx.save();
    ctx.translate(ex, y + h / 2);
    if (side.emblem) drawInsignia(ctx, side.emblem, 22, pal, insigniaFg(pal), pal.ink);
    else {
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
    }
    ctx.restore();
    // text
    const tx = side.left ? x + 62 : x + w - 62;
    ctx.textAlign = side.left ? 'left' : 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 21px ${FONT}`;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeText(side.name, tx, y + 26);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(side.name, tx, y + 26);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(side.sub.toUpperCase(), tx, y + 41);
    // HP bar
    const bw = 140;
    const bx = side.left ? tx : tx - bw;
    const by = y + 47;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(bx, by, bw, 8);
    const frac = clamp01(side.hpShown / 100);
    const col = frac > 0.5 ? '#7cf07a' : frac > 0.25 ? '#ffd34d' : '#ff5a4a';
    ctx.fillStyle = col;
    if (side.left) ctx.fillRect(bx + 1, by + 1, (bw - 2) * frac, 6);
    else ctx.fillRect(bx + 1 + (bw - 2) * (1 - frac), by + 1, (bw - 2) * frac, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 1; i < 10; i++) ctx.fillRect(bx + (bw * i) / 10, by + 1, 1, 6);
    // big HP number
    const nx = side.left ? x + w - 40 : x + 40;
    ctx.textAlign = 'center';
    ctx.font = `italic 900 34px ${FONT}`;
    const hpTxt = String(dispHp(side.hpShown));
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 6;
    ctx.strokeText(hpTxt, nx, y + 44);
    ctx.fillStyle = side.hpShown > side.hpTarget + 0.5 ? '#ffe28a' : '#ffffff';
    ctx.fillText(hpTxt, nx, y + 44);
    ctx.font = `800 10px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('HP', nx, y + 56);
    void dir;
    ctx.restore();
  }
}

export function commanderWeapon(id: CommanderId): 'rifle' | 'carbine' | 'pistol' {
  return id === 'calloway' ? 'carbine' : id === 'thale' || id === 'kastrin' ? 'rifle' : 'pistol';
}

// =========================================================================================
// Power cut-in

const CUT_DURATION = 1.7;

export class PowerCutIn implements PowerCutInApi {
  private t = 0;
  private portrait: HTMLCanvasElement | null = null;
  private portraitPx = 0;
  private readonly pal: FactionPalette;
  private readonly emblem: (typeof FACTION_ART)[FactionId]['kit']['emblem'];

  constructor(
    private readonly commander: CommanderId,
    faction: FactionId,
    private readonly powerName: string,
    private readonly quote: string,
  ) {
    this.pal = FACTION_ART[faction].palette;
    this.emblem = FACTION_ART[faction].kit.emblem;
  }

  get done(): boolean {
    return this.t >= CUT_DURATION;
  }

  update(dt: number): void {
    this.t = Math.min(CUT_DURATION, this.t + Math.min(dt, 0.1));
  }

  skip(): void {
    this.t = CUT_DURATION;
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const t = this.t;
    if (t >= CUT_DURATION) return;
    const pal = this.pal;
    const inK = easeOut(t / 0.28);
    const outK = easeIn((t - 1.38) / 0.32);
    const vis = Math.min(clamp01(t / 0.12), 1 - clamp01((t - 1.5) / 0.2));
    const bandH = Math.max(150, height * 0.4);
    const cy = height * 0.52;
    const skew = bandH * 0.32;

    ctx.save();
    ctx.globalAlpha = vis;
    ctx.fillStyle = 'rgba(6,8,14,0.55)';
    ctx.fillRect(0, 0, width, height);

    // band
    const bx = -width * (1 - inK) + width * outK;
    ctx.save();
    ctx.translate(bx, 0);
    ctx.beginPath();
    ctx.moveTo(-skew, cy - bandH / 2 + skew * 0.4);
    ctx.lineTo(width + skew, cy - bandH / 2 - skew * 0.4);
    ctx.lineTo(width + skew, cy + bandH / 2 - skew * 0.4);
    ctx.lineTo(-skew, cy + bandH / 2 + skew * 0.4);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - bandH / 2, 0, cy + bandH / 2);
    g.addColorStop(0, shade(pal.primary, 0.15));
    g.addColorStop(0.55, pal.primary);
    g.addColorStop(1, shade(pal.primary, -0.45));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // speed lines
    ctx.strokeStyle = rgba('#ffffff', 0.18);
    ctx.lineWidth = 3;
    const r = rng(hashStr(this.commander));
    for (let i = 0; i < 18; i++) {
      const ly = cy - bandH / 2 + r() * bandH;
      const len = 80 + r() * 220;
      const lx = ((r() * width * 1.6 - t * 1400 * (0.6 + r())) % (width * 1.6)) + width * 1.6;
      ctx.beginPath();
      ctx.moveTo((lx % (width * 1.6)) - width * 0.3, ly);
      ctx.lineTo((lx % (width * 1.6)) - width * 0.3 + len, ly - len * 0.06);
      ctx.stroke();
    }
    // stripes in secondary
    ctx.fillStyle = rgba(pal.secondary, 0.25);
    for (let i = -2; i < 14; i++) {
      const x0 = i * 90 + ((t * 160) % 90);
      ctx.beginPath();
      ctx.moveTo(x0, cy + bandH);
      ctx.lineTo(x0 + 26, cy + bandH);
      ctx.lineTo(x0 + 26 + bandH, cy - bandH);
      ctx.lineTo(x0 + bandH, cy - bandH);
      ctx.closePath();
      ctx.fill();
    }
    // huge faint emblem
    ctx.globalAlpha *= 0.18;
    ctx.translate(width * 0.78, cy);
    drawInsignia(ctx, this.emblem, bandH * 0.62, pal, '#ffffff');
    ctx.restore();
    // edges
    ctx.beginPath();
    ctx.moveTo(-skew, cy - bandH / 2 + skew * 0.4);
    ctx.lineTo(width + skew, cy - bandH / 2 - skew * 0.4);
    ctx.lineTo(width + skew, cy + bandH / 2 - skew * 0.4);
    ctx.lineTo(-skew, cy + bandH / 2 + skew * 0.4);
    ctx.closePath();
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-skew, cy - bandH / 2 + skew * 0.4 + 7);
    ctx.lineTo(width + skew, cy - bandH / 2 - skew * 0.4 + 7);
    ctx.stroke();
    ctx.restore();

    // portrait
    const pSize = Math.min(height * 0.62, width * 0.42);
    const pxScale = ctxPixelScale(ctx);
    if (!this.portrait || Math.abs(this.portraitPx - pSize * pxScale) > 4) {
      const px = Math.round(pSize * pxScale);
      this.portrait = makeCanvas(px, px);
      const pc = this.portrait.getContext('2d')!;
      drawPortrait(pc, COMMANDER_PORTRAITS[this.commander], 'determined', px, { commander: this.commander });
      this.portraitPx = px;
    }
    const pk = easeOut((t - 0.08) / 0.3);
    const px = width * 0.04 - pSize * (1 - pk) * 1.2 + width * outK * 1.2;
    const py = cy + bandH / 2 - pSize + bandH * 0.06;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, cy + bandH / 2 + skew * 0.4);
    ctx.clip();
    ctx.drawImage(this.portrait, px, py, pSize, pSize);
    ctx.restore();

    // text
    const tk = easeOut((t - 0.16) / 0.3);
    const tx = width * 0.96 + width * (1 - tk) * 0.8 + width * outK;
    const fs = Math.max(26, Math.min(height * 0.1, width * 0.075));
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.font = `italic 900 ${fs}px ${FONT}`;
    const title = this.powerName.toUpperCase();
    ctx.strokeStyle = '#0b0d14';
    ctx.lineWidth = fs * 0.2;
    ctx.strokeText(title, tx, cy + fs * 0.05);
    ctx.fillStyle = pal.accent;
    ctx.fillText(title, tx + 3, cy + fs * 0.05 + 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, tx, cy + fs * 0.05);
    const qk = easeOut((t - 0.3) / 0.3);
    const qs = Math.max(13, fs * 0.32);
    ctx.font = `italic 600 ${qs}px ${FONT}`;
    ctx.globalAlpha *= qk;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 4;
    const q = `“${this.quote}”`;
    const maxW = width * 0.52;
    const lines = wrap(ctx, q, maxW);
    lines.forEach((ln, i) => {
      const yy = cy + fs * 0.55 + i * qs * 1.25;
      ctx.strokeText(ln, tx - (1 - qk) * 40, yy);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ln, tx - (1 - qk) * 40, yy);
    });
    ctx.globalAlpha /= qk || 1;
    ctx.font = `800 ${Math.max(11, fs * 0.22)}px ${FONT}`;
    ctx.fillStyle = rgba('#ffffff', 0.85 * qk);
    ctx.fillText(COMMANDERS[this.commander].name.toUpperCase() + '  •  COMMAND POWER', tx, cy - fs * 0.95);

    // activation flash
    const fa = t - 0.24;
    if (fa > 0 && fa < 0.18) {
      ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - fa / 0.18)})`;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}
