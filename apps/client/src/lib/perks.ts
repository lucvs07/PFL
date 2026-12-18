import { PERKS, type Position, type XFactorId, type ZoneSide } from '@pfl/engine';

export interface PerkInfo {
  name: string;
  position: Position;
  side: ZoneSide;
  trigger: string;
  effect: string;
}

const TEXT: Record<XFactorId, { name: string; trigger: string; effect: string }> = {
  TELEPATHIC_POCKET: {
    name: 'Telepathic Pocket',
    trigger: '2 passes completos seguidos com a defesa errando a leitura',
    effect: 'A leitura certa da defesa vale como neutra.',
  },
  OVERDRIVE_BREAKTHROUGH: {
    name: 'Overdrive Breakthrough',
    trigger: '2 corridas seguidas de 10 jardas ou mais',
    effect: 'A corrida avança pelo menos 3 jardas e escapa da contenção.',
  },
  SLIPSTREAM_SEPARATION: {
    name: 'Slipstream Separation',
    trigger: '2 recepções seguidas que fazem 1st down',
    effect: 'Contra homem a homem, mais jardas e menos passes incompletos.',
  },
  IMMOVABLE_WALL: {
    name: 'Immovable Wall',
    trigger: '2 jogadas seguidas sem sack e sem perda de jardas',
    effect: 'Contra Blitz, o ataque não sofre sack.',
  },
  INTIMIDATE_RUSH: {
    name: 'Intimidate Rush',
    trigger: '1 sack, ou 2 corridas contidas em até 2 jardas',
    effect: 'A pressão da linha aumenta: mais sacks.',
  },
  ENFORCER_STOMP: {
    name: 'Enforcer Stomp',
    trigger: '2 corridas por dentro contidas em até 3 jardas',
    effect: 'Mais fumbles, e o portador da bola cansa em dobro.',
  },
  ISLAND_LOCKDOWN: {
    name: 'Island Lockdown',
    trigger: '2 passes incompletos forçados',
    effect: 'O passe sob a marcação dele arrisca incompletar ou ser interceptado.',
  },
  PREDATOR_HAWK: {
    name: 'Predator Hawk',
    trigger: '2 jogadas seguidas sem ceder passe profundo completo',
    effect: 'O ataque rende menos em passes profundos e em play-action.',
  },
};

export function perkInfo(id: XFactorId): PerkInfo {
  return { ...TEXT[id], position: PERKS[id].position, side: PERKS[id].side };
}
