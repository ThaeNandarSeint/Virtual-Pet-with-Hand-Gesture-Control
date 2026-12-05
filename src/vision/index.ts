import { HandTracker } from './handTracker';

/** App-wide tracker instance (one webcam, one model). */
export const tracker = new HandTracker({ maxDetectionsPerSecond: 30, numHands: 2 });

export * from './types';
export { TrackerError } from './handTracker';
export { HAND_CONNECTIONS } from './landmarks';
