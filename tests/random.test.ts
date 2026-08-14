import { describe, expect, it } from 'vitest';

import {
    createRandomSeed,
    createSeededRandom,
    generateProblemsFromSeed,
    mulberry32,
    xmur3,
} from '../src/random';
import { DEFAULT_SETTINGS } from '../src/state';

describe('deterministické generátory', () => {
    it('vracajú rovnakú sekvenciu pre rovnaký vstup', () => {
        const firstHash = xmur3('rovnaky-seed');
        const secondHash = xmur3('rovnaky-seed');

        expect([firstHash(), firstHash(), firstHash()]).toEqual([
            secondHash(),
            secondHash(),
            secondHash(),
        ]);

        const firstRandom = mulberry32(123456);
        const secondRandom = mulberry32(123456);
        expect([firstRandom(), firstRandom(), firstRandom()]).toEqual([
            secondRandom(),
            secondRandom(),
            secondRandom(),
        ]);
    });

    it('zachováva regresnú sadu verzie 1.3.0 pre seed abc', () => {
        const problems = generateProblemsFromSeed(
            { ...DEFAULT_SETTINGS, count: 5 },
            'abc',
        );

        expect(problems.map(({ left, operator, right, result }) => (
            `${left}${operator}${right}=${result}`
        ))).toEqual([
            '221+514=735',
            '5280-205=5075',
            '748-682=66',
            '758-359=399',
            '6162-908=5254',
        ]);
    });

    it('pri vypnutých záporných výsledkoch prehodí iba odčítance', () => {
        const problems = generateProblemsFromSeed(
            {
                count: 100,
                allowNegative: false,
                digitsPref: 'mix',
                opPref: 'sub',
            },
            'bez-zapornych',
        );

        for (const problem of problems) {
            if (problem.operator === '-') {
                expect(problem.left).toBeGreaterThanOrEqual(problem.right);
                expect(problem.result).toBe(problem.left - problem.right);
            } else {
                expect(problem.result).toBe(problem.left + problem.right);
            }
        }
    });

    it('vytvorí presne 32-znakový malý hex seed zo 16 bajtov', () => {
        const seed = createRandomSeed(bytes => {
            for (let index = 0; index < bytes.length; index += 1) {
                bytes[index] = index;
            }
        });

        expect(seed).toBe('000102030405060708090a0b0c0d0e0f');
        expect(seed).toMatch(/^[0-9a-f]{32}$/);
    });

    it('createSeededRandom skladá xmur3 a mulberry32', () => {
        const composed = createSeededRandom('abc');
        const manual = mulberry32(xmur3('abc')());

        expect([composed(), composed(), composed()]).toEqual([
            manual(),
            manual(),
            manual(),
        ]);
    });
});
