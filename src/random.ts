import type {
    ArithmeticProblem,
    DigitsPreference,
    GameSettings,
    OperationPreference,
} from './types';

export type RandomSource = () => number;
export type RandomValuesProvider = (bytes: Uint8Array<ArrayBuffer>) => void;

/**
 * Reťazcový hash používaný v pôvodnej verzii aplikácie.
 * Implementácia sa nesmie meniť bez verziovania generátora.
 */
export function xmur3(value: string): RandomSource {
    let hash = 1779033703 ^ value.length;

    for (let index = 0; index < value.length; index += 1) {
        hash = Math.imul(hash ^ value.codePointAt(index)!, 3432918353);
        hash = (hash << 13) | (hash >>> 19);
    }

    return () => {
        hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
        hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
        hash ^= hash >>> 16;
        return hash >>> 0;
    };
}

/** Deterministický PRNG používaný v pôvodnej verzii aplikácie. */
export function mulberry32(initialSeed: number): RandomSource {
    let seed = initialSeed;

    return () => {
        seed += 0x6D2B79F5;
        let value = seed;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        value ^= value >>> 14;
        return (value >>> 0) / 4294967296;
    };
}

export function createSeededRandom(seed: string): RandomSource {
    return mulberry32(xmur3(seed)());
}

/** Vráti rovnomerne rozdelené celé číslo v uzavretom intervale. */
export function getRandomInt(rng: RandomSource, min: number, max: number): number {
    return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Zachováva pôvodné pravdepodobnosti aj dve RNG volania na jedno číslo:
 * najprv voľba počtu cifier, potom samotná hodnota.
 */
export function generateNumber(rng: RandomSource, digitsPref: DigitsPreference): number {
    let isThreeDigits: boolean;

    if (digitsPref === '3') {
        isThreeDigits = rng() < 0.8;
    } else if (digitsPref === '4') {
        isThreeDigits = rng() > 0.8;
    } else {
        isThreeDigits = rng() < 0.5;
    }

    return isThreeDigits
        ? getRandomInt(rng, 100, 999)
        : getRandomInt(rng, 1000, 9999);
}

/** Zachováva pôvodné prvé RNG volanie každého príkladu. */
export function isSubtraction(rng: RandomSource, opPref: OperationPreference): boolean {
    if (opPref === 'sub') return rng() < 0.8;
    if (opPref === 'add') return rng() > 0.8;
    return rng() < 0.5;
}

/**
 * Vygeneruje doménové dáta bez práce s DOM. Poradie RNG volaní je kompatibilné
 * s verziou 1.3.0: operácia, cifry prvého čísla, prvé číslo, cifry druhého
 * čísla, druhé číslo.
 */
export function generateProblems(
    settings: GameSettings,
    rng: RandomSource,
): ArithmeticProblem[] {
    const problems: ArithmeticProblem[] = [];

    for (let index = 0; index < settings.count; index += 1) {
        const subtract = isSubtraction(rng, settings.opPref);
        let left = generateNumber(rng, settings.digitsPref);
        let right = generateNumber(rng, settings.digitsPref);

        if (subtract && !settings.allowNegative && left < right) {
            [left, right] = [right, left];
        }

        problems.push({
            id: index + 1,
            left,
            right,
            operator: subtract ? '-' : '+',
            result: subtract ? left - right : left + right,
        });
    }

    return problems;
}

export function generateProblemsFromSeed(
    settings: GameSettings,
    seed: string,
): ArithmeticProblem[] {
    return generateProblems(settings, createSeededRandom(seed));
}

function fillRandomBytes(bytes: Uint8Array<ArrayBuffer>): void {
    if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
        globalThis.crypto.getRandomValues(bytes);
        return;
    }

    // Kompatibilný fallback pre staršie prehliadače bez Web Crypto.
    const now = typeof performance === 'undefined' ? 0 : performance.now();
    const fallback = xmur3(`${Date.now()}-${now}-${Math.random()}`);

    for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = fallback() & 0xff;
    }
}

/** Vytvorí 128-bitový seed v kanonickom tvare 32 malých hex znakov. */
export function createRandomSeed(
    randomValuesProvider: RandomValuesProvider = fillRandomBytes,
): string {
    const bytes = new Uint8Array(new ArrayBuffer(16));
    randomValuesProvider(bytes);

    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
