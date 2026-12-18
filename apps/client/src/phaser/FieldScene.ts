import Phaser from 'phaser';
import type { Lineup, SlotId, TeamKey } from '@pfl/engine';
import type { Stage } from '../match/matchState';
import type { AnimStep } from '../match/timeline';
import { spriteSrc } from '../lib/sprites';
import { applyTint, arcPoint, blockPlan, clampTextX, clampX, clashFx, driftSign, runPlan, throwPlan, type Point } from './choreography';
import { fxFor, panTarget, type BurstPlan, type FxAnchor, type ZoomPlan } from './fx';
import { AURA_FRAME_MS, AURA_KEYS, CLASH_BANNER, hasAura, pulseBannerText, zoneBannerText } from './zoneFx';
import { speciesName } from '../lib/names';
import { perkInfo } from '../lib/perks';
import {
  BAR_HEIGHT, BAR_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, LOS_Y, PLATE_HEIGHT, PX_PER_YARD, SPRITE_SIZE, clampY, fatigueColor, fatigueRatio, plateText, slotPoint,
  visibleYardLines, yardLineY,
} from './layout';

export interface PlaySpec {
  seq: number;
  stage: Stage;
  steps: AnimStep[];
}

type Side = 'offense' | 'defense';

interface PlayerSprite {
  container: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.GameObject;
  slot: SlotId;
  id: number;
  side: Side;
  aura?: Phaser.GameObjects.Image;
}

interface Wanted {
  slot: SlotId;
  id: number;
  side: Side;
}

const SIDELINE_W = 11;
const GRASS_NOISE_KEY = 'grass-noise';
const ENDZONE_KEY = 'endzone-stripes';
const SPARK_KEY = 'fx-spark';

const COLORS = {
  grassA: 0x48a058,
  grassB: 0x409850,
  line: 0xf8f8f0,
  los: 0x3058c0,
  firstDown: 0xf8d030,
  endZoneOwn: 0x3058c0,
  endZoneOpp: 0xd03028,
  barBg: 0x181010,
};
const BALL_KEY = 'ball';
const TEXT_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: '"Press Start 2P", monospace',
  resolution: 2,
  fontSize: '10px',
  color: '#f8f8f0',
  stroke: '#181010',
  strokeThickness: 4,
};

// Spec 6.2: ataque com back_gbc, defesa com front_gbc.
const textureKey = (side: Side, id: number) => `${side === 'offense' ? 'back' : 'front'}-${id}`;
const CHIP_BG = { offense: '#d03028', defense: '#3058c0' } as const;
const reducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const coarsePointer = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
const other = (k: TeamKey): TeamKey => (k === 'A' ? 'B' : 'A');

function lineupEntries(lineup: Lineup, side: Side): Wanted[] {
  return (Object.entries(lineup) as [SlotId, number | undefined][])
    .filter((entry): entry is [SlotId, number] => entry[1] !== undefined)
    .map(([slot, id]) => ({ slot, id, side }));
}

/**
 * Campo vertical. Ela não decide nada: posiciona o estágio recebido e toca os passos da timeline.
 * O React chama `sync` a cada render. Enquanto há `play`, o estágio atual é ignorado; assim, um
 * match:phase que chegue no meio da animação não a interrompe.
 */
export class FieldScene extends Phaser.Scene {
  private ready = false;
  private pending: { stage: Stage | null; play: PlaySpec | null } = { stage: null, play: null };
  private shownStage: Stage | null = null;
  private playedSeq = -1;
  private generation = 0;
  private failedTextures = new Set<string>();
  private fieldGfx!: Phaser.GameObjects.Graphics;
  private lineGfx!: Phaser.GameObjects.Graphics;
  private fieldObjects: Phaser.GameObjects.GameObject[] = [];
  private transient: Phaser.GameObjects.GameObject[] = [];
  private players = new Map<string, PlayerSprite>();
  private reduced = false;
  private coarse = false;
  private hitStopTimer: ReturnType<typeof setTimeout> | null = null;
  private auraFrame = 0;
  private auraEvent: Phaser.Time.TimerEvent | null = null;
  private ball!: Phaser.GameObjects.Image;
  private banner!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;

  constructor() {
    super('field');
  }

  preload(): void {
    this.load.image(BALL_KEY, `${import.meta.env.BASE_URL}ball.png`);
  }

  create(): void {
    this.reduced = reducedMotion();
    this.coarse = coarsePointer();
    this.makeTextures();
    this.makeAuraTextures();
    this.fieldGfx = this.add.graphics().setDepth(0);
    // pontinhos de grama por cima das faixas, por baixo das linhas
    this.add.tileSprite(0, 0, FIELD_WIDTH, FIELD_HEIGHT, GRASS_NOISE_KEY).setOrigin(0).setDepth(0.5).setAlpha(0.55);
    this.lineGfx = this.add.graphics().setDepth(0.8);
    this.ball = this.add.image(FIELD_WIDTH / 2, LOS_Y, BALL_KEY).setDepth(20).setVisible(false);
    this.banner = this.add
      .text(FIELD_WIDTH / 2, FIELD_HEIGHT / 2, '', { ...TEXT_STYLE, fontSize: '18px', strokeThickness: 6, align: 'center' })
      .setOrigin(0.5)
      .setDepth(40)
      .setVisible(false);
    this.bannerSub = this.add
      .text(FIELD_WIDTH / 2, FIELD_HEIGHT / 2 + 18, '', { ...TEXT_STYLE, fontSize: '9px', strokeThickness: 4, align: 'center' })
      .setOrigin(0.5)
      .setDepth(40)
      .setVisible(false);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => this.failedTextures.add(file.key));
    this.events?.once(Phaser.Scenes.Events.SHUTDOWN, this.disposeHitStop, this);
    this.events?.once(Phaser.Scenes.Events.DESTROY, this.disposeHitStop, this);
    this.ready = true;
    this.sync(this.pending.stage, this.pending.play);
  }

  /** Texturas pixel geradas no código (sem arquivos): pontos de grama e listras de zona de gol. */
  private makeTextures(): void {
    const noise = this.make.graphics({ x: 0, y: 0 }, false);
    let seed = 7;
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 46; i++) {
      noise.fillStyle(i % 3 === 0 ? 0x5cb86a : 0x2f7a40, 1).fillRect(Math.floor(rnd() * 15) * 2, Math.floor(rnd() * 15) * 2, 2, 2);
    }
    noise.generateTexture(GRASS_NOISE_KEY, 32, 32);
    noise.destroy();
    const stripes = this.make.graphics({ x: 0, y: 0 }, false);
    stripes.fillStyle(0xf8f8f0, 1);
    // diagonais de 4x1 deslocadas 16 px: o que sai de [0,16) é cortado e a textura repete sem emenda
    for (let i = -16; i < 32; i += 16) for (let k = 0; k < 16; k++) stripes.fillRect(i + k, 15 - k, 4, 1);
    stripes.generateTexture(ENDZONE_KEY, 16, 16);
    stripes.destroy();
    // faísca 2x2 branca: as partículas a tingem com a paleta
    const spark = this.make.graphics({ x: 0, y: 0 }, false);
    spark.fillStyle(0xffffff, 1).fillRect(0, 0, 2, 2);
    spark.generateTexture(SPARK_KEY, 2, 2);
    spark.destroy();
  }

  /** Duas imagens da aura da zona (anéis de pixels em elipse, deslocados entre os quadros), sem asset. */
  private makeAuraTextures(): void {
    AURA_KEYS.forEach((key, frame) => {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      const rings: [number, number, number][] = [
        [15, 6, 0xf8d030],
        [11, 4.5, 0xf8f8f0],
        [7, 3, 0xf8d030],
      ];
      for (const [rx, ry, color] of rings) {
        for (let a = 0; a < 360; a += 12) {
          const rad = ((a + frame * 6) * Math.PI) / 180;
          const x = Math.round((16 + Math.cos(rad) * rx) / 2) * 2;
          const y = Math.round((16 + Math.sin(rad) * ry) / 2) * 2;
          g.fillStyle(color, 1).fillRect(x, y, 2, 2);
        }
      }
      g.generateTexture(key, 32, 32);
      g.destroy();
    });
  }

  private stopAuraLoop(): void {
    this.auraEvent?.remove?.(false);
    this.auraEvent = null;
  }

  /** Alterna os dois quadros de todas as auras. Com movimento reduzido o loop nem começa. */
  private startAuraLoop(): void {
    this.stopAuraLoop();
    if (this.reduced || !this.time?.addEvent) return;
    this.auraEvent = this.time.addEvent({
      delay: AURA_FRAME_MS,
      loop: true,
      callback: () => {
        this.auraFrame = (this.auraFrame + 1) % AURA_KEYS.length;
        for (const p of this.players.values()) p.aura?.setTexture(AURA_KEYS[this.auraFrame]);
      },
    });
  }

  private addAura(p: PlayerSprite): void {
    if (p.aura) return;
    const aura = this.add.image(0, SPRITE_SIZE / 2 - 5, AURA_KEYS[this.auraFrame]).setDisplaySize(60, 24);
    p.container.addAt(aura, 0);
    p.aura = aura;
  }

  sync(stage: Stage | null, play: PlaySpec | null): void {
    if (!this.ready) {
      this.pending = { stage, play };
      return;
    }
    if (play) {
      if (play.seq !== this.playedSeq) {
        this.playedSeq = play.seq;
        this.shownStage = play.stage;
        this.layout(play.stage, () => this.schedule(play.steps));
      }
      return;
    }
    if (stage !== this.shownStage) {
      this.shownStage = stage;
      this.layout(stage, null);
    }
  }

  private layout(stage: Stage | null, onReady: (() => void) | null): void {
    const gen = ++this.generation;
    this.stopAuraLoop();
    this.time.removeAllEvents();
    this.startAuraLoop();
    this.tweens.killAll();
    this.releaseHitStop();
    this.cameras.main.resetFX();
    this.cameras.main.setZoom(1).centerOn(FIELD_WIDTH / 2, FIELD_HEIGHT / 2);
    for (const obj of this.transient) obj.destroy();
    this.transient = [];
    this.banner.setVisible(false);
    this.bannerSub.setVisible(false);
    this.drawField(stage);
    this.clearPlayers();
    if (!stage) {
      this.ball.setVisible(false);
      return;
    }
    this.ball.setPosition(FIELD_WIDTH / 2, LOS_Y + 2).setAlpha(1).setVisible(true);
    const wanted = [...lineupEntries(stage.lineups.offense, 'offense'), ...lineupEntries(stage.lineups.defense, 'defense')];
    this.ensureTextures(wanted, () => {
      if (gen !== this.generation) return;
      for (const w of wanted) {
        const team = w.side === 'offense' ? stage.offenseTeam : other(stage.offenseTeam);
        this.addPlayer(w, stage.fatigue[team]?.[w.id] ?? 0, stage);
      }
      onReady?.();
    });
  }

  private ensureTextures(wanted: readonly Wanted[], done: () => void): void {
    const missing = wanted.filter((w) => {
      const key = textureKey(w.side, w.id);
      return !this.textures.exists(key) && !this.failedTextures.has(key);
    });
    if (missing.length === 0) {
      done();
      return;
    }
    for (const w of missing) this.load.image(textureKey(w.side, w.id), spriteSrc(w.side === 'offense' ? 'back' : 'front', w.id));
    this.load.once(Phaser.Loader.Events.COMPLETE, done);
    this.load.start();
  }

  private addPlayer(w: Wanted, level: number, stage: Stage): void {
    const { x, y } = slotPoint(w.slot);
    const key = textureKey(w.side, w.id);
    const body: Phaser.GameObjects.GameObject = this.textures.exists(key)
      ? this.add.image(0, 0, key).setDisplaySize(SPRITE_SIZE, SPRITE_SIZE)
      : this.add.circle(0, 0, 14, w.side === 'offense' ? COLORS.los : COLORS.endZoneOpp).setStrokeStyle(2, COLORS.line);
    const ratio = fatigueRatio(w.id, level);
    // mesma caixa de fatigueBarBox (layout.ts): 1 px acima do sprite
    const barY = -SPRITE_SIZE / 2 - 1 - BAR_HEIGHT / 2;
    const barBg = this.add.rectangle(0, barY, BAR_WIDTH, BAR_HEIGHT, COLORS.barBg);
    const bar = this.add
      .rectangle(-(BAR_WIDTH / 2 - 1), barY, Math.max(2, (BAR_WIDTH - 2) * ratio), BAR_HEIGHT - 2, fatigueColor(ratio))
      .setOrigin(0, 0.5);
    barBg.setVisible(level > 0);
    bar.setVisible(level > 0);
    const plateTop = SPRITE_SIZE / 2 + 1;
    const chip = this.add
      .text(0, plateTop, w.slot, {
        ...TEXT_STYLE, fontSize: '8px', stroke: undefined, strokeThickness: 0, backgroundColor: CHIP_BG[w.side], padding: { x: 3, y: 1 },
      })
      .setOrigin(0.5, 0);
    const name = this.add
      .text(0, plateTop + PLATE_HEIGHT / 2, plateText(speciesName(w.id)), {
        fontFamily: '"Pixelify Sans", monospace', fontSize: '10px', color: '#f8f8f0', stroke: '#181010', strokeThickness: 3, resolution: 2,
      })
      .setOrigin(0.5, 0);
    const shadow = this.add.ellipse(0, SPRITE_SIZE / 2 - 5, 30, 8, 0x0f380f, 0.35);
    const container = this.add.container(x, y, [shadow, body, barBg, bar, chip, name]).setDepth(w.side === 'defense' ? 10 : 11);
    const sprite: PlayerSprite = { container, body, slot: w.slot, id: w.id, side: w.side };
    this.players.set(`${w.side}:${w.id}`, sprite);
    if (hasAura(stage, w.side, w.id)) this.addAura(sprite);
  }

  private clearPlayers(): void {
    for (const p of this.players.values()) p.container.destroy();
    this.players.clear();
  }

  private drawField(stage: Stage | null): void {
    const g = this.fieldGfx;
    const lg = this.lineGfx;
    g.clear();
    lg.clear();
    for (const obj of this.fieldObjects) obj.destroy();
    this.fieldObjects = [];
    const ballOn = stage?.ballOn ?? 50;
    const right = FIELD_WIDTH - SIDELINE_W;

    g.fillStyle(COLORS.grassA, 1).fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    for (let yard = -10; yard < 110; yard += 10) {
      const top = yardLineY(yard + 10, ballOn);
      const bottom = yardLineY(yard, ballOn);
      if (bottom < 0 || top > FIELD_HEIGHT) continue;
      if (yard < 0 || yard >= 100) {
        const own = yard < 0;
        g.fillStyle(own ? COLORS.endZoneOwn : COLORS.endZoneOpp, 0.6).fillRect(0, top, FIELD_WIDTH, bottom - top);
        this.fieldObjects.push(this.add.tileSprite(0, top, FIELD_WIDTH, bottom - top, ENDZONE_KEY).setOrigin(0).setDepth(0.6).setAlpha(0.22));
        this.fieldObjects.push(
          this.add
            .text(FIELD_WIDTH / 2, (top + bottom) / 2, own ? 'SAFETY' : 'TOUCHDOWN', { ...TEXT_STYLE, fontSize: '14px', strokeThickness: 4 })
            .setOrigin(0.5)
            .setDepth(1)
            .setAlpha(0.45),
        );
      } else g.fillStyle((yard / 10) % 2 === 0 ? COLORS.grassA : COLORS.grassB, 1).fillRect(0, top, FIELD_WIDTH, bottom - top);
    }

    // fora de campo (mais escuro) e linhas laterais brancas
    lg.fillStyle(0x2f7a40, 1).fillRect(0, 0, SIDELINE_W - 3, FIELD_HEIGHT).fillRect(FIELD_WIDTH - SIDELINE_W + 3, 0, SIDELINE_W - 3, FIELD_HEIGHT);
    lg.fillStyle(COLORS.line, 0.9).fillRect(SIDELINE_W - 3, 0, 3, FIELD_HEIGHT).fillRect(FIELD_WIDTH - SIDELINE_W, 0, 3, FIELD_HEIGHT);

    // marcas de 1 jarda: nas laterais e nas hashes de dentro
    lg.fillStyle(COLORS.line, 0.55);
    for (let yard = 1; yard < 100; yard++) {
      if (yard % 5 === 0) continue;
      const y = Math.round(yardLineY(yard, ballOn));
      if (y < 0 || y > FIELD_HEIGHT) continue;
      lg.fillRect(SIDELINE_W, y, 6, 2).fillRect(right - 6, y, 6, 2);
      lg.fillRect(FIELD_WIDTH / 2 - 78, y, 6, 2).fillRect(FIELD_WIDTH / 2 + 72, y, 6, 2);
    }

    // linhas de 5 em 5 jardas e números de 10 em 10, mais para dentro do campo
    lg.lineStyle(2, COLORS.line, 0.85);
    for (const line of visibleYardLines(ballOn)) {
      lg.lineBetween(SIDELINE_W, line.y, right, line.y);
      if (line.label) {
        const style = { ...TEXT_STYLE, fontSize: '12px', strokeThickness: 4 };
        this.fieldObjects.push(this.add.text(SIDELINE_W + 6, line.y + 5, line.label, style).setDepth(1));
        this.fieldObjects.push(this.add.text(right - 6, line.y + 5, line.label, style).setOrigin(1, 0).setDepth(1));
      }
    }
    if (!stage) return;

    // linha de scrimmage e linha do 1º down, com os marcadores de corrente nas laterais
    lg.lineStyle(3, COLORS.los, 1).lineBetween(SIDELINE_W, LOS_Y, right, LOS_Y);
    lg.fillStyle(COLORS.los, 1).fillRect(0, LOS_Y - 8, SIDELINE_W - 3, 16).fillRect(FIELD_WIDTH - SIDELINE_W + 3, LOS_Y - 8, SIDELINE_W - 3, 16);
    const target = stage.ballOn + stage.yardsToGo;
    if (target < 100) {
      const y = yardLineY(target, stage.ballOn);
      lg.lineStyle(3, COLORS.firstDown, 1).lineBetween(SIDELINE_W, y, right, y);
      lg.fillStyle(COLORS.firstDown, 1).fillRect(0, y - 8, SIDELINE_W - 3, 16).fillRect(FIELD_WIDTH - SIDELINE_W + 3, y - 8, SIDELINE_W - 3, 16);
    }
  }

  private schedule(steps: readonly AnimStep[]): void {
    for (const step of steps) this.time.delayedCall(step.at, () => this.runStep(step));
  }

  private player(side: Side, id: number | null | undefined): PlayerSprite | undefined {
    return id === null || id === undefined ? undefined : this.players.get(`${side}:${id}`);
  }

  private bySlot(side: Side, prefix: string): PlayerSprite[] {
    return [...this.players.values()].filter((p) => p.side === side && p.slot.startsWith(prefix));
  }

  /** Faixa de texto no centro do campo. `d` é a duração já zerada com movimento reduzido. */
  private showBanner(text: string, color: string, duration: number, d: number, fontSize = '18px', sub?: string): void {
    this.banner.setText(text).setColor(color).setFontSize(fontSize).setScale(0.6).setAlpha(1).setVisible(true);
    const tweenDur = this.reduced ? 0 : Math.min(250, d / 2);
    this.tweens.add({ targets: this.banner, scale: 1, duration: tweenDur, ease: 'Back.easeOut' });
    if (sub) {
      this.bannerSub.setText(sub).setColor(color).setScale(0.6).setAlpha(1).setVisible(true);
      this.tweens.add({ targets: this.bannerSub, scale: 1, duration: tweenDur, ease: 'Back.easeOut' });
    } else {
      this.bannerSub.setVisible(false);
    }
    this.time.delayedCall(duration, () => {
      this.banner.setVisible(false);
      this.bannerSub.setVisible(false);
    });
  }

  private floatText(x: number, y: number, text: string, color: string, fontSize = 10): void {
    const t = this.add.text(clampTextX(x, text, fontSize), y, text, { ...TEXT_STYLE, color, fontSize: `${fontSize}px` }).setOrigin(0.5).setDepth(30);
    this.transient.push(t);
    if (this.reduced) {
      // Texto informativo: fica parado e some depois, sem tween.
      this.time.delayedCall(900, () => t.destroy());
      return;
    }
    this.tweens.add({ targets: t, y: y - 20, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  /** Defensores de DL e LB cruzam a linha em sequência (menos `except`, que já está no duelo). */
  private blitzRush(plan: { rush: number; stagger: number }, d: number, except?: PlayerSprite): void {
    if (plan.rush <= 0) return;
    const rushers = [...this.bySlot('defense', 'DL'), ...this.bySlot('defense', 'LB')].filter((p) => p !== except);
    rushers.forEach((p, i) => {
      this.tweens.add({ targets: p.container, y: p.container.y + plan.rush, duration: d * 0.6, delay: this.reduced ? 0 : i * plan.stagger * d, ease: 'Cubic.easeOut' });
    });
  }

  /** Bola de `start` a `end`. Reta quando `lift` é 0; senão em arco, dirigida por um contador de 0 a 1. */
  private flyBall(start: Point, end: Point, lift: number, shadow: boolean, duration: number, delay = 0): void {
    if (lift === 0 || duration === 0) {
      this.tweens.add({ targets: this.ball, x: end.x, y: end.y, duration, delay, ease: 'Sine.easeOut' });
      return;
    }
    const ground = shadow ? this.add.ellipse(start.x, start.y + 6, 10, 4, 0x0f380f, 0.4).setDepth(19) : null;
    if (ground) this.transient.push(ground);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      delay,
      ease: 'Sine.easeOut',
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        const t = Number(tween.getValue());
        const p = arcPoint(start, end, lift, t);
        this.ball.setPosition(p.x, p.y);
        ground?.setPosition(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t + 6);
      },
      onComplete: () => ground?.destroy(),
    });
  }

  /** Limpa hit-stop e loop da aura sem tocar em tweens/time (a cena está sendo encerrada ou destruída). */
  private disposeHitStop(): void {
    this.generation++;
    this.stopAuraLoop();
    if (this.hitStopTimer !== null) {
      clearTimeout(this.hitStopTimer);
      this.hitStopTimer = null;
    }
  }

  /** Devolve o relógio normal ao Phaser (fim do hit-stop ou nova jogada). */
  private releaseHitStop(): void {
    if (this.hitStopTimer !== null) {
      clearTimeout(this.hitStopTimer);
      this.hitStopTimer = null;
    }
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
  }

  /** Congela tweens e agendamentos por `ms`. O relógio do Phaser fica parado, então a retomada usa o do navegador. */
  private hitStop(ms: number): void {
    if (ms <= 0) return;
    if (this.hitStopTimer !== null) clearTimeout(this.hitStopTimer);
    const gen = this.generation;
    this.tweens.timeScale = 0;
    this.time.timeScale = 0;
    this.hitStopTimer = setTimeout(() => {
      if (gen === this.generation) this.releaseHitStop();
    }, ms);
  }

  private anchorPoint(anchor: FxAnchor, focus: Point | null): Point {
    if (focus) return focus;
    if (anchor === 'qb') {
      const qb = this.bySlot('offense', 'QB')[0];
      if (qb) return { x: qb.container.x, y: qb.container.y };
    }
    return { x: this.ball.x, y: this.ball.y };
  }

  private zoomOn(plan: ZoomPlan, focus: Point | null): void {
    const p = panTarget(this.anchorPoint(plan.anchor, focus));
    const cam = this.cameras.main;
    cam.zoomTo(plan.scale, plan.ms, 'Sine.easeOut', true);
    cam.pan(p.x, p.y, plan.ms, 'Sine.easeOut', true);
  }

  /** Rajada única de partículas; o emissor morre sozinho e o layout() também o destrói. */
  private burst(plan: BurstPlan, at: Point): void {
    const emitter = this.add
      .particles(at.x, at.y, SPARK_KEY, {
        emitting: false,
        lifespan: plan.lifespan,
        speed: { min: plan.speedMin, max: plan.speedMax },
        angle: { min: plan.angleMin, max: plan.angleMax },
        gravityY: plan.gravityY,
        tint: plan.colors,
        scale: { start: 2, end: 1 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(35);
    this.transient.push(emitter);
    emitter.explode(plan.count);
    this.time.delayedCall(plan.lifespan + 100, () => emitter.destroy());
  }

  /** Aplica o plano de efeitos do passo (fx.ts). `focus` é o ponto do passo, quando ele tem um. */
  private applyFx(step: AnimStep, focus: Point | null = null, carrier?: PlayerSprite): void {
    const plan = fxFor(step, { reduced: this.reduced, coarse: this.coarse });
    this.hitStop(plan.hitStop);
    if (plan.tilt !== null && carrier) {
      this.tweens.add({ targets: carrier.body, angle: plan.tilt, duration: step.duration / 2, yoyo: true });
    }
    if (plan.zoom) this.zoomOn(plan.zoom, focus);
    if (plan.burst) this.burst(plan.burst, this.anchorPoint(plan.burst.anchor, focus));
  }

  /** Agenda `applyFx` para o fim do movimento (chegada da bola no chute ou queda no sack), protegido por `generation`. */
  private scheduleFx(delay: number, step: AnimStep, focus: Point | null = null): void {
    const gen = this.generation;
    this.time.delayedCall(delay, () => {
      if (gen === this.generation) this.applyFx(step, focus);
    });
  }

  private runStep(step: AnimStep): void {
    const d = this.reduced ? 0 : step.duration;
    switch (step.kind) {
      case 'SNAP': {
        const qb = this.bySlot('offense', 'QB')[0];
        this.tweens.add({ targets: this.ball, x: qb?.container.x ?? FIELD_WIDTH / 2, y: (qb?.container.y ?? LOS_Y + 60) - 4, duration: d });
        break;
      }
      case 'BLOCK': {
        const plan = blockPlan(step.blitz);
        // No blitz o tremor dos DL some: dois tweens em `y` brigariam e o avanço seria desfeito.
        const shaking = plan.rush > 0 ? this.bySlot('offense', 'OL') : [...this.bySlot('offense', 'OL'), ...this.bySlot('defense', 'DL')];
        for (const p of shaking) {
          this.tweens.add({ targets: p.container, y: p.container.y + (p.side === 'offense' ? -4 : 4), duration: d / 4, yoyo: true, repeat: 1 });
        }
        this.blitzRush(plan, d);
        break;
      }
      case 'CLASH': {
        const off = this.player('offense', step.off);
        const def = this.player('defense', step.def);
        if (!off || !def) break;
        const mx = (off.container.x + def.container.x) / 2;
        const my = (off.container.y + def.container.y) / 2;
        for (const p of [off, def]) {
          this.tweens.add({
            targets: p.container,
            x: p.container.x + (mx - p.container.x) * 0.5,
            y: p.container.y + (my - p.container.y) * 0.5,
            duration: d * 0.5,
            yoyo: true,
          });
        }
        this.applyFx(step, { x: mx, y: my });
        // Blitz contra corrida ou screen não tem bloqueio: os outros defensores avançam junto do duelo.
        this.blitzRush(blockPlan(step.blitz), d, def);
        const fx = clashFx(step.mult, step.effect);
        if (fx.text) this.floatText(mx, my - 24, fx.text, fx.color, fx.fontSize);
        // Com movimento reduzido o "atravessa" vira cinza: a informação fica, o piscar sai.
        const weaken = this.reduced && fx.weaken === 'ghost' ? 'gray' : fx.weaken;
        if (weaken === 'gray') {
          applyTint(off.body, 0x888888);
          this.time.delayedCall(step.duration, () => applyTint(off.body, null));
        } else if (weaken === 'ghost') {
          this.tweens.add({ targets: off.body, alpha: 0.25, duration: d * 0.25, yoyo: true });
        }
        if (!this.reduced) {
          if (fx.shake > 0) this.cameras.main.shake(120, fx.shake);
          if (fx.flash) this.cameras.main.flash(150, 248, 208, 48);
        }
        break;
      }
      case 'THROW': {
        const from = this.player('offense', step.from) ?? this.bySlot('offense', 'QB')[0];
        const to = this.player('offense', step.to);
        if (!to) break;
        const plan = throwPlan(step.category);
        const start: Point = from ? { x: from.container.x, y: from.container.y - 4 } : { x: this.ball.x, y: this.ball.y };
        const end: Point = { x: to.container.x, y: to.container.y - 4 };
        // Com movimento reduzido o passe é sempre reto: o arco e a finta são só movimento.
        const lift = this.reduced ? 0 : plan.lift;
        this.ball.setPosition(start.x, start.y);
        if (plan.qbDrop > 0 && from && !this.reduced) {
          this.tweens.add({ targets: from.container, y: from.container.y + plan.qbDrop, duration: d * 0.4, ease: 'Cubic.easeOut' });
        }
        const rb = plan.fake && !this.reduced ? this.bySlot('offense', 'RB')[0] : undefined;
        if (rb) {
          // finta: a bola vai ao RB, volta ao QB e só então sai o passe
          this.tweens.add({ targets: this.ball, x: rb.container.x, y: rb.container.y - 4, duration: d * 0.2, ease: 'Cubic.easeOut' });
          this.tweens.add({ targets: this.ball, x: start.x, y: start.y, duration: d * 0.2, delay: d * 0.2, ease: 'Cubic.easeOut' });
          this.flyBall(start, end, lift, plan.shadow, d * 0.6, d * 0.4);
        } else {
          this.flyBall(start, end, lift, plan.shadow, d);
        }
        break;
      }
      case 'RUN': {
        const carrier = this.player('offense', step.carrier);
        if (!carrier) break;
        const plan = runPlan(step.category);
        const x0 = carrier.container.x;
        const y0 = carrier.container.y;
        const y = clampY(y0 - step.yards * PX_PER_YARD);
        if (plan.drift > 0 && d > 0) {
          // por fora: deriva para a lateral mais próxima ao longo da corrida
          const sign = driftSign(x0, step.carrier);
          this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: d,
            ease: 'Quad.easeOut',
            onUpdate: (tween: Phaser.Tweens.Tween) => {
              const t = Number(tween.getValue());
              const x = clampX(x0 + sign * plan.drift * Math.sin((t * Math.PI) / 2));
              const cy = y0 + (y - y0) * t;
              carrier.container.setPosition(x, cy);
              this.ball.setPosition(x, cy - 4);
            },
          });
        } else {
          this.tweens.add({ targets: carrier.container, y, duration: d, ease: 'Quad.easeOut' });
          this.tweens.add({ targets: this.ball, x: carrier.container.x, y: y - 4, duration: d, ease: 'Quad.easeOut' });
        }
        if (plan.jitter > 0 && !this.reduced) {
          // por dentro: as linhas tremem enquanto o RB entra no bolo
          for (const p of [...this.bySlot('offense', 'OL'), ...this.bySlot('defense', 'DL')]) {
            this.tweens.add({ targets: p.container, x: p.container.x + plan.jitter, duration: 40, yoyo: true, repeat: 3 });
          }
        }
        break;
      }
      case 'TACKLE': {
        const by = this.player('defense', step.by);
        const carrier = this.player('offense', step.carrier);
        if (!by || !carrier) break;
        this.tweens.add({ targets: by.container, x: carrier.container.x + 10, y: carrier.container.y - 10, duration: d });
        this.applyFx(step, null, carrier);
        break;
      }
      case 'INCOMPLETE':
        this.tweens.add({ targets: this.ball, y: this.ball.y + 16, alpha: 0.3, duration: d });
        this.floatText(this.ball.x, this.ball.y - 16, 'INCOMPLETO', '#f8f8f0');
        break;
      case 'SACK': {
        const qb = this.player('offense', step.qb);
        if (!qb) break;
        const y = clampY(qb.container.y - step.yards * PX_PER_YARD);
        this.tweens.add({ targets: qb.container, y, duration: d });
        this.tweens.add({ targets: this.ball, x: qb.container.x, y: y - 4, duration: d });
        const by = this.player('defense', step.by);
        if (by) this.tweens.add({ targets: by.container, x: qb.container.x + 10, y: y - 10, duration: d });
        this.floatText(qb.container.x, y - 30, 'SACK!', '#f86858');
        this.scheduleFx(d, step, { x: qb.container.x, y });
        break;
      }
      case 'TURNOVER': {
        const by = this.player('defense', step.by);
        if (by) this.tweens.add({ targets: this.ball, x: by.container.x, y: by.container.y - 4, duration: d });
        this.applyFx(step);
        if (!this.reduced) this.cameras.main.flash(150, 208, 48, 40);
        break;
      }
      case 'KICK': {
        const y = clampY(this.ball.y - step.distance * PX_PER_YARD);
        const drift = step.good === false ? 60 : 0;
        const targetX = this.ball.x + drift;
        this.tweens.add({ targets: this.ball, x: targetX, y, duration: d, ease: 'Sine.easeOut' });
        this.scheduleFx(d, step, { x: targetX, y });
        break;
      }
      case 'BANNER': {
        const color = step.tone === 'good' ? '#f8d030' : step.tone === 'bad' ? '#f86858' : '#f8f8f0';
        this.showBanner(step.text, color, step.duration, d);
        this.applyFx(step);
        break;
      }
      case 'ZONE': {
        const p = this.player(step.side, step.species);
        if (step.enter) {
          if (p) this.addAura(p);
          const perk = step.xFactor ? perkInfo(step.xFactor).name : undefined;
          this.showBanner(zoneBannerText(speciesName(step.species)), '#f8d030', step.duration, d, '12px', perk);
        } else if (p?.aura) {
          p.aura.destroy();
          p.aura = undefined;
        }
        break;
      }
      case 'ZONE_CLASH':
        this.showBanner(CLASH_BANNER, '#f8d030', step.duration, d, '12px');
        break;
      case 'PULSE':
        this.showBanner(pulseBannerText(step.tier), '#f8f8f0', step.duration, d, '12px');
        break;
    }
  }
}
