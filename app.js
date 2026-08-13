/**
 * @fileoverview Logika hry s prísnou sanitizáciou a ochranou výsledkov.
 * @version 1.2.2 (Fix: Dynamický výpočet hashu)
 */

let currentProblems = [];
let currentResults = [];

// Tu si kedykoľvek zmeň heslo. Žiak ho v URL neuvidí.
const TEACHER_PASSWORD = "ucitel"; 
let VALID_PWD_HASH; 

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

// Skript si sám pri štarte presne vypočíta skutočný hash z tvojho hesla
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
// Rozdelená logika aplikácie (Extrahované pre zníženie komplexity)
// ============================================================================

/**
 * Načíta a prísne sanitizuje všetky vstupy z formulára.
 * Vyhodí chybu, ak je počet príkladov neplatný.
 */
function getSanitizedInputs() {
    const countInput = document.getElementById('count').value;
    const count = Number.parseInt(countInput, 10);
    if (Number.isNaN(count) || count < 1 || count > 2000) {
        throw new Error('Prosím, zadajte platný počet príkladov (od 1 do 2000).');
    }

    const allowNegative = Boolean(document.getElementById('allow-negative').checked);
    const allowedDigits = ['3', '4', 'mix'];
    const allowedOps = ['sub', 'add', 'mix'];
    
    const domDigits = document.querySelector('input[name="digits"]:checked');
    const domOp = document.querySelector('input[name="operation"]:checked');
    
    const digitsPref = (domDigits && allowedDigits.includes(domDigits.value)) ? domDigits.value : 'mix';
    const opPref = (domOp && allowedOps.includes(domOp.value)) ? domOp.value : 'mix';

    const rawSeed = document.getElementById('seed').value;
    const rawPwd = document.getElementById('password').value;
    
    const seedInput = rawSeed.replace(/[^a-zA-Z0-9_-]/g, '').trim();
    const pwdInput = rawPwd.replace(/[^a-zA-Z0-9_-]/g, '').trim();

    return { count, allowNegative, digitsPref, opPref, seedInput, pwdInput };
}

/**
 * Overí heslá, inicializuje generátor a upraví URL (zdieľanie).
 */
function setupStateAndUrl(inputs) {
    const url = new URL(window.location);
    let resultsUnlocked = false;

    // Kontrola hesla
    if (inputs.pwdInput !== '') {
        const computedHash = xmur3(inputs.pwdInput)();
        if (computedHash === VALID_PWD_HASH) {
            resultsUnlocked = true;
            url.searchParams.set('pwd', computedHash);
        } else {
            alert('Nesprávne heslo pre výsledky. Zobrazia sa iba príklady.');
            url.searchParams.delete('pwd');
        }
    } else {
        url.searchParams.delete('pwd');
    }

    // Inicializácia Seed-u
    let rng;
    if (inputs.seedInput !== '') {
        url.searchParams.set('seed', inputs.seedInput);
        rng = mulberry32(xmur3(inputs.seedInput)());
    } else {
        url.searchParams.delete('seed');
        rng = Math.random;
    }
    
    window.history.pushState({}, '', url);
    return { rng, resultsUnlocked };
}

/**
 * Pripraví DOM (ukáže hracie pole a vyčistí zoznamy).
 */
function prepareUI(resultsUnlocked) {
    document.getElementById('results-column').style.display = resultsUnlocked ? 'block' : 'none';
    document.getElementById('game-area').style.display = 'flex';
    document.getElementById('share-btn').style.display = 'inline-flex';

    const problemsList = document.getElementById('problems-list');
    const resultsList = document.getElementById('results-list');
    problemsList.innerHTML = '';
    resultsList.innerHTML = '';
    
    return { problemsList, resultsList };
}

/**
 * Samotný cyklus, ktorý generuje a vykresľuje matematické operácie.
 */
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
        const result = isSub ? (num1 - num2) : (num1 + num2);

        currentProblems.push(`${i + 1})  ${num1} ${sign} ${num2} =`);
        currentResults.push(`${i + 1})  ${result}`);

        // Bezpečné vykreslenie
        const liProblem = document.createElement('li');
        const strongProb = document.createElement('strong');
        strongProb.textContent = `${i + 1}) `;
        liProblem.appendChild(strongProb);
        liProblem.append(`  ${num1} ${sign} ${num2} =`);
        uiElements.problemsList.appendChild(liProblem);

        if (resultsUnlocked) {
            const liResult = document.createElement('li');
            const strongRes = document.createElement('strong');
            strongRes.textContent = `${i + 1}) `;
            liResult.appendChild(strongRes);
            liResult.append(`  ${result}`);
            uiElements.resultsList.appendChild(liResult);
        }
    }
}

// ============================================================================
// Hlavný riadiaci event listener (Dirigent)
// ============================================================================

document.getElementById('settings-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    let inputs;
    try {
        inputs = getSanitizedInputs();
    } catch (error) {
        alert(error.message);
        return; // Zastavenie ak zlyhala sanitizácia/validácia
    }

    const { rng, resultsUnlocked } = setupStateAndUrl(inputs);
    const uiElements = prepareUI(resultsUnlocked);
    
    generateProblems(inputs, rng, resultsUnlocked, uiElements);
});

// ============================================================================
// Zdieľanie, Inicializácia a Schránka
// ============================================================================

window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const seedFromUrl = urlParams.get('seed');
    const pwdHashFromUrl = Number.parseInt(urlParams.get('pwd'), 10);
    
    // Porovnáme hash z URL so skutočne vypočítaným hashom
    if (!Number.isNaN(pwdHashFromUrl) && pwdHashFromUrl === VALID_PWD_HASH) {
        // Automaticky doplníme tvoje heslo z premennej
        document.getElementById('password').value = TEACHER_PASSWORD; 
    }

    if (seedFromUrl) {
        document.getElementById('seed').value = seedFromUrl;
        document.getElementById('play-btn').click();
    }
});

document.getElementById('share-btn').addEventListener('click', async () => {
    const studentUrl = new URL(window.location);
    studentUrl.searchParams.delete('pwd');
    const finalUrl = studentUrl.toString();

    if (navigator.share) {
        try {
            await navigator.share({
                title: 'Matematika - Vyrieš tieto príklady!',
                text: 'Klikni na odkaz a vypočítaj pripravené príklady.',
                url: finalUrl
            });
        } catch (err) {
            console.log('Zdieľanie zrušené používateľom.');
        }
    } else {
        navigator.clipboard.writeText(finalUrl).then(() => {
            const toast = document.getElementById('toast');
            toast.textContent = 'Odkaz pre žiaka bol skopírovaný!';
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 2000);
        });
    }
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
    }).catch(err => {
        alert('Kopírovanie zlyhalo. Skontroluj oprávnenia prehliadača.');
    });
}
