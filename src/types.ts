export type DigitsPreference = '3' | '4' | 'mix';

export type OperationPreference = 'sub' | 'add' | 'mix';

export type ArithmeticOperator = '+' | '-';

/** Nastavenia, ktoré určujú obsah deterministicky vygenerovanej sady. */
export interface GameSettings {
    readonly count: number;
    readonly allowNegative: boolean;
    readonly digitsPref: DigitsPreference;
    readonly opPref: OperationPreference;
}

/** Čistý doménový tvar jedného vygenerovaného príkladu. */
export interface ArithmeticProblem {
    readonly id: number;
    readonly left: number;
    readonly right: number;
    readonly operator: ArithmeticOperator;
    readonly result: number;
}

/** Stav načítaný z verejného URL kontraktu aplikácie. */
export interface UrlGameState {
    readonly settings: GameSettings;
    readonly seedInput: string;
    readonly shouldAutoStart: boolean;
}

/** Stav potrebný na vytvorenie kanonickej zdieľateľnej URL. */
export interface SerializableGameState {
    readonly settings: GameSettings;
    readonly seedInput: string;
}
