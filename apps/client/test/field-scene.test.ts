import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stage } from '../src/match/matchState';
import type { AnimStep } from '../src/match/timeline';

// O Phaser precisa de canvas e janela: trocamos por uma Scene vazia. Só `Scene` e os nomes de evento do loader são usados em runtime.
vi.mock('phaser', () => {
  class Scene {
    constructor(public key?: string) {}
  }
  return {
    default: {
      Scene,
      Loader: { Events: { FILE_LOAD_ERROR: 'loaderror', COMPLETE: 'complete' } },
      Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    },
  };
});

const { FieldScene } = await import('../src/phaser/FieldScene');
const { FIELD_HEIGHT, FIELD_WIDTH, LOS_Y, SPRITE_SIZE } = await import('../src/phaser/layout');

interface Call {
  method: string;
  args: unknown[];
}
interface Fake {
  kind: string;
  args: unknown[];
  calls: Call[];
  proxy: any;
}

/** Câmera falsa: tudo é espião; setZoom e centerOn devolvem a própria câmera (encadeiam). */
const fakeCamera = () => ({
  shake: vi.fn(), flash: vi.fn(), zoomTo: vi.fn(), pan: vi.fn(), resetFX: vi.fn(),
  setZoom: vi.fn().mockReturnThis(), centerOn: vi.fn().mockReturnThis(),
});

/** Objeto de jogo falso: aceita qualquer método encadeado e guarda as chamadas para os testes olharem. */
function fakeScene() {
  const created: Fake[] = [];
  const object = (kind: string, args: unknown[]): any => {
    const fake: Fake = { kind, args, calls: [], proxy: null };
    fake.proxy = new Proxy(
      {},
      {
        get: (_t, prop: string) => {
          if (prop === 'then') return undefined;
          if (prop === 'x' || prop === 'y') return 0;
          return (...a: unknown[]) => {
            fake.calls.push({ method: prop, args: a });
            return fake.proxy;
          };
        },
      },
    );
    created.push(fake);
    return fake.proxy;
  };
  const factory = (kind: string) => (...args: unknown[]) => object(kind, args);
  const loaded = new Set<string>();
  const loadImages: [string, string][] = [];
  const onceCallbacks: (() => void)[] = [];
  const scene = new FieldScene() as any;
  scene.add = {
    graphics: factory('graphics'), tileSprite: factory('tileSprite'), image: factory('image'), text: factory('text'),
    rectangle: factory('rectangle'), ellipse: factory('ellipse'), circle: factory('circle'), container: factory('container'),
    particles: factory('particles'),
  };
  scene.make = { graphics: factory('makeGraphics') };
  scene.textures = { exists: (key: string) => loaded.has(key) };
  scene.load = {
    image: (key: string, url: string) => loadImages.push([key, url]),
    on: () => {},
    once: (_e: string, cb: () => void) => onceCallbacks.push(cb),
    start: () => {
      for (const [key] of loadImages) loaded.add(key);
      for (const cb of onceCallbacks.splice(0)) cb();
    },
  };
  const onceEvents = new Map<string, { fn: (...a: unknown[]) => void; ctx?: unknown }[]>();
  scene.events = {
    once: (event: string, fn: (...a: unknown[]) => void, ctx?: unknown) => {
      const list = onceEvents.get(event) ?? [];
      list.push({ fn, ctx });
      onceEvents.set(event, list);
    },
    emit: (event: string, ...args: unknown[]) => {
      for (const h of (onceEvents.get(event) ?? []).splice(0)) h.fn.apply(h.ctx, args);
    },
  };
  const delayed: { ms: number; fn: () => void }[] = [];
  const loops: { delay: number; callback: () => void; removed: boolean }[] = [];
  scene.time = {
    removeAllEvents: () => {},
    delayedCall: (ms: number, fn: () => void) => delayed.push({ ms, fn }),
    addEvent: (cfg: { delay: number; callback: () => void }) => {
      const entry = { ...cfg, removed: false };
      loops.push(entry);
      return {
        remove: () => {
          entry.removed = true;
        },
      };
    },
  };
  scene.tweens = { killAll: () => {}, add: () => {}, addCounter: () => {} };
  scene.cameras = { main: fakeCamera() };
  const of = (kind: string) => created.filter((c) => c.kind === kind);
  const texts = () => of('text').map((c) => String(c.args[2]));
  return { scene, created, of, texts, loadImages, loaded, delayed, loops };
}

const stage = (over: Partial<Stage> = {}): Stage => ({
  turnId: 1,
  offenseTeam: 'A',
  ballOn: 50,
  yardsToGo: 10,
  lineups: { offense: { QB: 63, RB: 25 }, defense: { DL1: 95, S1: 16 } },
  fatigue: { A: {}, B: {} },
  ...over,
});

let t: ReturnType<typeof fakeScene>;
beforeEach(() => {
  t = fakeScene();
});

const lineCalls = (t2: typeof t, method: string): Call[] =>
  t2.of('graphics').flatMap((g) => g.calls.filter((c) => c.method === method));

describe('FieldScene: bola e texturas', () => {
  it('preload pede o sprite da bola em BASE_URL/ball.png', () => {
    t.scene.preload();
    expect(t.loadImages).toEqual([['ball', '/ball.png']]);
  });

  it('create usa o sprite da bola (não mais uma elipse), escondido até haver partida', () => {
    t.scene.create();
    const ball = t.of('image')[0];
    expect(ball.args[2]).toBe('ball');
    expect(ball.calls.map((c) => c.method)).toContain('setVisible');
    expect(ball.calls.at(-1)).toEqual({ method: 'setVisible', args: [false] });
    expect(t.of('ellipse')).toHaveLength(0);
  });

  it('gera as texturas de grama e de zona de gol no código', () => {
    t.scene.create();
    const generated = t.of('makeGraphics').flatMap((g) => g.calls.filter((c) => c.method === 'generateTexture').map((c) => c.args));
    expect(generated).toEqual([
      ['grass-noise', 32, 32], ['endzone-stripes', 16, 16], ['fx-spark', 2, 2], ['zone-aura-0', 32, 32], ['zone-aura-1', 32, 32],
    ]);
  });

  it('cobre o campo com a grama pontilhada por cima das faixas', () => {
    t.scene.create();
    const noise = t.of('tileSprite').find((c) => c.args[4] === 'grass-noise');
    expect(noise).toBeDefined();
    expect(noise!.args.slice(2, 4)).toEqual([FIELD_WIDTH, FIELD_HEIGHT]);
  });
});

describe('FieldScene: partida', () => {
  it('sync com estágio mostra a bola na linha de scrimmage e pede os sprites da escalação', () => {
    t.scene.create();
    t.scene.sync(stage(), null);
    const ball = t.of('image')[0];
    expect(ball.calls).toContainEqual({ method: 'setPosition', args: [FIELD_WIDTH / 2, LOS_Y + 2] });
    expect(ball.calls.at(-1)).toEqual({ method: 'setVisible', args: [true] });
    // ataque de costas (back), defesa de frente (front)
    expect(t.loadImages.map(([key]) => key).sort()).toEqual(['back-25', 'back-63', 'front-16', 'front-95']);
    expect(t.loadImages.find(([key]) => key === 'back-25')![1]).toBe('/sprites/bw/back/25.png');
    expect(t.loadImages.find(([key]) => key === 'front-95')![1]).toBe('/sprites/bw/front/95.png');
  });

  it('cada Pokémon em campo ganha sombra e sprite', () => {
    t.scene.create();
    t.scene.sync(stage(), null);
    const shadows = t.of('ellipse');
    expect(shadows).toHaveLength(4);
    for (const s of shadows) expect(s.args.slice(0, 4)).toEqual([0, SPRITE_SIZE / 2 - 5, 30, 8]);
    expect(t.of('image').filter((c) => c.args[2] !== 'ball')).toHaveLength(4);
  });

  it('sem sprite carregado cai num círculo, mas ainda desenha a sombra', () => {
    t.scene.create();
    t.scene.sync(stage(), null);
    t.loaded.clear();
    t.created.length = 0;
    t.scene.sync(stage({ turnId: 2, lineups: { offense: { QB: 63 }, defense: {} } }), null);
    expect(t.of('ellipse')).toHaveLength(1);
  });

  it('sem estágio esconde a bola e não desenha linhas de partida', () => {
    t.scene.create();
    t.scene.sync(null, null);
    expect(t.of('image')[0].calls.at(-1)).toEqual({ method: 'setVisible', args: [false] });
    expect(lineCalls(t, 'lineStyle').filter((c) => c.args[0] === 3)).toHaveLength(0);
  });
});

describe('FieldScene: campo', () => {
  it('no meio do campo não há zona de gol; os números de jarda aparecem dos dois lados', () => {
    t.scene.create();
    t.scene.sync(stage({ ballOn: 50 }), null);
    expect(t.texts()).not.toContain('TOUCHDOWN');
    expect(t.texts()).not.toContain('SAFETY');
    expect(t.texts().filter((s) => s === '50')).toHaveLength(2);
  });

  it('perto do gol adversário mostra TOUCHDOWN; perto do próprio gol mostra SAFETY', () => {
    t.scene.create();
    t.scene.sync(stage({ ballOn: 96, yardsToGo: 4 }), null);
    expect(t.texts()).toContain('TOUCHDOWN');
    expect(t.texts()).not.toContain('SAFETY');
    t.scene.sync(stage({ turnId: 2, ballOn: 3 }), null);
    expect(t.texts()).toContain('SAFETY');
  });

  it('as zonas de gol ganham listras e o desenho anterior é destruído ao redesenhar', () => {
    t.scene.create();
    t.scene.sync(stage({ ballOn: 96, yardsToGo: 4 }), null);
    const stripes = t.of('tileSprite').filter((c) => c.args[4] === 'endzone-stripes');
    expect(stripes).toHaveLength(1);
    const before = t.created.filter((c) => c.kind === 'text' && ['TOUCHDOWN'].includes(String(c.args[2])));
    t.scene.sync(stage({ turnId: 2, ballOn: 50 }), null);
    for (const old of [...stripes, ...before]) expect(old.calls.map((c) => c.method)).toContain('destroy');
  });

  it('desenha a linha amarela do 1º down e os marcadores de corrente nas laterais', () => {
    t.scene.create();
    t.scene.sync(stage({ ballOn: 30, yardsToGo: 10 }), null);
    const yellowLine = lineCalls(t, 'lineStyle').find((c) => c.args[1] === 0xf8d030);
    expect(yellowLine).toBeDefined();
    const yellowMarkers = lineCalls(t, 'fillStyle').filter((c) => c.args[0] === 0xf8d030);
    expect(yellowMarkers.length).toBeGreaterThan(0);
    const blueLine = lineCalls(t, 'lineStyle').find((c) => c.args[1] === 0x3058c0);
    expect(blueLine).toBeDefined();
  });

  it('com o 1º down além da linha de gol não há linha amarela', () => {
    t.scene.create();
    t.scene.sync(stage({ ballOn: 96, yardsToGo: 4 }), null);
    expect(lineCalls(t, 'lineStyle').find((c) => c.args[1] === 0xf8d030)).toBeUndefined();
  });

  it('desenha hashes de 1 jarda só fora das linhas de 5 jardas', () => {
    t.scene.create();
    t.scene.sync(stage({ ballOn: 50 }), null);
    // cada jarda visível sem linha própria gera 4 marcas (2 laterais + 2 hashes), de 6x2 px
    const ticks = lineCalls(t, 'fillRect').filter((c) => c.args[2] === 6 && c.args[3] === 2);
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks.length % 4).toBe(0);
  });
});

/** Roda os passos na hora (delayedCall síncrono) e grava tweens, contadores e efeitos de câmera. */
function playSteps(t2: typeof t, steps: any[], opts: { reduced?: boolean; coarse?: boolean } = {}) {
  const tweens: any[] = [];
  const counters: any[] = [];
  const camera = fakeCamera();
  t2.scene.create();
  t2.scene.reduced = !!opts.reduced;
  t2.scene.coarse = !!opts.coarse;
  t2.scene.tweens = { killAll: () => {}, add: (c: any) => tweens.push(c), addCounter: (c: any) => counters.push(c) };
  t2.scene.cameras = { main: camera };
  t2.scene.time = { removeAllEvents: () => {}, delayedCall: (_ms: number, cb: () => void) => cb() };
  const s = stage();
  t2.scene.sync(s, { seq: 1, stage: s, steps });
  return { tweens, counters, camera };
}
const at = { at: 0, duration: 550 };
const clash = (extra: object) => ({ kind: 'CLASH', off: 25, def: 95, effect: null, ...at, ...extra });

describe('FieldScene: efetividade no CLASH', () => {
  it('4x: flash, tremor forte e texto com o multiplicador', () => {
    const { camera } = playSteps(t, [clash({ effect: 'SUPER', mult: 4 })]);
    expect(camera.shake).toHaveBeenCalledWith(120, 0.008);
    expect(camera.flash).toHaveBeenCalledWith(150, 248, 208, 48);
    expect(t.texts()).toContain('É super efetivo! (×4)');
  });

  it('2x: flash e tremor médio', () => {
    const { camera } = playSteps(t, [clash({ effect: 'SUPER', mult: 2 })]);
    expect(camera.shake).toHaveBeenCalledWith(120, 0.004);
    expect(camera.flash).toHaveBeenCalled();
  });

  it('½x: o atacante fica cinza e depois volta; sem tremor', () => {
    const { camera } = playSteps(t, [clash({ effect: 'WEAK', mult: 0.5 })]);
    const body = t.of('image').find((c) => c.args[2] === 'back-25')!;
    expect(body.calls).toContainEqual({ method: 'setTint', args: [0x888888] });
    expect(body.calls).toContainEqual({ method: 'clearTint', args: [] });
    expect(camera.shake).not.toHaveBeenCalled();
    expect(t.texts()).toContain('Não é muito efetivo...');
  });

  it('0x: o atacante pisca (alpha) e o texto aparece', () => {
    const { tweens } = playSteps(t, [clash({ effect: 'IMMUNE', mult: 0 })]);
    const body = t.of('image').find((c) => c.args[2] === 'back-25')!;
    expect(tweens.some((c) => c.targets === body.proxy && c.alpha === 0.25 && c.yoyo)).toBe(true);
    expect(t.texts()).toContain('Não teve efeito...');
  });

  it('sem elemento (carta básica): tremor pequeno e nenhum texto', () => {
    const { camera } = playSteps(t, [clash({ effect: null, mult: null })]);
    expect(camera.shake).toHaveBeenCalledWith(120, 0.002);
    expect(camera.flash).not.toHaveBeenCalled();
  });

  it('passo antigo, sem mult nem category, não quebra', () => {
    expect(() => playSteps(t, [clash({})])).not.toThrow();
  });

  it('reduced motion: sem tremor nem flash, mas o texto e o tint continuam', () => {
    const { camera } = playSteps(t, [clash({ effect: 'SUPER', mult: 4 })], { reduced: true });
    expect(camera.shake).not.toHaveBeenCalled();
    expect(camera.flash).not.toHaveBeenCalled();
    expect(t.texts()).toContain('É super efetivo! (×4)');
  });

  it('reduced motion: 0x vira cinza em vez de piscar', () => {
    const { tweens } = playSteps(t, [clash({ effect: 'IMMUNE', mult: 0 })], { reduced: true });
    const body = t.of('image').find((c) => c.args[2] === 'back-25')!;
    expect(body.calls).toContainEqual({ method: 'setTint', args: [0x888888] });
    expect(tweens.some((c) => c.targets === body.proxy && c.alpha === 0.25)).toBe(false);
  });
});

const throwStep = (category?: string) => ({ kind: 'THROW', from: 63, to: 25, at: 0, duration: 450, category });
const runStep = (category?: string) => ({ kind: 'RUN', carrier: 25, yards: 6, at: 0, duration: 700, category });

describe('FieldScene: passes por categoria', () => {
  it('passe curto: a bola voa reta (um tween, sem contador)', () => {
    const { tweens, counters } = playSteps(t, [throwStep('SHORT_PASS')]);
    const ball = t.of('image')[0].proxy;
    expect(tweens.some((c) => c.targets === ball && c.ease === 'Sine.easeOut')).toBe(true);
    expect(counters).toHaveLength(0);
  });

  it('passe longo: arco dirigido por contador, com sombra no chão', () => {
    const { counters } = playSteps(t, [throwStep('DEEP_PASS')]);
    expect(counters).toHaveLength(1);
    expect(counters[0]).toMatchObject({ from: 0, to: 1, duration: 450 });
    expect(t.of('ellipse').some((c) => c.args[2] === 10 && c.args[3] === 4)).toBe(true);
  });

  it('o contador do arco move a bola e a sombra', () => {
    const { counters } = playSteps(t, [throwStep('DEEP_PASS')]);
    const ball = t.of('image')[0];
    const before = ball.calls.filter((c) => c.method === 'setPosition').length;
    counters[0].onUpdate({ getValue: () => 0.5 });
    expect(ball.calls.filter((c) => c.method === 'setPosition').length).toBe(before + 1);
    const shadow = t.of('ellipse').find((c) => c.args[2] === 10 && c.args[3] === 4)!;
    expect(shadow.calls.map((c) => c.method)).toContain('setPosition');
  });

  it('troca de estágio no meio do arco destrói a sombra', () => {
    playSteps(t, [throwStep('DEEP_PASS')]);
    const shadow = t.of('ellipse').find((c) => c.args[2] === 10 && c.args[3] === 4)!;
    t.scene.sync(stage({ turnId: 9 }), null);
    expect(shadow.calls.map((c) => c.method)).toContain('destroy');
  });

  it('play-action: a bola passa pelo RB antes do passe (dois movimentos, o segundo atrasado)', () => {
    const { tweens, counters } = playSteps(t, [throwStep('PLAY_ACTION')]);
    const ball = t.of('image')[0].proxy;
    expect(tweens.filter((c) => c.targets === ball)).toHaveLength(2); // ida ao RB e volta ao QB
    expect(counters[0].delay).toBeGreaterThan(0); // passe em arco, depois do handoff
  });

  it('screen: o QB recua', () => {
    const { tweens } = playSteps(t, [throwStep('SCREEN')]);
    const qb = t.of('container')[0].proxy;
    expect(tweens.some((c) => c.targets === qb && c.y === 12)).toBe(true);
  });

  it('passo sem categoria: passe reto, sem erro', () => {
    const { counters } = playSteps(t, [throwStep(undefined)]);
    expect(counters).toHaveLength(0);
  });

  it('reduced motion: passe longo vai reto, sem arco nem sombra', () => {
    const { counters } = playSteps(t, [throwStep('DEEP_PASS')], { reduced: true });
    expect(counters).toHaveLength(0);
    expect(t.of('ellipse').some((c) => c.args[2] === 10 && c.args[3] === 4)).toBe(false);
  });
});

describe('FieldScene: corridas por categoria', () => {
  it('por dentro: o RB sobe reto e as linhas tremem', () => {
    const { tweens, counters } = playSteps(t, [runStep('RUN_INSIDE')]);
    expect(counters).toHaveLength(0);
    expect(tweens.filter((c) => c.yoyo && c.repeat === 3).length).toBeGreaterThan(0);
  });

  it('por fora: arco lateral por contador, sem tremor', () => {
    const { tweens, counters } = playSteps(t, [runStep('RUN_OUTSIDE')]);
    expect(counters).toHaveLength(1);
    expect(counters[0]).toMatchObject({ from: 0, to: 1, duration: 700 });
    expect(tweens.filter((c) => c.yoyo && c.repeat === 3)).toHaveLength(0);
  });

  it('reduced motion: sem tremor e sem arco, só o deslocamento', () => {
    const { tweens, counters } = playSteps(t, [runStep('RUN_INSIDE')], { reduced: true });
    expect(counters).toHaveLength(0);
    expect(tweens.filter((c) => c.yoyo && c.repeat === 3)).toHaveLength(0);
  });
});

describe('FieldScene: texto de efetividade', () => {
  it('o texto largo do 4x não sai do campo quando o duelo é na borda', () => {
    playSteps(t, [clash({ effect: 'SUPER', mult: 4 })]); // containers falsos em x = 0
    const label = t.of('text').find((c) => c.args[2] === 'É super efetivo! (×4)')!;
    expect(label.args[0]).toBeGreaterThanOrEqual(294 / 2 + 4);
  });
});

describe('FieldScene: blitz contra corrida', () => {
  it('o confronto com blitz manda os outros defensores cruzarem a linha, sem mexer no defensor do duelo', () => {
    const lineup = stage({ lineups: { offense: { QB: 63, RB: 25 }, defense: { DL1: 95, DL2: 96, LB1: 97 } } });
    const tweens: any[] = [];
    t.scene.create();
    t.scene.reduced = false;
    t.scene.tweens = { killAll: () => {}, add: (c: any) => tweens.push(c), addCounter: () => {} };
    t.scene.cameras = { main: fakeCamera() };
    t.scene.time = { removeAllEvents: () => {}, delayedCall: (_ms: number, cb: () => void) => cb() };
    t.scene.sync(lineup, { seq: 1, stage: lineup, steps: [clash({ blitz: true })] });
    const rushes = tweens.filter((c) => c.y === 14);
    expect(rushes).toHaveLength(2); // DL2 e LB1; o DL1 (95) é o defensor do duelo
    const duelist = t.of('container')[2].proxy; // QB, RB, DL1, DL2, LB1
    expect(rushes.some((c) => c.targets === duelist)).toBe(false);
  });
});

describe('FieldScene: blitz', () => {
  const block = (blitz: boolean) => ({ kind: 'BLOCK', category: 'SHORT_PASS', blitz, at: 0, duration: 350 });

  it('com blitz a defesa cruza a linha, escalonada', () => {
    const lineup = stage({ lineups: { offense: { QB: 63, OL1: 80 }, defense: { DL1: 95, DL2: 96, LB1: 97 } } });
    const tweens: any[] = [];
    t.scene.create();
    t.scene.reduced = false;
    t.scene.tweens = { killAll: () => {}, add: (c: any) => tweens.push(c), addCounter: () => {} };
    t.scene.time = { removeAllEvents: () => {}, delayedCall: (_ms: number, cb: () => void) => cb() };
    t.scene.sync(lineup, { seq: 1, stage: lineup, steps: [block(true)] });
    const rushes = tweens.filter((c) => c.y === 14);
    expect(rushes).toHaveLength(3);
    expect(rushes.map((c) => c.delay)).toEqual([0, 35, 70]); // 10% da duração (350 ms) por defensor
    // o tremor do bloqueio não pode brigar com o avanço: os DL não recebem o yoyo
    const dl = [t.of('container')[2].proxy, t.of('container')[3].proxy];
    expect(tweens.filter((c) => c.yoyo && dl.includes(c.targets))).toHaveLength(0);
  });

  it('sem blitz os DL continuam tremendo no bloqueio', () => {
    const { tweens } = playSteps(t, [block(false)]);
    const dl = t.of('container')[2].proxy; // DL1 (QB, RB, DL1, S1)
    expect(tweens.some((c) => c.yoyo && c.targets === dl)).toBe(true);
  });

  it('sem blitz ninguém avança', () => {
    const { tweens } = playSteps(t, [block(false)]);
    expect(tweens.filter((c) => c.y === 14)).toHaveLength(0);
  });
});

describe('FieldScene: efeitos dos momentos raros', () => {
  const banner = (moment?: string) => ({ kind: 'BANNER', text: 'TOUCHDOWN!', tone: 'good', moment, at: 0, duration: 800 });
  const tackle = { kind: 'TACKLE', by: 95, carrier: 25, at: 0, duration: 300 };
  afterEach(() => vi.useRealTimers());

  it('TD: confete na textura fx-spark, zoom e pan na bola', () => {
    const { camera } = playSteps(t, [banner('TD')]);
    const burst = t.of('particles')[0];
    expect(burst.args[2]).toBe('fx-spark');
    expect(burst.calls).toContainEqual({ method: 'explode', args: [24] });
    expect(camera.zoomTo).toHaveBeenCalledWith(1.12, 300, 'Sine.easeOut', true);
    expect(camera.pan).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), 300, 'Sine.easeOut', true);
  });

  it('em toque o confete cai para 12 partículas', () => {
    playSteps(t, [banner('TD')], { coarse: true });
    expect(t.of('particles')[0].calls).toContainEqual({ method: 'explode', args: [12] });
  });

  it('jogadas comuns não geram partículas nem zoom', () => {
    const { camera } = playSteps(t, [runStep('RUN_INSIDE'), throwStep('DEEP_PASS'), banner(undefined)]);
    expect(t.of('particles')).toHaveLength(0);
    expect(camera.zoomTo).not.toHaveBeenCalled();
  });

  it('reduced motion: sem partículas, zoom nem hit-stop', () => {
    vi.useFakeTimers();
    const { camera } = playSteps(t, [banner('TD'), clash({ mult: 4 })], { reduced: true });
    expect(t.of('particles')).toHaveLength(0);
    expect(camera.zoomTo).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(t.scene.tweens.timeScale).toBe(1);
  });

  it('CLASH ×4 solta estilhaços e SACK solta poeira', () => {
    playSteps(t, [clash({ mult: 4 }), { kind: 'SACK', qb: 63, by: 95, yards: 7, at: 0, duration: 650 }]);
    expect(t.of('particles').map((p) => p.calls.find((c) => c.method === 'explode')!.args[0])).toEqual([16, 12]);
  });

  it('TACKLE inclina o corpo do portador e volta', () => {
    const { tweens } = playSteps(t, [tackle]);
    const body = t.of('image').find((c) => c.args[2] === 'back-25')!;
    expect(tweens.some((c) => c.targets === body.proxy && c.angle === 12 && c.yoyo)).toBe(true);
  });

  it('o layout() reseta a câmera', () => {
    const { camera } = playSteps(t, []);
    expect(camera.resetFX).toHaveBeenCalled();
    expect(camera.setZoom).toHaveBeenCalledWith(1);
    expect(camera.centerOn).toHaveBeenCalledWith(FIELD_WIDTH / 2, FIELD_HEIGHT / 2);
  });
});

describe('FieldScene: hit-stop', () => {
  afterEach(() => vi.useRealTimers());

  it('CLASH congela os relógios do Phaser e os devolve após 70 ms', () => {
    vi.useFakeTimers();
    playSteps(t, [clash({ mult: 1 })]);
    expect(t.scene.tweens.timeScale).toBe(0);
    expect(t.scene.time.timeScale).toBe(0);
    vi.advanceTimersByTime(70);
    expect(t.scene.tweens.timeScale).toBe(1);
    expect(t.scene.time.timeScale).toBe(1);
  });

  it('um layout() no meio do hit-stop devolve os relógios na hora', () => {
    vi.useFakeTimers();
    playSteps(t, [clash({ mult: 1 })]);
    expect(t.scene.tweens.timeScale).toBe(0);
    t.scene.sync(stage({ turnId: 2 }), null);
    expect(t.scene.tweens.timeScale).toBe(1);
    expect(t.scene.time.timeScale).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('dois CLASH seguidos não vazam o temporizador do primeiro', () => {
    vi.useFakeTimers();
    playSteps(t, [clash({ mult: 1 }), clash({ mult: 1 })]);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(70);
    expect(t.scene.tweens.timeScale).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['shutdown', 'destroy'] as const)('%s durante o hit-stop limpa o temporizador e não grava timeScale após encerrar', (event) => {
    vi.useFakeTimers();
    playSteps(t, [clash({ mult: 1 })]);
    expect(vi.getTimerCount()).toBe(1);
    t.scene.events.emit(event);
    expect(vi.getTimerCount()).toBe(0);
    t.scene.tweens = undefined;
    t.scene.time = undefined;
    expect(() => vi.advanceTimersByTime(100)).not.toThrow();
  });
});

describe('FieldScene: agendamento de partículas em KICK e SACK', () => {
  function runWithQueue(steps: any[]) {
    const queue: { ms: number; cb: () => void }[] = [];
    t.scene.create();
    t.scene.reduced = false;
    t.scene.coarse = false;
    t.scene.tweens = { killAll: () => {}, add: () => {}, addCounter: () => {} };
    t.scene.cameras = { main: fakeCamera() };
    t.scene.time = {
      removeAllEvents: () => {
        queue.length = 0;
      },
      delayedCall: (ms: number, cb: () => void) => {
        queue.push({ ms, cb });
      },
    };
    const s = stage();
    t.scene.sync(s, { seq: 1, stage: s, steps });
    return queue;
  }

  it('KICK bom agenda faíscas para a chegada da bola (d = 800 ms) e não estoura em t = 0', () => {
    const queue = runWithQueue([{ kind: 'KICK', distance: 35, good: true, at: 0, duration: 800 }]);
    // dispara o passo agendado em at = 0
    queue.shift()!.cb();
    expect(t.of('particles')).toHaveLength(0);
    expect(queue).toHaveLength(1);
    expect(queue[0].ms).toBe(800);
    queue.shift()!.cb();
    expect(t.of('particles')).toHaveLength(1);
    expect(t.of('particles')[0].calls).toContainEqual({ method: 'explode', args: [10] });
  });

  it('SACK agenda poeira para a chegada do recuo (d = 650 ms) e cancela se layout() rodar antes', () => {
    const queue = runWithQueue([{ kind: 'SACK', qb: 63, by: 95, yards: 7, at: 0, duration: 650 }]);
    queue.shift()!.cb();
    expect(t.of('particles')).toHaveLength(0);
    const fxTimer = queue[0];
    expect(fxTimer.ms).toBe(650);
    // nova jogada/layout() interrompe antes da chegada
    t.scene.sync(stage({ turnId: 2 }), null);
    // mesmo que um callback residual rodasse, generation impede o burst
    fxTimer.cb();
    expect(t.of('particles')).toHaveLength(0);
  });
});

describe('FieldScene: zona e ritmo', () => {
  const withAura = (over: Partial<Stage> = {}): Stage => stage({ auras: [{ team: 'A', side: 'offense', id: 63 }], ...over });
  const auraImages = () => t.of('image').filter((c) => String(c.args[2]).startsWith('zone-aura'));
  const banner = () => t.created.find((c) => c.kind === 'text' && c.args[2] === '')!;
  const bannerTexts = () => banner().calls.filter((c) => c.method === 'setText').map((c) => c.args[0]);

  it('liga o loop de 2 quadros da aura (360 ms) quando há movimento e limpa em shutdown/destroy', () => {
    t.scene.create();
    t.scene.sync(withAura(), null);
    expect(t.loops.some((l) => l.delay === 360)).toBe(true);
    t.scene.events.emit('shutdown');
    expect(t.loops.every((l) => l.removed)).toBe(true);
  });

  it('cria a aura só no capitão indicado, atrás do sprite', () => {
    t.scene.create();
    t.scene.sync(withAura(), null);
    expect(auraImages()).toHaveLength(1);
    const container = t.of('container')[0];
    expect(container.calls.some((c) => c.method === 'addAt')).toBe(true);
  });

  it('a mesma espécie do time que não está naquele lado não ganha aura', () => {
    t.scene.create();
    t.scene.sync(withAura({ offenseTeam: 'B' }), null);
    expect(auraImages()).toHaveLength(0);
  });

  it('sem auras no estágio, nenhuma imagem de aura', () => {
    t.scene.create();
    t.scene.sync(stage(), null);
    expect(auraImages()).toHaveLength(0);
  });

  it('os passos ZONE, ZONE_CLASH e PULSE mostram a faixa com o texto certo', () => {
    t.scene.create();
    const steps = [
      { kind: 'ZONE', team: 'A', side: 'offense', species: 63, xFactor: 'TELEPATHIC_POCKET', enter: true, at: 0, duration: 600 },
      { kind: 'ZONE_CLASH', offense: 63, defense: 95, at: 600, duration: 600 },
      { kind: 'PULSE', dominant: 'A', tier: 2, at: 1200, duration: 500 },
    ] as AnimStep[];
    t.scene.sync(withAura(), { seq: 1, stage: stage(), steps });
    for (const d of t.delayed.splice(0)) d.fn();
    expect(bannerTexts()).toEqual(['NA ZONA: ABRA', 'CHOQUE DE CAPITÃES', 'CALDEIRÃO HOSTIL']);
    const bannerSub = t.created.filter((c) => c.kind === 'text' && c.args[2] === '')[1]!;
    expect(bannerSub.calls.filter((c) => c.method === 'setText').map((c) => c.args[0])).toEqual(['Telepathic Pocket']);
    // a entrada na zona acende a aura do capitão que ainda não tinha
    expect(auraImages()).toHaveLength(1);
  });

  it('o passo ZONE de saída apaga a aura', () => {
    t.scene.create();
    const steps = [{ kind: 'ZONE', team: 'A', side: 'offense', species: 63, xFactor: null, enter: false, at: 0, duration: 200 }] as AnimStep[];
    t.scene.sync(withAura(), { seq: 1, stage: withAura(), steps });
    const aura = auraImages()[0];
    for (const d of t.delayed.splice(0)) d.fn();
    expect(aura.calls.map((c) => c.method)).toContain('destroy');
  });
});
