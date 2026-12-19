// Values you may want to change. Every other file reads them from here.

export const APP_NAME = 'ARB Quiz App';

export const DEFAULT_SECONDS_PER_QUESTION = 45;
export const DEFAULT_PENALTY = 0.25;            // marks taken off per wrong answer
export const LAST_SECONDS = 10;                 // the timer turns red for this many seconds

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

// Quiz codes leave out I, O, 0 and 1 because they are easy to misread on a projector.
export const CODE_LENGTH = 6;
export const CODE_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Spelled out in filled-in bubbles on the login page. Letters only, one word per line.
export const SHEET_WORDS = ['ARB', 'QUIZ'];
