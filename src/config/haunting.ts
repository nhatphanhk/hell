import type { LayerId, StopId } from './schema.ts';

/** Browser tab titles that silently shift when the visitor lingers in the dark. */
export const TAB_OMENS: Record<StopId, readonly string[]> = {
  surface: ['Inferno: Something waits below', 'Do not knock twice'],
  pride: ['Inferno: Something is behind the mirror', 'Look closer at the glass'],
  greed: ['Inferno: Take just one more', 'The vault is counting your fingers'],
  lust: ['Inferno: Someone is behind the pane', 'Do not press your hand to the glass'],
  envy: ['Inferno: Five eyes are counting you', 'It stands just behind your cursor'],
  gluttony: ['Inferno: Still hungry?', 'Listen to the marrow crack'],
  wrath: ['Inferno: Something is under the floor', 'Keep striking. It wakes.'],
  sloth: ['4,662 m · Do not fall asleep', 'Too cold to climb back'],
};

/** Short, ominous status lines shown in the decorative HUD whisper slot. */
export const HUD_WHISPERS: Record<StopId, readonly string[]> = {
  surface: ['Threshold unsealed', 'Ash still warm'],
  pride: ['Glass temperature dropping', 'Reflection out of sync'],
  greed: ['Pulse: 108 bpm', 'Something beneath the coin'],
  lust: ['Pulse: 124 bpm', 'Breathing behind the frost'],
  envy: ['5 watchers · 1 mimic', 'Something mirrors you'],
  gluttony: ['Jaws parting', 'Teeth beneath the linen'],
  wrath: ['616 °C · Crust fracturing', 'Something stares from below'],
  sloth: ['666 °C · Blood freezing', 'Something stirs in the ice'],
};

/** Peripheral whispers materialized in the dark corners when idle. */
export const IDLE_TAUNTS: Record<StopId, readonly string[]> = {
  surface: ['It opens from the inside.', 'Why did you stop at the gate?'],
  pride: ['Stare long enough and it blinks first.', 'That face in the glass is not yours.'],
  greed: ['One more coin will spring the lock.', 'Feel the cold fingers under the gold?'],
  lust: ['The glass is warm where its palm rests.', 'Stop moving and listen to it breathe.'],
  envy: ['They are not watching the cards.', 'Your shadow moved a fraction late.'],
  gluttony: ['Do not leave your cursor resting on the plate.', 'Even ash remembers the taste of bone.'],
  wrath: ['Every crack lets a pair of eyes see out.', 'The floor is thinner than you think.'],
  sloth: ['Stay still. Let the frost take your ankles.', 'If you ascend, do not look behind you.'],
};

/** Layer-specific hidden horror whispers (rendered aria-hidden inside each layer). */
export const LAYER_OMENS: Record<LayerId, readonly string[]> = {
  pride: ['IT WAS NEVER YOUR REFLECTION', 'LOOK BEHIND THE GOLD'],
  greed: ['JUST ONE MORE', 'THE VAULT TAKES ITS DUE'],
  lust: ['COME CLOSER', 'IT BREATHES AGAINST THE GLASS'],
  envy: ['WE SAW WHAT YOU TOUCHED', 'DO NOT TURN AROUND'],
  gluttony: ['STILL WARM INSIDE', 'IT KNOWS YOUR FINGERS'],
  wrath: ['IT SEES THROUGH THE CRACK', 'HIT IT AGAIN'],
  sloth: ['SLEEP UNDER THE ICE', 'DO NOT WAKE IT'],
};

export const GATE_COPY = {
  ctaWhisper: 'It opens from the inside...',
  returnTwist: 'Something climbed out behind you.',
} as const;
