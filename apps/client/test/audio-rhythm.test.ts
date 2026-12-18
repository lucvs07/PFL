import { describe, expect, it } from 'vitest';
import { CUES, cuesFor } from '../src/audio/cues';
import { RECIPES } from '../src/audio/recipes';
import { recipeDuration } from '../src/audio/synth';
import { DUCK_PRESSED_TIER_2, duckFor, heartbeatActive, timeoutCalled } from '../src/audio/gameAudio';
import { createAudio } from '../src/audio/engine';
import { DEFAULT_SETTINGS, MUSIC_BASE, SFX_BASE } from '../src/audio/mixer';
import { memoryStorage } from '../src/lib/storage';
import { parseScore } from '../src/audio/score';
import type { AnimStep } from '../src/match/timeline';
import { FakeBackend } from './audio-fakes';
import { makeRhythm, makeView } from './fixtures';

const step = (s: Record<string, unknown>): AnimStep => ({ ...s, at: 0, duration: 100 }) as unknown as AnimStep;

describe('cues do ritmo', () => {
  it('existem e têm receita dentro dos limites', () => {
    for (const cue of ['zone-enter', 'zone-exit', 'zone-clash', 'pulse-1', 'pulse-2', 'timeout', 'heartbeat'] as const) {
      expect(CUES).toContain(cue);
      expect(RECIPES[cue].length).toBeGreaterThan(0);
      expect(recipeDuration(RECIPES[cue])).toBeLessThanOrEqual(1.5);
    }
    expect(recipeDuration(RECIPES['zone-enter'])).toBeGreaterThan(1);
  });

  it('os passos novos escolhem o cue certo', () => {
    const cues = cuesFor([
      step({ kind: 'ZONE', team: 'A', side: 'offense', species: 63, xFactor: 'TELEPATHIC_POCKET', enter: true }),
      step({ kind: 'ZONE', team: 'A', side: 'offense', species: 63, xFactor: null, enter: false }),
      step({ kind: 'ZONE_CLASH', offense: 63, defense: 66 }),
      step({ kind: 'PULSE', dominant: 'A', tier: 1 }),
      step({ kind: 'PULSE', dominant: 'A', tier: 2 }),
    ]);
    expect(cues.map((c) => c.cue)).toEqual(['zone-enter', 'zone-exit', 'zone-clash', 'pulse-1', 'pulse-2']);
  });
});

describe('decisões de áudio do ritmo', () => {
  const pressed = (over = {}) => makeView({ you: 'A', rhythm: makeRhythm({ momentum: -90, dominant: 'B', tier: 2 }), ...over });

  it('o batimento só toca pressionado no nível 2 enquanto o jogador escolhe', () => {
    expect(heartbeatActive(pressed(), 'PICK_CARD')).toBe(true);
    expect(heartbeatActive(pressed(), 'PICK_FORMATION')).toBe(true);
    expect(heartbeatActive(pressed(), 'ANIMATING')).toBe(false);
    expect(heartbeatActive(pressed(), 'WAIT_OPPONENT')).toBe(false);
    expect(heartbeatActive(pressed({ you: 'B' }), 'PICK_CARD')).toBe(false);
    expect(heartbeatActive(makeView(), 'PICK_CARD')).toBe(false);
    expect(heartbeatActive(null, 'PICK_CARD')).toBe(false);
  });

  it('a música abafa só no nível 2, pressionado', () => {
    expect(duckFor(pressed())).toBe(DUCK_PRESSED_TIER_2);
    expect(duckFor(pressed({ you: 'B' }))).toBe(1);
    expect(duckFor(makeView())).toBe(1);
    expect(duckFor(null)).toBe(1);
  });

  it('timeout chamado = a soma dos timeouts diminuiu', () => {
    expect(timeoutCalled(4, 3)).toBe(true);
    expect(timeoutCalled(4, 4)).toBe(false);
    expect(timeoutCalled(null, 3)).toBe(false);
  });
});

describe('Audio.setDuck', () => {
  const tiny = parseScore({ bpm: 120, channels: [{ voice: 'pulse1', bars: ['C4 - - - . . . . . . . . . . . .'] }] });
  const scores = { menu: tiny, match: tiny, win: tiny, lose: tiny };

  it('abaixa só a música e volta ao normal', () => {
    const backend = new FakeBackend();
    const audio = createAudio({ backend, storage: memoryStorage(), scores });
    audio.unlock();
    const last = (node: 'music' | 'sfx') => backend.gains.filter((g) => g.node === node).at(-1)!.value;
    audio.setDuck(0.5);
    expect(last('music')).toBeCloseTo(DEFAULT_SETTINGS.music * MUSIC_BASE * 0.5, 9);
    expect(last('sfx')).toBeCloseTo(DEFAULT_SETTINGS.sfx * SFX_BASE, 9);
    audio.setDuck(1);
    expect(last('music')).toBeCloseTo(DEFAULT_SETTINGS.music * MUSIC_BASE, 9);
    audio.setDuck(5);
    expect(last('music')).toBeCloseTo(DEFAULT_SETTINGS.music * MUSIC_BASE, 9);
  });

  it('o ganho continua valendo quando o volume muda com a música abafada', () => {
    const backend = new FakeBackend();
    const audio = createAudio({ backend, storage: memoryStorage(), scores });
    audio.unlock();
    audio.setDuck(0.5);
    audio.setVolume('music', 1);
    expect(backend.gains.filter((g) => g.node === 'music').at(-1)!.value).toBeCloseTo(1 * MUSIC_BASE * 0.5, 9);
  });
});
