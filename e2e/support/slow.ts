/**
 * E2E_SLOW=1 runs the suite at a pace a person can follow in the videos — for recording a demo, or for
 * evidence someone will watch on BFAST's Tests tab. Every browser action then waits SLOW_MO_MS and the
 * element it acts on is highlighted, and the last screen stays for HOLD_LAST_FRAME_MS.
 */
export const SLOW = /^(1|true|yes)$/i.test(process.env.E2E_SLOW ?? '')

export const SLOW_MO_MS = SLOW ? 700 : 0

/** How long the last screen stays in the video, so the result a test ends on can be read. */
export const HOLD_LAST_FRAME_MS = SLOW ? 2_000 : 0
