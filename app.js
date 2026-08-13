/**
 * @fileoverview Hlavná aplikačná logika pre generátor matematických príkladov.
 * @version 1.1.0
 */

let currentProblems = [];
let currentResults = [];

// ============================================================================
// Generátory pseudo-náhodných čísel (PRNG)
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
// Pomocné funkcie pre logiku hry (zníženie Cognitive Complexity)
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
// Hlavná logika a UI interakcie
// ============================================================================

document.getElementById('settings-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const countInput = document.getElementById('count').value;
    const count = Number.parseInt(countInput, 10);

    if (Number.isNaN(count) || count < 1) {
        alert('Počet príkladov musí byť aspoň 1.');
        return;
    }

    const allowNegative = document.getElementById('allow-negative').checked;
    const digitsPref = document.querySelector('input[name="digits"]:checked').value;
    const opPref = document.querySelector('input[name="operation"]:checked').value;
    const seedInput = document.getElementById('seed').value.trim();

    const url = new URL(window.location);
    let rng;

    if (seedInput !== '') {
        url.searchParams.set('seed', seedInput);
        const seed = xmur3(seedInput)();
        rng = mulberry32(seed);
    } else {
        url.searchParams.delete('seed');
        rng = Math.random;
    }
    window.history.pushState({}, '', url);

    const problemsList = document.getElementById('problems-list');
    const resultsList = document.getElementById('results-list');
    problemsList.innerHTML = '';
    resultsList.innerHTML = '';
    currentProblems = [];
    currentResults = [];

    document.getElementById('game-area').style.display = 'flex';

    for (let i = 0; i < count; i++) {
        const isSub = isSubtraction(rng, opPref);
        let num1 = generateNumber(rng, digitsPref);
        let num2 = generateNumber(rng, digitsPref);

        if (isSub && !allowNegative && num1 < num2) {
            const temp = num1;
            num1 = num2;
            num2 = temp;
        }

        const sign = isSub ? '-' : '+';
        const result = isSub ? (num1 - num2) : (num1 + num2);

        currentProblems.push(`${i + 1})  ${num1} ${sign} ${num2} =`);
        currentResults.push(`${i + 1})  ${result}`);

        const liProblem = document.createElement('li');
        liProblem.innerHTML = `<strong>${i + 1})</strong> &nbsp; ${num1} ${sign} ${num2} =`;
        problemsList.appendChild(liProblem);

        const liResult = document.createElement('li');
        liResult.innerHTML = `<strong>${i + 1})</strong> &nbsp; ${result}`;
        resultsList.appendChild(liResult);
    }
});

// Inicializácia zo zdieľanej URL pri načítaní stránky
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const seedFromUrl = urlParams.get('seed');
    
    if (seedFromUrl) {
        document.getElementById('seed').value = seedFromUrl;
        document.getElementById('play-btn').click();
    }
});

function copyToClipboard(type) {
    const textToCopy = type === 'problems-list' 
        ? currentProblems.join('\n') 
        : currentResults.join('\n');

    navigator.clipboard.writeText(textToCopy).then(() => {
        const toast = document.getElementById('toast');
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2000);
    }).catch(err => {
        console.error('Kopírovanie zlyhalo', err);
        alert('Kopírovanie zlyhalo. Skontroluj oprávnenia prehliadača.');
    });
}