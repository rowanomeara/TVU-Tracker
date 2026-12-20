import type { Transition } from 'motion/react';

/** Sheets, the card-to-sheet morph and anything that carries drag momentum. */
export const SHEET_SPRING: Transition = { type: 'spring', stiffness: 380, damping: 30, mass: 0.8 };

/** Small state changes: press release, copy confirmation. */
export const MICRO_SPRING: Transition = { type: 'spring', stiffness: 500, damping: 25 };

/** Sliding selection pills. Near critical damping so the indicator lands without wobble. */
export const PILL_SPRING: Transition = { type: 'spring', stiffness: 520, damping: 40, mass: 0.9 };

export const TAP = { scale: 0.97 } as const;
export const TAP_SMALL = { scale: 0.92 } as const;

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
