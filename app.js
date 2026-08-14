/**
 * @fileoverview Logika hry, deterministické generovanie a zdieľanie stavu cez URL.
 * @version 1.3.0
 */

let currentProblems = [];
let currentResults = [];
let lastGeneratedUrl = null;

// Tu si kedykoľvek zmeň heslo. Žiaci ho v zdieľanom URL neuvidia.
const TEACHER_PASSWORD = 'ucitel';
let VALID_PWD_HASH;

const MAX_PROBLEM_COUNT = 1000;
const DEFAULT_SETTINGS = Object.freeze({
    count: 10,
    allowNegative: false,
    digitsPref: '3',
    opPref: 'sub'
});
const ALLOWED_DIGITS = ['3', '4', 'mix'];
const ALLOWED_OPERATIONS = ['sub', 'add', 'mix'];

// ============================================================================
// Generátory pseudo-náhodných čísel (PRNG) a HASH
// ============================================================================

function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
        h = Math.imul(h ^ str.codePointAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return function() {
        h = Math.imul(h ^ (h >>> 16), 2246822507);
        h = Math.imul(h ^ (h >>> 13), 3266489909);
        h ^= h >>> 16;
        return h >>> 0;
    };
}

VALID_PWD_HASH = xmur3(TEACHER_PASSWORD)();

function mulberry32(a) {
    return function() {
        a += 0x6D2B79F5;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        t ^= t >>> 14;
        return (t >>> 0) / 4294967296;
    };
}

function createRandomSeed() {
    const bytes = new Uint8Array(16);

    if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
        globalThis.crypto.getRandomValues(bytes);
    } else {
        // Staršie prehliadače: seed ostane reprodukovateľný po zapísaní do URL.
        const now = typeof performance === 'undefined' ? 0 : performance.now();
        const fallback = xmur3(`${Date.now()}-${now}-${Math.random()}`);
        for (let i = 0; i < bytes.length; i++) {
            bytes[i] = fallback() & 0xff;
        }
    }

    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

// ============================================================================
// Pomocné funkcie pre výpočty
// ============================================================================

function getRand(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
}

function generateNumber(rng, digitsPref) {
    let isThree = false;
    if (digitsPref === '3') {
        isThree = rng() < 0.8;
    } else if (digitsPref === '4') {
        isThree = rng() > 0.8;
    } else {
        isThree = rng() < 0.5;
    }
    return isThree ? getRand(rng, 100, 999) : getRand(rng, 1000, 9999);
}

function isSubtraction(rng, opPref) {
    if (opPref === 'sub') return rng() < 0.8;
    if (opPref === 'add') return rng() > 0.8;
    return rng() < 0.5;
}

// ============================================================================
// Stav formulára a URL
// ============================================================================

function sanitizeToken(value) {
    return String(value ?? '').replace(/[^a-zA-Z0-9_-]/g, '').trim();
}

function getValidCount(value, fallback = DEFAULT_SETTINGS.count) {
    if (value === null || !/^\d+$/.test(String(value))) return fallback;

    const count = Number(value);
    return Number.isInteger(count) && count >= 1 && count <= MAX_PROBLEM_COUNT
        ? count
        : fallback;
}

function getUrlInputs(url) {
    const count = getValidCount(url.searchParams.get('count'));
    const rawDigits = url.searchParams.get('digits');
    const rawOperation = url.searchParams.get('op');
    const rawNegative = url.searchParams.get('negative');
    const seedInput = sanitizeToken(url.searchParams.get('seed'));
    const hasTeacherAccess = url.searchParams.get('pwd') === String(VALID_PWD_HASH);

    const digitsPref = ALLOWED_DIGITS.includes(rawDigits)
        ? rawDigits
        : DEFAULT_SETTINGS.digitsPref;
    const opPref = ALLOWED_OPERATIONS.includes(rawOperation)
        ? rawOperation
        : DEFAULT_SETTINGS.opPref;
    const allowNegative = rawNegative === '1'
        ? true
        : rawNegative === '0'
            ? false
            : DEFAULT_SETTINGS.allowNegative;

    return {
        inputs: {
            count,
            allowNegative,
            digitsPref,
            opPref,
            seedInput,
            pwdInput: hasTeacherAccess ? TEACHER_PASSWORD : ''
        },
        shouldAutoStart: seedInput !== ''
    };
}

function selectRadio(name, value) {
    const input = document.querySelector(`input[name="${name}"][value="${value}"]`);
    if (input) input.checked = true;
}

function applyInputsToForm(inputs) {
    document.getElementById('count').value = String(inputs.count);
    document.getElementById('allow-negative').checked = inputs.allowNegative;
    document.getElementById('seed').value = inputs.seedInput;
    document.getElementById('password').value = inputs.pwdInput;
    selectRadio('digits', inputs.digitsPref);
    selectRadio('operation', inputs.opPref);
}

/**
 * Načíta a sanitizuje všetky vstupy z formulára.
 * Vyhodí chybu, ak je počet príkladov neplatný.
 */
function getSanitizedInputs() {
    const countInput = document.getElementById('count').value;
    const count = Number(countInput);
    if (!Number.isInteger(count) || count < 1 || count > MAX_PROBLEM_COUNT) {
        throw new Error(`Prosím, zadajte platný počet príkladov (od 1 do ${MAX_PROBLEM_COUNT}).`);
    }

    const allowNegative = Boolean(document.getElementById('allow-negative').checked);
    const domDigits = document.querySelector('input[name="digits"]:checked');
    const domOperation = document.querySelector('input[name="operation"]:checked');
    const digitsPref = domDigits && ALLOWED_DIGITS.includes(domDigits.value)
        ? domDigits.value
        : DEFAULT_SETTINGS.digitsPref;
    const opPref = domOperation && ALLOWED_OPERATIONS.includes(domOperation.value)
        ? domOperation.value
        : DEFAULT_SETTINGS.opPref;
    const seedInput = sanitizeToken(document.getElementById('seed').value);
    const pwdInput = sanitizeToken(document.getElementById('password').value);

    return { count, allowNegative, digitsPref, opPref, seedInput, pwdInput };
}

function resolveSeed(inputs, forceNewSeed) {
    if (!forceNewSeed && inputs.seedInput !== '') return inputs;

    let seedInput;
    do {
        seedInput = createRandomSeed();
    } while (seedInput === inputs.seedInput);

    return { ...inputs, seedInput };
}

function verifyResultsAccess(pwdInput) {
    if (pwdInput === '') return false;
    if (xmur3(pwdInput)() === VALID_PWD_HASH) return true;

    alert('Nesprávne heslo pre výsledky. Zobrazia sa iba príklady.');
    return false;
}

function writeStateToUrl(inputs, resultsUnlocked) {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', inputs.seedInput);
    url.searchParams.set('count', String(inputs.count));
    url.searchParams.set('digits', inputs.digitsPref);
    url.searchParams.set('op', inputs.opPref);
    url.searchParams.set('negative', inputs.allowNegative ? '1' : '0');

    if (resultsUnlocked) {
        url.searchParams.set('pwd', String(VALID_PWD_HASH));
    } else {
        url.searchParams.delete('pwd');
    }

    window.history.replaceState({}, '', url);
    lastGeneratedUrl = url.toString();
}

// ============================================================================
// Vykreslenie hry
// ============================================================================

function prepareUI(resultsUnlocked) {
    document.getElementById('results-column').style.display = resultsUnlocked ? 'block' : 'none';
    document.getElementById('game-area').style.display = 'flex';
    document.getElementById('share-btn').style.display = 'inline-flex';
    document.getElementById('new-problems-btn').style.display = 'inline-flex';
    document.getElementById('form-actions').classList.add('has-secondary');

    const problemsList = document.getElementById('problems-list');
    const resultsList = document.getElementById('results-list');
    problemsList.innerHTML = '';
    resultsList.innerHTML = '';

    return { problemsList, resultsList };
}

function generateProblems(inputs, rng, resultsUnlocked, uiElements) {
    currentProblems = [];
    currentResults = [];

    for (let i = 0; i < inputs.count; i++) {
        const isSub = isSubtraction(rng, inputs.opPref);
        let num1 = generateNumber(rng, inputs.digitsPref);
        let num2 = generateNumber(rng, inputs.digitsPref);

        if (isSub && !inputs.allowNegative && num1 < num2) {
            const temp = num1;
            num1 = num2;
            num2 = temp;
        }

        const sign = isSub ? '-' : '+';
        const result = isSub ? num1 - num2 : num1 + num2;

        currentProblems.push(`${i + 1})  ${num1} ${sign} ${num2} =`);
        currentResults.push(`${i + 1})  ${result}`);

        const liProblem = document.createElement('li');
        const strongProblem = document.createElement('strong');
        strongProblem.textContent = `${i + 1}) `;
        liProblem.appendChild(strongProblem);
        liProblem.append(`  ${num1} ${sign} ${num2} =`);
        uiElements.problemsList.appendChild(liProblem);

        if (resultsUnlocked) {
            const liResult = document.createElement('li');
            const strongResult = document.createElement('strong');
            strongResult.textContent = `${i + 1}) `;
            liResult.appendChild(strongResult);
            liResult.append(`  ${result}`);
            uiElements.resultsList.appendChild(liResult);
        }
    }
}

function runGame(forceNewSeed = false) {
    let inputs;
    try {
        inputs = resolveSeed(getSanitizedInputs(), forceNewSeed);
    } catch (error) {
        alert(error.message);
        return;
    }

    applyInputsToForm(inputs);
    const resultsUnlocked = verifyResultsAccess(inputs.pwdInput);
    writeStateToUrl(inputs, resultsUnlocked);

    const rng = mulberry32(xmur3(inputs.seedInput)());
    const uiElements = prepareUI(resultsUnlocked);
    generateProblems(inputs, rng, resultsUnlocked, uiElements);
}

// ============================================================================
// Ovládanie, inicializácia a zdieľanie
// ============================================================================

document.getElementById('settings-form').addEventListener('submit', event => {
    event.preventDefault();
    runGame(false);
});

document.getElementById('new-problems-btn').addEventListener('click', () => {
    runGame(true);
});

window.addEventListener('DOMContentLoaded', () => {
    const { inputs, shouldAutoStart } = getUrlInputs(new URL(window.location.href));
    applyInputsToForm(inputs);

    if (shouldAutoStart) runGame(false);
});

document.getElementById('share-btn').addEventListener('click', async () => {
    if (!lastGeneratedUrl) return;

    const studentUrl = new URL(lastGeneratedUrl);
    studentUrl.searchParams.delete('pwd');
    const finalUrl = studentUrl.toString();

    if (navigator.share) {
        try {
            await navigator.share({
                title: 'Matematika - Vyrieš tieto príklady!',
                text: 'Klikni na odkaz a vypočítaj pripravené príklady.',
                url: finalUrl
            });
        } catch (error) {
            console.log('Zdieľanie zrušené používateľom.');
        }
        return;
    }

    navigator.clipboard.writeText(finalUrl).then(() => {
        const toast = document.getElementById('toast');
        toast.textContent = 'Odkaz pre žiaka bol skopírovaný!';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2000);
    }).catch(() => {
        alert('Kopírovanie odkazu zlyhalo. Skontroluj oprávnenia prehliadača.');
    });
});

function copyToClipboard(type) {
    const textToCopy = type === 'problems-list'
        ? currentProblems.join('\n')
        : currentResults.join('\n');

    navigator.clipboard.writeText(textToCopy).then(() => {
        const toast = document.getElementById('toast');
        toast.textContent = 'Skopírované!';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2000);
    }).catch(() => {
        alert('Kopírovanie zlyhalo. Skontroluj oprávnenia prehliadača.');
    });
}
