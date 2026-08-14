import { describe, expect, it } from 'vitest';

import {
    DEFAULT_SETTINGS,
    getValidCount,
    parseUrlState,
    resolveSeed,
    sanitizeSeed,
    serializeUrlState,
} from '../src/state';

describe('URL stav hry', () => {
    it('použije predvolené nastavenia pri čistej URL', () => {
        const state = parseUrlState(new URL('https://example.test/math/'));

        expect(state).toEqual({
            settings: DEFAULT_SETTINGS,
            seedInput: '',
            shouldAutoStart: false,
        });
    });

    it('načíta úplný platný URL kontrakt', () => {
        const state = parseUrlState(new URL(
            'https://example.test/?seed=abc_123-XYZ&count=1000&digits=mix&op=add&negative=1&pwd=42',
        ));

        expect(state).toEqual({
            settings: {
                count: 1000,
                allowNegative: true,
                digitsPref: 'mix',
                opPref: 'add',
            },
            seedInput: 'abc_123-XYZ',
            shouldAutoStart: true,
        });
    });

    it('sanitizuje seed a neplatné hodnoty nahradí defaultmi', () => {
        const state = parseUrlState(new URL(
            'https://example.test/?seed=%20a%21b-%C4%8D_c%20&count=1001&digits=5&op=divide&negative=yes',
        ));

        expect(state.settings).toEqual(DEFAULT_SETTINGS);
        expect(state.seedInput).toBe('ab-_c');
        expect(state.shouldAutoStart).toBe(true);
    });

    it.each([
        ['1', 1],
        ['1000', 1000],
        ['0', 10],
        ['1001', 10],
        ['10.5', 10],
        ['1e2', 10],
        ['', 10],
        [null, 10],
    ])('normalizuje počet %s na %i', (input, expected) => {
        expect(getValidCount(input)).toBe(expected);
    });

    it('zapíše kanonickú URL bez zmeny pôvodnej URL', () => {
        const original = new URL('https://example.test/math/?unrelated=keep&pwd=old');
        const serialized = serializeUrlState(original, {
            settings: {
                count: 25,
                allowNegative: true,
                digitsPref: '4',
                opPref: 'mix',
            },
            seedInput: ' a!bc-123 ',
        });

        expect(original.searchParams.get('count')).toBeNull();
        expect(serialized.searchParams.get('unrelated')).toBe('keep');
        expect(serialized.searchParams.get('seed')).toBe('abc-123');
        expect(serialized.searchParams.get('count')).toBe('25');
        expect(serialized.searchParams.get('digits')).toBe('4');
        expect(serialized.searchParams.get('op')).toBe('mix');
        expect(serialized.searchParams.get('negative')).toBe('1');
        expect(serialized.searchParams.has('pwd')).toBe(false);
        expect(serialized.search).toBe(
            '?unrelated=keep&seed=abc-123&count=25&digits=4&op=mix&negative=1',
        );
    });
});

describe('seed stav', () => {
    it('povoľuje iba pôvodnú ASCII množinu znakov', () => {
        expect(sanitizeSeed('  Abc-123_def! ž  ')).toBe('Abc-123_def');
    });

    it('zachová neprázdny seed, ak sa nevynucuje nový', () => {
        expect(resolveSeed(' a!bc ', false, () => 'novy')).toBe('abc');
    });

    it('vytvorí seed pri prázdnom vstupe a pri vynútenej zmene', () => {
        expect(resolveSeed('', false, () => '0'.repeat(32))).toBe('0'.repeat(32));

        const generated = ['rovnaky', '1'.repeat(32)];
        expect(resolveSeed('rovnaky', true, () => generated.shift() ?? '')).toBe('1'.repeat(32));
    });
});
