import { createRandomSeed } from './random';
import type {
    DigitsPreference,
    GameSettings,
    OperationPreference,
    SerializableGameState,
    UrlGameState,
} from './types';

export const MAX_PROBLEM_COUNT = 1000;

export const DEFAULT_SETTINGS: Readonly<GameSettings> = Object.freeze({
    count: 10,
    allowNegative: false,
    digitsPref: '3',
    opPref: 'sub',
});

export const ALLOWED_DIGITS: readonly DigitsPreference[] = ['3', '4', 'mix'];
export const ALLOWED_OPERATIONS: readonly OperationPreference[] = ['sub', 'add', 'mix'];

export function sanitizeSeed(value: unknown): string {
    return String(value ?? '').replace(/[^a-zA-Z0-9_-]/g, '').trim();
}

export function getValidCount(
    value: unknown,
    fallback: number = DEFAULT_SETTINGS.count,
): number {
    if (value === null || !/^\d+$/.test(String(value))) return fallback;

    const count = Number(value);
    return Number.isInteger(count) && count >= 1 && count <= MAX_PROBLEM_COUNT
        ? count
        : fallback;
}

function isDigitsPreference(value: string | null): value is DigitsPreference {
    return ALLOWED_DIGITS.some(candidate => candidate === value);
}

function isOperationPreference(value: string | null): value is OperationPreference {
    return ALLOWED_OPERATIONS.some(candidate => candidate === value);
}

/** Načíta a normalizuje aktuálny verejný URL kontrakt bez práce s DOM. */
export function parseUrlState(url: URL): UrlGameState {
    const rawDigits = url.searchParams.get('digits');
    const rawOperation = url.searchParams.get('op');
    const rawNegative = url.searchParams.get('negative');
    const seedInput = sanitizeSeed(url.searchParams.get('seed'));

    const settings: GameSettings = {
        count: getValidCount(url.searchParams.get('count')),
        digitsPref: isDigitsPreference(rawDigits)
            ? rawDigits
            : DEFAULT_SETTINGS.digitsPref,
        opPref: isOperationPreference(rawOperation)
            ? rawOperation
            : DEFAULT_SETTINGS.opPref,
        allowNegative: rawNegative === '1'
            ? true
            : rawNegative === '0'
                ? false
                : DEFAULT_SETTINGS.allowNegative,
    };

    return {
        settings,
        seedInput,
        shouldAutoStart: seedInput !== '',
    };
}

/**
 * Vytvorí novú URL a nemení odovzdaný objekt. Všetky nastavenia zapisuje
 * kanonicky, aby bol odkaz úplný a reprodukovateľný.
 */
export function serializeUrlState(
    baseUrl: URL,
    state: SerializableGameState,
): URL {
    const url = new URL(baseUrl.toString());
    const seedInput = sanitizeSeed(state.seedInput);

    if (seedInput === '') {
        url.searchParams.delete('seed');
    } else {
        url.searchParams.set('seed', seedInput);
    }

    url.searchParams.set('count', String(state.settings.count));
    url.searchParams.set('digits', state.settings.digitsPref);
    url.searchParams.set('op', state.settings.opPref);
    url.searchParams.set('negative', state.settings.allowNegative ? '1' : '0');

    // Heslo ani jeho hash nie sú súčasťou zdieľateľného stavu hry.
    url.searchParams.delete('pwd');

    return url;
}

/**
 * Vráti existujúci sanitizovaný seed alebo vytvorí nový. Voliteľná factory
 * udržiava funkciu deterministicky testovateľnú bez globálnych mockov.
 */
export function resolveSeed(
    seedInput: unknown,
    forceNewSeed = false,
    seedFactory: () => string = createRandomSeed,
): string {
    const currentSeed = sanitizeSeed(seedInput);
    if (!forceNewSeed && currentSeed !== '') return currentSeed;

    let nextSeed: string;
    do {
        nextSeed = sanitizeSeed(seedFactory());
    } while (nextSeed === '' || nextSeed === currentSeed);

    return nextSeed;
}
