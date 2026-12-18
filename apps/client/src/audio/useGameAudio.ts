import { useEffect, useRef } from 'react';
import type { RoomState } from '@pfl/protocol';
import type { Screen } from '../app/screen';
import { panelMode, type MatchClientState, type PanelMode } from '../match/matchState';
import { installBrowserHooks } from './browser';
import { HEARTBEAT_MS, duckFor, heartbeatActive, jingleFor, musicForScreen, planAnimationSound, timeoutCalled, turnStartCue } from './gameAudio';
import { audio } from './index';

interface Input {
  screen: Screen;
  match: MatchClientState;
  room: RoomState | null;
  notice: string | null;
  now: number;
}

/** Liga o estado do jogo ao áudio. Chamado uma vez, em App.tsx. */
export function useGameAudio({ screen, match, room, notice, now }: Input): void {
  useEffect(() => installBrowserHooks(audio), []);

  // Música pela tela.
  useEffect(() => {
    audio.setMusic(musicForScreen(screen));
  }, [screen]);

  // Jingle ao entrar na tela de fim.
  useEffect(() => {
    if (screen !== 'END' || !match.end) return;
    const jingle = jingleFor(match.end.score, room?.you ?? 'A');
    if (jingle) audio.playJingle(jingle);
  }, [screen, match.end, room?.you]);

  // Sons da jogada: uma vez por animação nova.
  const lastSeq = useRef(0);
  useEffect(() => {
    const plan = planAnimationSound(lastSeq.current, match.animation, room?.you ?? null, Date.now());
    lastSeq.current = plan.seq;
    if (plan.cues.length > 0) audio.playCues(plan.cues);
  }, [match.animation, room]);

  // Aviso de vez.
  const prevMode = useRef<PanelMode | null>(null);
  const mode = room ? panelMode(match, now) : null;
  useEffect(() => {
    if (mode === null) {
      prevMode.current = null;
      return;
    }
    const cue = turnStartCue(prevMode.current, mode);
    prevMode.current = mode;
    if (cue && screen === 'MATCH') audio.play(cue);
  }, [mode, screen]);

  // Ritmo: batimento e música abafada sob o nível 2 do pulse, e o apito do timeout.
  const beating = screen === 'MATCH' && heartbeatActive(match.view, mode);
  useEffect(() => {
    if (!beating) return;
    audio.play('heartbeat');
    const id = setInterval(() => audio.play('heartbeat'), HEARTBEAT_MS);
    return () => clearInterval(id);
  }, [beating]);

  const duck = screen === 'MATCH' ? duckFor(match.view) : 1;
  useEffect(() => {
    audio.setDuck(duck);
  }, [duck]);
  useEffect(() => () => audio.setDuck(1), []);

  const timeoutsLeft = match.view ? match.view.rhythm.timeouts.A + match.view.rhythm.timeouts.B : null;
  const lastTimeouts = useRef<number | null>(null);
  useEffect(() => {
    if (timeoutsLeft === null) {
      lastTimeouts.current = null;
      return;
    }
    if (timeoutCalled(lastTimeouts.current, timeoutsLeft)) audio.play('timeout');
    lastTimeouts.current = timeoutsLeft;
  }, [timeoutsLeft]);

  // Erros.
  useEffect(() => {
    if (match.lastError) audio.play('ui-error');
  }, [match.lastError]);
  useEffect(() => {
    if (notice) audio.play('ui-error');
  }, [notice]);
}
