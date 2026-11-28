// Board controller: owns the render loop, turns pointer/keyboard input into actions, plays
// back the events coming out of the store (movement, battle scenes, effects), and drives the
// AI. Interaction state that React shows lives in useBoardUi; per-frame state stays here.
import type { Action, GameEvent } from '@/game/actions';
import { planStep } from '@/ai/ai';
import { allied, buildingAt, idx, inBounds, stepCost, terrainAt, unitAt, unitById } from '@/game/board';
import { predictBuildingFrom, predictFrom } from '@/game/combat';
import { BUILDINGS } from '@/game/data/terrain';
import { COMMANDERS } from '@/game/data/commanders';
import { UNITS } from '@/game/data/units';
import { canFireAfterMoving, effectiveMove, effectiveRange, powerReady } from '@/game/mods';
import { pathTo, reachable, type Reach } from '@/game/movement';
import { targetsFrom } from '@/game/rules';
import { canSee, visibleTiles } from '@/game/vision';
import type { Coord, GameState, Seat, Unit } from '@/game/types';
import type { BattleInput, SoundCue } from '@/art/api';
import { BattleScene, PowerCutIn } from '@/render/battle/BattleScene';
import { canLocalAct, useGame } from '@/store/gameStore';
import { useBoardUi, toast } from '@/store/boardUi';
import { useOptions } from '@/store/options';
import { viewSeatFor, type Playback } from '@/store/session';
import { BoardRenderer, type MovingUnit, type Overlay } from './boardRenderer';
import { sfx } from '@/audio/audio';

type Mode =
  | { kind: 'idle' }
  | { kind: 'selected'; unitId: number; reach: Reach; path: Coord[]; targets: Set<number> }
  | { kind: 'pending'; unitId: number; reach: Reach; path: Coord[]; targets: Set<number> }
  | { kind: 'inspect'; unitId: number };

type Step =
  | { kind: 'move'; unitId: number; path: Coord[]; t: number; dur: number; seen: Uint8Array; state: GameState }
  | { kind: 'pause'; t: number; dur: number }
  | { kind: 'scene'; scene: BattleScene | PowerCutIn }
  | { kind: 'do'; fn: () => void };

const MOVE_SECONDS_PER_TILE = 0.085;

export class BoardController {
  readonly r: BoardRenderer;
  private raf = 0;
  private lastTs = 0;
  private time = 0;
  private shown: GameState;
  private viewSeat: Seat;
  private visCache: { state: GameState | null; seat: Seat; vis: Uint8Array; seen: Set<number> } = { state: null, seat: -1, vis: new Uint8Array(), seen: new Set() };
  private facing = new Map<number, 1 | -1>();
  private pops = new Map<number, number>();
  private hidden = new Set<number>();
  private moving: MovingUnit | null = null;
  private mode: Mode = { kind: 'idle' };
  private steps: Step[] = [];
  private scene: BattleScene | PowerCutIn | null = null;
  private aiWait = 0;
  private paused = new Set<string>();
  private dragging: { id: number; sx: number; sy: number; camX: number; camY: number; moved: boolean } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinchStart = 0;
  private keys = new Set<string>();
  private dirty = true;
  private unsub: (() => void)[] = [];
  private fitted = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.r = new BoardRenderer(canvas);
    const st = useGame.getState().state!;
    this.shown = st;
    this.viewSeat = viewSeatFor(useGame.getState().session!, st);
    this.initFacing(st);
  }

  // ------------------------------------------------------------------ lifecycle

  attach() {
    const c = this.canvas;
    c.addEventListener('pointerdown', this.onPointerDown);
    c.addEventListener('pointermove', this.onPointerMove);
    c.addEventListener('pointerup', this.onPointerUp);
    c.addEventListener('pointercancel', this.onPointerUp);
    c.addEventListener('pointerleave', this.onPointerLeave);
    c.addEventListener('wheel', this.onWheel, { passive: false });
    c.addEventListener('contextmenu', this.onContext);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.unsub.push(useGame.subscribe((s, prev) => {
      if (s.version !== prev.version) this.dirty = true;
    }));
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  detach() {
    cancelAnimationFrame(this.raf);
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onPointerDown);
    c.removeEventListener('pointermove', this.onPointerMove);
    c.removeEventListener('pointerup', this.onPointerUp);
    c.removeEventListener('pointercancel', this.onPointerUp);
    c.removeEventListener('pointerleave', this.onPointerLeave);
    c.removeEventListener('wheel', this.onWheel);
    c.removeEventListener('contextmenu', this.onContext);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    for (const u of this.unsub) u();
    this.unsub = [];
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, useOptions.getState().maxDpr);
    this.r.resize(rect.width, rect.height, dpr);
    this.r.cam.padTop = Math.round(64 * dpr);
    this.r.cam.padBottom = Math.round(8 * dpr);
    this.r.cam.mapW = this.shown.width;
    this.r.cam.mapH = this.shown.height;
    if (!this.fitted && rect.width > 0) {
      this.r.cam.fit();
      this.fitted = true;
    }
    this.dirty = true;
  }

  /** Block the AI and input (dialogue, pass screen, menus). */
  setPaused(reason: string, on: boolean) {
    if (on) this.paused.add(reason);
    else this.paused.delete(reason);
  }

  // ------------------------------------------------------------------ frame loop

  private frame = (ts: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.lastTs ? Math.min(0.1, (ts - this.lastTs) / 1000) : 0.016;
    const opts = useOptions.getState();
    const active = this.scene || this.steps.length || this.moving || this.r.effects.busy || this.keys.size || this.dragging || this.mode.kind !== 'idle' || this.dirty;
    // Idle board: ~30 fps with idle animation on, ~4 fps with it off. Active: every frame.
    const minGap = active ? 0 : opts.idleAnim ? 1 / 31 : 1 / 4;
    if (this.lastTs && (ts - this.lastTs) / 1000 < minGap) return;
    this.lastTs = ts;
    this.time += dt;
    this.dirty = false;
    this.panKeys(dt);
    this.tickPlayback(dt * opts.animSpeed);
    this.r.effects.update(dt);
    this.tickAi(dt);
    this.render();
  };

  private render() {
    const opts = useOptions.getState();
    if (this.scene) {
      this.r.drawScene(this.scene);
      return;
    }
    const { vis, seen } = this.visibility(this.shown, this.viewSeat);
    this.r.draw(
      {
        state: this.shown,
        viewSeat: this.viewSeat,
        vis,
        seen,
        overlay: this.overlay(),
        moving: this.moving,
        hidden: this.hidden,
        facing: this.facing,
        pops: this.pops,
        idleAnim: opts.idleAnim,
        grid: opts.grid,
      },
      this.time,
    );
  }

  private visibility(s: GameState, seat: Seat) {
    const c = this.visCache;
    if (c.state !== s || c.seat !== seat) {
      const vis = visibleTiles(s, seat);
      const seen = new Set<number>();
      for (const u of s.units) if (canSee(s, seat, u, vis)) seen.add(u.id);
      this.visCache = { state: s, seat, vis, seen };
    }
    return this.visCache;
  }

  private overlay(): Overlay {
    const m = this.mode;
    const ui = useBoardUi.getState();
    const o: Overlay = { hover: ui.hover };
    if (m.kind === 'selected' || m.kind === 'pending') {
      const s = this.shown;
      const u = unitById(s, m.unitId);
      if (!u) return o;
      o.selected = u.id;
      if (m.kind === 'selected') {
        o.move = destMask(s, m.reach, u);
        o.attack = this.attackMask(s, u, m.reach);
        o.path = m.path.length > 1 ? m.path : null;
      } else {
        const end = m.path[m.path.length - 1];
        o.ghost = { unitId: u.id, x: end.x, y: end.y };
        o.path = m.path.length > 1 ? m.path : null;
      }
      o.targets = m.targets;
    } else if (m.kind === 'inspect') {
      const s = this.shown;
      const u = unitById(s, m.unitId);
      if (u) {
        const reach = reachable(s, u, effectiveMove(s, u));
        o.move = destMask(s, reach, u);
        o.danger = this.attackMask(s, u, reach);
      }
    }
    return o;
  }

  private attackMaskCache: { key: string; mask: Uint8Array } | null = null;
  private attackMask(s: GameState, u: Unit, reach: Reach): Uint8Array {
    const key = `${u.id}|${u.x},${u.y}|${s.units.length}|${s.turn}|${s.current}`;
    if (this.attackMaskCache?.key === key) return this.attackMaskCache.mask;
    const mask = new Uint8Array(s.width * s.height);
    const [lo, hi] = effectiveRange(s, u);
    const origins = UNITS[u.kind].indirect && !canFireAfterMoving(s, u) ? [idx(s, u.x, u.y)] : [...reach.dest];
    for (const o of origins) {
      const ox = o % s.width;
      const oy = (o / s.width) | 0;
      for (let dy = -hi; dy <= hi; dy++)
        for (let dx = -hi; dx <= hi; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < lo || d > hi) continue;
          const x = ox + dx;
          const y = oy + dy;
          if (inBounds(s, x, y)) mask[idx(s, x, y)] = 1;
        }
    }
    // Don't paint red over blue for direct units.
    if (!UNITS[u.kind].indirect) for (const d of reach.dest) mask[d] = 0;
    this.attackMaskCache = { key, mask };
    return mask;
  }

  // ------------------------------------------------------------------ playback

  private tickPlayback(dt: number) {
    const game = useGame.getState();
    if (!this.steps.length && !this.scene) {
      if (this.paused.has('pass')) return;
      const item = game.takePlayback();
      if (item) this.startItem(item);
      else {
        // Caught up: make sure we show the latest state.
        if (game.state && this.shown !== game.state && !game.queue.length) this.setShown(game.state);
        if (game.animating) game.setAnimating(false);
        const busy = false;
        if (useBoardUi.getState().busy !== busy) useBoardUi.getState().set({ busy });
        return;
      }
    }
    if (!game.animating) game.setAnimating(true);
    if (!useBoardUi.getState().busy) useBoardUi.getState().set({ busy: true });
    this.dirty = true;

    // Scenes
    if (this.scene) {
      this.scene.update(dt);
      if (this.scene.done) {
        this.scene = null;
        useBoardUi.getState().set({ inScene: false });
      }
      return;
    }
    const step = this.steps[0];
    if (!step) return;
    switch (step.kind) {
      case 'do':
        this.steps.shift();
        step.fn();
        break;
      case 'pause':
        step.t += dt;
        if (step.t >= step.dur) this.steps.shift();
        break;
      case 'scene':
        this.steps.shift();
        this.scene = step.scene;
        useBoardUi.getState().set({ inScene: true, menu: null, buildMenu: null, forecast: null });
        break;
      case 'move': {
        step.t += dt;
        const k = Math.min(1, step.t / step.dur);
        const f = k * (step.path.length - 1);
        const i = Math.min(step.path.length - 2, Math.floor(f));
        const a = step.path[i];
        const b = step.path[i + 1];
        const frac = f - i;
        const x = a.x + (b.x - a.x) * frac;
        const y = a.y + (b.y - a.y) * frac;
        if (b.x !== a.x) this.facing.set(step.unitId, b.x > a.x ? 1 : -1);
        const tile = idx(step.state, Math.round(x), Math.round(y));
        this.moving = { unitId: step.unitId, x, y, visible: !!step.seen[tile] };
        if (this.moving.visible && step.state.current !== this.viewSeat) this.r.cam.ensureVisible(Math.round(x), Math.round(y));
        if (k >= 1) {
          this.moving = null;
          this.steps.shift();
        }
        break;
      }
    }
    // Keep pops animating
    for (const [id, p] of this.pops) {
      const np = p + dt / 0.35;
      if (np >= 1) this.pops.delete(id);
      else this.pops.set(id, np);
    }
  }

  private setShown(s: GameState) {
    this.shown = s;
    const session = useGame.getState().session;
    if (session) this.viewSeat = viewSeatFor(session, s);
    for (const u of s.units) if (!this.facing.has(u.id)) this.facing.set(u.id, this.defaultFacing(s, u.owner));
    this.dirty = true;
    // If the selection became stale, drop it.
    if (this.mode.kind !== 'idle' && !unitById(s, this.mode.unitId)) this.clearMode();
  }

  private startItem(item: Playback) {
    const opts = useOptions.getState();
    const before = item.before;
    const after = item.after;
    const viewer = this.viewSeat;
    const session = useGame.getState().session!;
    const local = (seat: Seat) => session.localSeats.includes(seat) && !before.players[seat].ai;
    const beforeVis = this.visibility(before, viewer);
    const steps: Step[] = [];
    const ui = useBoardUi.getState();
    if (item.source === 'local') this.clearMode();
    let appliedAfter = false;
    const applyAfter = () => {
      if (appliedAfter) return;
      appliedAfter = true;
      steps.push({ kind: 'do', fn: () => this.setShown(after) });
    };

    for (const e of item.events) {
      switch (e.type) {
        case 'move': {
          const u = unitById(before, e.unit);
          if (!u || e.path.length < 2) break;
          const afterVis = visibleTiles(after, viewer);
          const seen = new Uint8Array(before.width * before.height);
          for (let i = 0; i < seen.length; i++) seen[i] = beforeVis.vis[i] | afterVis[i];
          const visibleAtAll = beforeVis.seen.has(u.id) || allied(before, u.owner, viewer) || canSee(after, viewer, unitById(after, u.id) ?? u, afterVis);
          if (!visibleAtAll) break;
          steps.push({ kind: 'do', fn: () => sfx(UNITS[u.kind].unitClass === 'infantry' ? 'march' : UNITS[u.kind].unitClass === 'air' ? 'fly' : UNITS[u.kind].unitClass === 'naval' ? 'sail' : 'engine') });
          steps.push({ kind: 'move', unitId: u.id, path: e.path, t: 0, dur: MOVE_SECONDS_PER_TILE * (e.path.length - 1) + 0.05, seen, state: before });
          break;
        }
        case 'ambush':
          applyAfter();
          steps.push({
            kind: 'do',
            fn: () => {
              this.r.effects.text(e.at.x + 0.5, e.at.y + 0.2, 'AMBUSH!', '#ffcf5a', true);
              this.r.effects.shake = 0.3;
              sfx('alert');
            },
          });
          steps.push({ kind: 'pause', t: 0, dur: 0.6 });
          break;
        case 'combat': {
          const res = e.result;
          const a = unitById(before, res.attackerId);
          if (!a) break;
          const d = res.kind === 'unit' ? unitById(before, res.defenderId) : undefined;
          const b = res.kind === 'building' ? before.buildings.find((x) => x.id === res.buildingId) : undefined;
          const viewerSees = beforeVis.seen.has(a.id) || (d ? beforeVis.seen.has(d.id) : true);
          if (!viewerSees) break;
          const involvesLocal = local(a.owner) || (d ? local(d.owner) : b?.owner != null && local(b.owner));
          const wantScene = opts.battleScenes === 'on' || (opts.battleScenes === 'mine' && involvesLocal);
          if (wantScene) {
            const input = battleInput(before, a, d, b, res);
            steps.push({ kind: 'scene', scene: new BattleScene(input, { onCue: (c: SoundCue) => sfx(c) }) });
          } else {
            const tgt = d ?? b!;
            steps.push({
              kind: 'do',
              fn: () => {
                this.r.effects.sparks(tgt.x + 0.5, tgt.y + 0.5, '#ffd27a', 12);
                this.r.effects.text(tgt.x + 0.5, tgt.y + 0.3, `-${res.attack.damage}${res.attack.crit ? '!' : ''}`, res.attack.crit ? '#ffcf5a' : '#ffffff');
                sfx(res.attack.crit ? 'crit' : 'hit');
              },
            });
            steps.push({ kind: 'pause', t: 0, dur: 0.45 });
            if (res.kind === 'unit' && res.counter) {
              const c = res.counter;
              steps.push({
                kind: 'do',
                fn: () => {
                  this.r.effects.sparks(a.x + 0.5, a.y + 0.5, '#ffd27a', 10);
                  this.r.effects.text(a.x + 0.5, a.y + 0.3, `-${c.damage}${c.crit ? '!' : ''}`, c.crit ? '#ffcf5a' : '#ffffff');
                  sfx('hit');
                },
              });
              steps.push({ kind: 'pause', t: 0, dur: 0.4 });
            }
          }
          applyAfter();
          break;
        }
        case 'destroyed':
          applyAfter();
          if (beforeVis.seen.has(e.unit) || allied(before, e.owner, viewer)) {
            steps.push({
              kind: 'do',
              fn: () => {
                this.r.effects.explosion(e.at.x + 0.5, e.at.y + 0.5, UNITS[e.kind].unitClass === 'infantry' ? 0.8 : 1.2);
                sfx('explosion');
              },
            });
            steps.push({ kind: 'pause', t: 0, dur: 0.45 });
          }
          break;
        case 'captured': {
          applyAfter();
          const b = after.buildings.find((x) => x.id === e.building)!;
          steps.push({
            kind: 'do',
            fn: () => {
              this.r.effects.ring(b.x + 0.5, b.y + 0.5, '#ffe066', 0.9, 0.7);
              this.r.effects.text(b.x + 0.5, b.y, 'CAPTURED', '#ffe066', true);
              sfx('capture');
            },
          });
          steps.push({ kind: 'pause', t: 0, dur: 0.55 });
          break;
        }
        case 'built': {
          applyAfter();
          const visible = allied(before, before.current, viewer) || canSee(after, viewer, unitById(after, e.unit)!, visibleTiles(after, viewer));
          if (visible) {
            steps.push({
              kind: 'do',
              fn: () => {
                this.pops.set(e.unit, 0);
                this.r.effects.ring(e.at.x + 0.5, e.at.y + 0.5, '#bfe8ff', 0.6, 0.45);
                sfx('build');
              },
            });
            steps.push({ kind: 'pause', t: 0, dur: 0.3 });
          }
          break;
        }
        case 'power': {
          const p = before.players[e.seat];
          const co = COMMANDERS[p.commander];
          steps.push({ kind: 'do', fn: () => sfx('power') });
          steps.push({ kind: 'scene', scene: new PowerCutIn(p.commander, p.faction, co.power.name, co.power.quote) });
          break;
        }
        case 'powerEffect': {
          applyAfter();
          steps.push({
            kind: 'do',
            fn: () => {
              const s = after;
              this.r.effects.screenFlash('#ffffff', 0.35);
              for (const h of e.healed) {
                const u = unitById(s, h.unit);
                if (u && this.visibility(s, viewer).seen.has(u.id)) {
                  this.r.effects.heal(u.x + 0.5, u.y + 0.6);
                  this.r.effects.text(u.x + 0.5, u.y + 0.3, `+${h.amount}`, '#8dffb0');
                }
              }
              for (const h of e.damaged) {
                const u = unitById(s, h.unit);
                if (u && this.visibility(s, viewer).seen.has(u.id)) {
                  this.r.effects.sparks(u.x + 0.5, u.y + 0.5, '#ff9a5a', 8);
                  this.r.effects.text(u.x + 0.5, u.y + 0.3, `-${h.amount}`, '#ff9a8a');
                }
              }
              if (e.funds) toast(`+${e.funds.toLocaleString()} funds`);
            },
          });
          steps.push({ kind: 'pause', t: 0, dur: 0.8 });
          break;
        }
        case 'turnStart': {
          applyAfter();
          const p = after.players[e.seat];
          const hotseatFog = session.localSeats.length > 1 && after.settings.fog && local(e.seat) && !after.winner;
          steps.push({
            kind: 'do',
            fn: () => {
              if (hotseatFog) {
                useBoardUi.getState().set({ passTo: e.seat });
                this.setPaused('pass', true);
              }
              ui.set({ banner: { id: item.id, title: `Day ${e.turn}`, subtitle: p.name, seat: e.seat } });
              for (const r of e.repairs) {
                const u = unitById(after, r.unit);
                if (u && this.visibility(after, this.viewSeat).seen.has(u.id)) this.r.effects.heal(u.x + 0.5, u.y + 0.6);
              }
              sfx('turn');
              if (local(e.seat)) this.focusArmy(after, e.seat);
            },
          });
          steps.push({ kind: 'pause', t: 0, dur: 1.0 });
          break;
        }
        case 'spawned':
          applyAfter();
          steps.push({ kind: 'do', fn: () => e.units.forEach((id) => this.pops.set(id, 0)) });
          steps.push({ kind: 'pause', t: 0, dur: 0.35 });
          break;
        case 'defeated':
          applyAfter();
          steps.push({ kind: 'do', fn: () => toast(`${before.players[e.seat].name} ${e.reason}.`) });
          break;
        case 'victory':
        case 'wait':
        case 'funds':
          break;
      }
    }
    applyAfter();
    this.steps = steps;
  }

  private focusArmy(s: GameState, seat: Seat) {
    const mine = s.units.filter((u) => u.owner === seat);
    const c = mine.find((u) => u.kind === 'commander') ?? mine[0];
    if (c) this.r.cam.ensureVisible(c.x, c.y);
  }

  /** Space / click: hurry the current animation along. */
  skip() {
    if (this.scene) {
      this.scene.skip();
      return true;
    }
    for (const s of this.steps) if (s.kind === 'move' || s.kind === 'pause') s.t = s.dur;
    return this.steps.length > 0;
  }

  // ------------------------------------------------------------------ AI

  private tickAi(dt: number) {
    const game = useGame.getState();
    const s = game.state;
    const session = game.session;
    if (!s || !session || s.winner || this.paused.size) return;
    if (this.steps.length || this.scene || game.queue.length) return;
    const p = s.players[s.current];
    if (!p.ai) return;
    // Online: only the host runs AI seats.
    if (session.kind === 'online' && !session.localSeats.includes(s.current)) return;
    this.aiWait += dt;
    if (this.aiWait < 0.18) return;
    this.aiWait = 0;
    const batch = planStep(s);
    if (batch.length) game.dispatch(batch, 'ai');
  }

  // ------------------------------------------------------------------ input

  private toDevice(e: PointerEvent | WheelEvent) {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.r.cam.dpr;
    return { x: (e.clientX - rect.left) * dpr, y: (e.clientY - rect.top) * dpr };
  }

  private onPointerDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.toDevice(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
      this.dragging = null;
      return;
    }
    if (e.button === 2) return;
    this.dragging = { id: e.pointerId, sx: p.x, sy: p.y, camX: this.r.cam.x, camY: this.r.cam.y, moved: false };
  };

  private onPointerMove = (e: PointerEvent) => {
    const p = this.toDevice(e);
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 2 && this.pinchStart > 0) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ratio = d / this.pinchStart;
      if (ratio > 1.3 || ratio < 0.77) {
        this.r.cam.zoomAt(ratio > 1 ? 1 : -1, (a.x + b.x) / 2, (a.y + b.y) / 2);
        this.pinchStart = d;
        this.dirty = true;
      }
      return;
    }
    const dr = this.dragging;
    if (dr && dr.id === e.pointerId) {
      const dx = p.x - dr.sx;
      const dy = p.y - dr.sy;
      if (!dr.moved && Math.hypot(dx, dy) > 8 * this.r.cam.dpr) dr.moved = true;
      if (dr.moved) {
        this.r.cam.x = dr.camX - dx;
        this.r.cam.y = dr.camY - dy;
        this.r.cam.clamp();
        this.dirty = true;
        return;
      }
    }
    if (e.pointerType === 'mouse') this.hoverAt(this.r.cam.screenToTile(p.x, p.y));
  };

  private onPointerUp = (e: PointerEvent) => {
    const p = this.toDevice(e);
    const wasPinch = this.pointers.size >= 2;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinchStart = 0;
    const dr = this.dragging;
    this.dragging = null;
    if (wasPinch || !dr || dr.id !== e.pointerId || dr.moved) return;
    if (e.button === 2) return;
    if (this.scene || this.steps.length) {
      this.skip();
      return;
    }
    const tile = this.r.cam.screenToTile(p.x, p.y);
    if (e.pointerType !== 'mouse') this.hoverAt(tile);
    this.clickAt(tile);
  };

  private onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !this.dragging) this.setHover(null);
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = this.toDevice(e);
    if (this.r.cam.zoomAt(e.deltaY < 0 ? 1 : -1, p.x, p.y)) this.dirty = true;
  };

  private onContext = (e: Event) => {
    e.preventDefault();
    this.cancel();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      this.keys.add(k);
      e.preventDefault();
      return;
    }
    if (k === 'escape') this.cancel();
    else if (k === ' ' || k === 'enter') {
      if (this.skip()) e.preventDefault();
    } else if (k === 'e' && !e.ctrlKey) this.endTurn();
    else if (k === 'p') this.activatePower();
    else if (k === 'tab') {
      e.preventDefault();
      this.nextUnit();
    } else if (k === '=' || k === '+') this.zoom(1);
    else if (k === '-') this.zoom(-1);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private panKeys(dt: number) {
    if (!this.keys.size) return;
    const sp = this.r.cam.tile * 9 * dt;
    if (this.keys.has('arrowleft') || this.keys.has('a')) this.r.cam.x -= sp;
    if (this.keys.has('arrowright') || this.keys.has('d')) this.r.cam.x += sp;
    if (this.keys.has('arrowup') || this.keys.has('w')) this.r.cam.y -= sp;
    if (this.keys.has('arrowdown') || this.keys.has('s')) this.r.cam.y += sp;
    this.r.cam.clamp();
  }

  zoom(dir: 1 | -1) {
    if (this.r.cam.zoomAt(dir, this.r.cam.vw / 2, this.r.cam.vh / 2)) this.dirty = true;
  }

  // ------------------------------------------------------------------ interaction FSM

  private get live(): GameState {
    return useGame.getState().state!;
  }

  private setHover(t: Coord | null) {
    const ui = useBoardUi.getState();
    const h = ui.hover;
    if ((h === null && t === null) || (h && t && h.x === t.x && h.y === t.y)) return;
    ui.set({ hover: t });
    this.dirty = true;
  }

  private hoverAt(t: Coord) {
    const s = this.live;
    if (!inBounds(s, t.x, t.y)) {
      this.setHover(null);
      return;
    }
    this.setHover(t);
    const m = this.mode;
    if (m.kind === 'selected') {
      const u = unitById(s, m.unitId)!;
      const i = idx(s, t.x, t.y);
      if (m.reach.dest.has(i)) {
        m.path = extendPath(s, u, m.reach, m.path, t);
        useBoardUi.getState().set({ forecast: null });
      } else if (m.targets.has(i)) {
        const from = this.bestAttackTile(s, u, m.reach, m.path, t);
        if (from) {
          m.path = from.path;
          this.setForecast(s, u, from.at, t);
        }
      } else useBoardUi.getState().set({ forecast: null });
    } else if (m.kind === 'pending') {
      const u = unitById(s, m.unitId)!;
      const at = m.path[m.path.length - 1];
      if (m.targets.has(idx(s, t.x, t.y))) this.setForecast(s, u, at, t);
      else useBoardUi.getState().set({ forecast: null });
    }
  }

  private setForecast(s: GameState, u: Unit, from: Coord, t: Coord) {
    const d = unitAt(s, t.x, t.y);
    if (d && d.id !== u.id) {
      const c = predictFrom(s, u, from.x, from.y, d);
      useBoardUi.getState().set({ forecast: { attackerId: u.id, defenderId: d.id, attack: c.attack, counter: c.counter, from } });
      return;
    }
    const b = buildingAt(s, t.x, t.y);
    if (b) {
      const strike = predictBuildingFrom(s, u, from.x, from.y, b);
      useBoardUi.getState().set({ forecast: { attackerId: u.id, buildingId: b.id, attack: strike, counter: null, from } });
    }
  }

  private clickAt(t: Coord) {
    const s = this.live;
    if (!inBounds(s, t.x, t.y)) return this.cancel();
    const canAct = canLocalAct() && !this.paused.size;
    const m = this.mode;
    const i = idx(s, t.x, t.y);
    const unit = unitAt(s, t.x, t.y);
    const { seen } = this.visibility(s, this.viewSeat);

    if (m.kind === 'selected') {
      const u = unitById(s, m.unitId)!;
      if (m.targets.has(i)) {
        const from = this.bestAttackTile(s, u, m.reach, m.path, t);
        if (from) return this.commitAttack(u, from.path, t);
      }
      if (t.x === u.x && t.y === u.y) return this.toPending(u, m.reach, [{ x: u.x, y: u.y }]);
      if (m.reach.dest.has(i)) {
        const path = extendPath(s, u, m.reach, m.path, t);
        return this.toPending(u, m.reach, path);
      }
      if (unit && unit.owner === s.current && !unit.acted && canAct) return this.select(unit);
      return this.cancel();
    }
    if (m.kind === 'pending') {
      const u = unitById(s, m.unitId)!;
      const end = m.path[m.path.length - 1];
      if (m.targets.has(i)) return this.commitAttack(u, m.path, t);
      if (t.x === end.x && t.y === end.y) return this.chooseWait();
      // back to selection
      this.mode = { kind: 'selected', unitId: u.id, reach: m.reach, path: m.path, targets: this.reachTargets(s, u, m.reach) };
      useBoardUi.getState().set({ menu: null, forecast: null });
      this.dirty = true;
      return;
    }
    // idle / inspect
    useBoardUi.getState().set({ buildMenu: null });
    if (unit && seen.has(unit.id)) {
      if (canAct && unit.owner === s.current && !unit.acted) return this.select(unit);
      if (!allied(s, unit.owner, this.viewSeat) || unit.acted || !canAct) {
        this.mode = m.kind === 'inspect' && m.unitId === unit.id ? { kind: 'idle' } : { kind: 'inspect', unitId: unit.id };
        useBoardUi.getState().set({ inspectUnit: this.mode.kind === 'inspect' ? unit.id : null, selectedUnit: null });
        this.dirty = true;
        return;
      }
    }
    const b = buildingAt(s, t.x, t.y);
    if (b && canAct && b.owner === s.current && BUILDINGS[b.kind].produces && !unit) {
      if (b.produced) return toast('This building already produced a unit today.');
      const p = this.r.cam.tileToScreen(b.x, b.y);
      const dpr = this.r.cam.dpr;
      useBoardUi.getState().set({ buildMenu: { buildingId: b.id, sx: (p.x + this.r.cam.tile) / dpr, sy: p.y / dpr } });
      sfx('click');
      return;
    }
    this.cancel();
  }

  private reachTargets(s: GameState, u: Unit, reach: Reach): Set<number> {
    const out = new Set<number>();
    const { vis } = this.visibility(s, u.owner);
    const origins = UNITS[u.kind].indirect && !canFireAfterMoving(s, u) ? (u.stepsThisTurn > 0 ? [] : [idx(s, u.x, u.y)]) : [...reach.dest];
    for (const o of origins) {
      const x = o % s.width;
      const y = (o / s.width) | 0;
      for (const tg of targetsFrom(s, u, x, y, vis)) out.add(idx(s, tg.x, tg.y));
    }
    return out;
  }

  private select(u: Unit) {
    const s = this.live;
    const reach = reachable(s, u);
    this.mode = { kind: 'selected', unitId: u.id, reach, path: [{ x: u.x, y: u.y }], targets: this.reachTargets(s, u, reach) };
    useBoardUi.getState().set({ selectedUnit: u.id, inspectUnit: null, menu: null, forecast: null, buildMenu: null });
    sfx('select');
    this.dirty = true;
  }

  private toPending(u: Unit, reach: Reach, path: Coord[]) {
    const s = this.live;
    const end = path[path.length - 1];
    const targets = new Set<number>();
    const { vis } = this.visibility(s, u.owner);
    for (const tg of targetsFrom(s, u, end.x, end.y, vis)) targets.add(idx(s, tg.x, tg.y));
    this.mode = { kind: 'pending', unitId: u.id, reach, path, targets };
    const p = this.r.cam.tileToScreen(end.x, end.y);
    const dpr = this.r.cam.dpr;
    useBoardUi.getState().set({ menu: { unitId: u.id, sx: (p.x + this.r.cam.tile) / dpr, sy: p.y / dpr, canAttack: targets.size > 0 }, forecast: null });
    sfx('click');
    this.dirty = true;
  }

  private bestAttackTile(s: GameState, u: Unit, reach: Reach, path: Coord[], t: Coord): { at: Coord; path: Coord[] } | null {
    const end = path[path.length - 1];
    const { vis } = this.visibility(s, u.owner);
    const canFrom = (x: number, y: number) => targetsFrom(s, u, x, y, vis).some((o) => o.x === t.x && o.y === t.y);
    if (canFrom(end.x, end.y)) return { at: end, path };
    let best: { at: Coord; score: number } | null = null;
    for (const d of reach.dest) {
      const x = d % s.width;
      const y = (d / s.width) | 0;
      if (!canFrom(x, y)) continue;
      const b = buildingAt(s, x, y);
      const stars = b ? BUILDINGS[b.kind].stars : starsOf(terrainAt(s, x, y));
      const score = stars * 10 - reach.cost[d];
      if (!best || score > best.score) best = { at: { x, y }, score };
    }
    if (!best) return null;
    return { at: best.at, path: pathTo(s, reach, best.at) };
  }

  private commitAttack(u: Unit, path: Coord[], t: Coord) {
    const s = this.live;
    const d = unitAt(s, t.x, t.y);
    const b = buildingAt(s, t.x, t.y);
    const actions: Action[] = [];
    if (path.length > 1) actions.push({ type: 'move', unit: u.id, path });
    if (d && !allied(s, d.owner, u.owner)) actions.push({ type: 'attack', unit: u.id, targetUnit: d.id });
    else if (b) actions.push({ type: 'attack', unit: u.id, targetBuilding: b.id });
    else return;
    this.send(actions);
  }

  private send(actions: Action[]) {
    const ok = useGame.getState().dispatch(actions, 'local');
    if (!ok) {
      const err = useGame.getState().lastError;
      if (err) toast(err);
      sfx('error');
    }
    this.clearMode();
  }

  private clearMode() {
    this.mode = { kind: 'idle' };
    useBoardUi.getState().set({ selectedUnit: null, inspectUnit: null, menu: null, forecast: null });
    this.dirty = true;
  }

  // ------------------------------------------------------------------ commands (HUD buttons)

  cancel() {
    const m = this.mode;
    if (m.kind === 'pending') {
      const s = this.live;
      const u = unitById(s, m.unitId);
      if (u) {
        this.mode = { kind: 'selected', unitId: u.id, reach: m.reach, path: [{ x: u.x, y: u.y }], targets: this.reachTargets(s, u, m.reach) };
        useBoardUi.getState().set({ menu: null, forecast: null });
        this.dirty = true;
        return;
      }
    }
    useBoardUi.getState().set({ buildMenu: null });
    this.clearMode();
  }

  chooseWait() {
    const m = this.mode;
    if (m.kind !== 'pending') return;
    const actions: Action[] = [];
    if (m.path.length > 1) actions.push({ type: 'move', unit: m.unitId, path: m.path });
    actions.push({ type: 'wait', unit: m.unitId });
    this.send(actions);
  }

  /** "Fire" from the action menu: with one target, attack it; otherwise prompt. */
  chooseFire() {
    const m = this.mode;
    if (m.kind !== 'pending') return;
    const s = this.live;
    if (m.targets.size === 1) {
      const i = [...m.targets][0];
      this.commitAttack(unitById(s, m.unitId)!, m.path, { x: i % s.width, y: (i / s.width) | 0 });
    } else {
      useBoardUi.getState().set({ menu: null });
      toast('Pick a target.');
    }
  }

  build(buildingId: number, kind: Unit['kind']) {
    useBoardUi.getState().set({ buildMenu: null });
    this.send([{ type: 'build', building: buildingId, kind }]);
  }

  endTurn() {
    if (!canLocalAct()) return;
    this.clearMode();
    useBoardUi.getState().set({ buildMenu: null });
    this.send([{ type: 'endTurn' }]);
  }

  activatePower() {
    const s = this.live;
    if (!canLocalAct() || !powerReady(s.players[s.current])) return;
    this.clearMode();
    this.send([{ type: 'power' }]);
  }

  nextUnit() {
    const s = this.live;
    if (!canLocalAct()) return;
    const ready = s.units.filter((u) => u.owner === s.current && !u.acted).sort((a, b) => a.y - b.y || a.x - b.x);
    if (!ready.length) return toast('All units have acted.');
    const cur = this.mode.kind !== 'idle' ? this.mode.unitId : -1;
    const i = ready.findIndex((u) => u.id === cur);
    const u = ready[(i + 1) % ready.length];
    this.r.cam.ensureVisible(u.x, u.y);
    this.select(u);
  }

  resumeAfterPass() {
    useBoardUi.getState().set({ passTo: null });
    this.setPaused('pass', false);
    this.setShown(useGame.getState().state ?? this.shown);
  }

  // ------------------------------------------------------------------ helpers

  private initFacing(s: GameState) {
    for (const u of s.units) this.facing.set(u.id, this.defaultFacing(s, u.owner));
  }

  private defaultFacing(s: GameState, seat: Seat): 1 | -1 {
    const hq = s.buildings.find((b) => b.owner === seat && b.kind === 'hq') ?? s.units.find((u) => u.owner === seat);
    return hq && hq.x > s.width / 2 ? -1 : 1;
  }
}

function starsOf(t: ReturnType<typeof terrainAt>): number {
  return ({ plains: 1, forest: 2, mountain: 4, reef: 1 } as Record<string, number>)[t] ?? 0;
}

function destMask(s: GameState, reach: Reach, u: Unit): Uint8Array {
  const m = new Uint8Array(s.width * s.height);
  for (const d of reach.dest) m[d] = 1;
  if (u.moved) m.fill(0);
  return m;
}

/** AW-style path drawing: follow the cursor when possible, else take the shortest path. */
function extendPath(s: GameState, u: Unit, reach: Reach, path: Coord[], t: Coord): Coord[] {
  const end = path[path.length - 1];
  if (end.x === t.x && end.y === t.y) return path;
  const at = path.findIndex((c) => c.x === t.x && c.y === t.y);
  if (at >= 0) return path.slice(0, at + 1);
  if (Math.abs(end.x - t.x) + Math.abs(end.y - t.y) === 1) {
    const mt = UNITS[u.kind].moveType;
    let cost = 0;
    for (const c of path.slice(1)) cost += stepCost(s, mt, c.x, c.y, u.owner) ?? 99;
    const step = stepCost(s, mt, t.x, t.y, u.owner);
    if (step !== undefined && cost + step <= effectiveMove(s, u) && reach.cost[idx(s, t.x, t.y)] >= 0) return [...path, t];
  }
  return pathTo(s, reach, t);
}

export type { GameEvent };

function battleInput(
  s: GameState,
  a: Unit,
  d: Unit | undefined,
  b: GameState['buildings'][number] | undefined,
  res: Extract<GameEvent, { type: 'combat' }>['result'],
): BattleInput {
  const side = (u: Unit) => {
    const p = s.players[u.owner];
    const bl = buildingAt(s, u.x, u.y);
    return { kind: u.kind, faction: p.faction, commander: u.kind === 'commander' ? p.commander : undefined, terrain: terrainAt(s, u.x, u.y), building: bl ? bl.kind : null };
  };
  if (res.kind === 'unit' && d) {
    return {
      biome: s.biome,
      attacker: { ...side(a), hpBefore: a.hp, hpAfter: res.counter ? res.counter.hpAfter : a.hp, damage: res.attack.damage, crit: res.attack.crit, fires: true },
      defender: { ...side(d), hpBefore: res.attack.hpBefore, hpAfter: res.attack.hpAfter, damage: res.counter?.damage ?? 0, crit: res.counter?.crit ?? false, fires: !!res.counter },
    };
  }
  const bb = b!;
  return {
    biome: s.biome,
    attacker: { ...side(a), hpBefore: a.hp, hpAfter: a.hp, damage: res.attack.damage, crit: res.attack.crit, fires: true },
    building: {
      kind: bb.kind,
      faction: bb.owner === null ? null : s.players[bb.owner].faction,
      hpBefore: res.attack.hpBefore,
      hpAfter: res.kind === 'building' && res.captured ? 0 : res.attack.hpAfter,
      captured: res.kind === 'building' && res.captured,
    },
  };
}
