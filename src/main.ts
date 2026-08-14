/**
 * Logika hry, DOM ovládanie a zdieľanie stavu cez URL.
 *
 * Generovanie a URL normalizácia sú oddelené v čistých TypeScript moduloch,
 * aby zostali deterministické a dali sa testovať bez prehliadača.
 */

import { generateProblemsFromSeed, xmur3 } from './random';
import {
  ALLOWED_DIGITS,
  ALLOWED_OPERATIONS,
  DEFAULT_SETTINGS,
  MAX_PROBLEM_COUNT,
  parseUrlState,
  resolveSeed,
  sanitizeSeed,
  serializeUrlState,
} from './state';
import type {
  ArithmeticProblem,
  DigitsPreference,
  GameSettings,
  OperationPreference,
} from './types';

interface FormInputs extends GameSettings {
  readonly seedInput: string;
  readonly passwordInput: string;
}

interface GameLists {
  readonly problems: HTMLUListElement;
  readonly results: HTMLUListElement;
}

const TEACHER_PASSWORD = 'ucitel';
const VALID_PASSWORD_HASH = xmur3(TEACHER_PASSWORD)();

let currentProblems: ArithmeticProblem[] = [];
let lastGeneratedUrl: URL | null = null;

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`V dokumente chýba prvok #${id}.`);
  return element as T;
}

const settingsForm = requireElement<HTMLFormElement>('settings-form');
const countInput = requireElement<HTMLInputElement>('count');
const allowNegativeInput = requireElement<HTMLInputElement>('allow-negative');
const seedInput = requireElement<HTMLInputElement>('seed');
const passwordInput = requireElement<HTMLInputElement>('password');
const gameArea = requireElement<HTMLElement>('game-area');
const resultsColumn = requireElement<HTMLElement>('results-column');
const problemsList = requireElement<HTMLUListElement>('problems-list');
const resultsList = requireElement<HTMLUListElement>('results-list');
const shareButton = requireElement<HTMLButtonElement>('share-btn');
const newProblemsButton = requireElement<HTMLButtonElement>('new-problems-btn');
const copyProblemsButton = requireElement<HTMLButtonElement>('copy-problems-btn');
const copyResultsButton = requireElement<HTMLButtonElement>('copy-results-btn');
const formActions = requireElement<HTMLElement>('form-actions');
const toast = requireElement<HTMLElement>('toast');

function isDigitsPreference(value: string): value is DigitsPreference {
  return ALLOWED_DIGITS.some((allowedValue) => allowedValue === value);
}

function isOperationPreference(value: string): value is OperationPreference {
  return ALLOWED_OPERATIONS.some((allowedValue) => allowedValue === value);
}

function selectRadio(name: string, value: string): void {
  const input = document.querySelector<HTMLInputElement>(
    `input[name="${name}"][value="${value}"]`,
  );
  if (input) input.checked = true;
}

function applyInputsToForm(inputs: FormInputs): void {
  countInput.value = String(inputs.count);
  allowNegativeInput.checked = inputs.allowNegative;
  seedInput.value = inputs.seedInput;
  passwordInput.value = inputs.passwordInput;
  selectRadio('digits', inputs.digitsPref);
  selectRadio('operation', inputs.opPref);
}

function getCheckedRadio(name: string): string | null {
  return document.querySelector<HTMLInputElement>(
    `input[name="${name}"]:checked`,
  )?.value ?? null;
}

/** Načíta a sanitizuje vstupy formulára. */
function getSanitizedInputs(): FormInputs {
  const count = Number(countInput.value);
  if (!Number.isInteger(count) || count < 1 || count > MAX_PROBLEM_COUNT) {
    throw new Error(
      `Prosím, zadajte platný počet príkladov (od 1 do ${MAX_PROBLEM_COUNT}).`,
    );
  }

  const rawDigits = getCheckedRadio('digits');
  const rawOperation = getCheckedRadio('operation');

  return {
    count,
    allowNegative: allowNegativeInput.checked,
    digitsPref: rawDigits !== null && isDigitsPreference(rawDigits)
      ? rawDigits
      : DEFAULT_SETTINGS.digitsPref,
    opPref: rawOperation !== null && isOperationPreference(rawOperation)
      ? rawOperation
      : DEFAULT_SETTINGS.opPref,
    seedInput: sanitizeSeed(seedInput.value),
    passwordInput: sanitizeSeed(passwordInput.value),
  };
}

function verifyResultsAccess(value: string): boolean {
  if (value === '') return false;
  if (xmur3(value)() === VALID_PASSWORD_HASH) return true;

  window.alert('Nesprávne heslo pre výsledky. Zobrazia sa iba príklady.');
  return false;
}

function writeStateToUrl(inputs: FormInputs): void {
  const url = serializeUrlState(new URL(window.location.href), {
    settings: inputs,
    seedInput: inputs.seedInput,
  });

  window.history.replaceState({}, '', url.toString());
  lastGeneratedUrl = url;
}

function prepareUi(resultsUnlocked: boolean): GameLists {
  resultsColumn.style.display = resultsUnlocked ? 'block' : 'none';
  gameArea.style.display = 'flex';
  shareButton.style.display = 'inline-flex';
  newProblemsButton.style.display = 'inline-flex';
  formActions.classList.add('has-secondary');
  problemsList.replaceChildren();
  resultsList.replaceChildren();

  return { problems: problemsList, results: resultsList };
}

function formatProblem(problem: ArithmeticProblem): string {
  return `${problem.id})  ${problem.left} ${problem.operator} ${problem.right} =`;
}

function formatResult(problem: ArithmeticProblem): string {
  return `${problem.id})  ${problem.result}`;
}

function createListItem(index: number, content: string): HTMLLIElement {
  const item = document.createElement('li');
  const number = document.createElement('strong');
  number.textContent = `${index}) `;
  item.append(number, `  ${content}`);
  return item;
}

function renderProblems(
  problems: readonly ArithmeticProblem[],
  resultsUnlocked: boolean,
  lists: GameLists,
): void {
  const problemFragment = document.createDocumentFragment();
  const resultFragment = document.createDocumentFragment();

  for (const problem of problems) {
    problemFragment.append(
      createListItem(
        problem.id,
        `${problem.left} ${problem.operator} ${problem.right} =`,
      ),
    );

    if (resultsUnlocked) {
      resultFragment.append(createListItem(problem.id, String(problem.result)));
    }
  }

  lists.problems.append(problemFragment);
  if (resultsUnlocked) lists.results.append(resultFragment);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function runGame(forceNewSeed = false): void {
  let inputs: FormInputs;

  try {
    const formInputs = getSanitizedInputs();
    inputs = {
      ...formInputs,
      seedInput: resolveSeed(formInputs.seedInput, forceNewSeed),
    };
  } catch (error) {
    window.alert(errorMessage(error));
    return;
  }

  applyInputsToForm(inputs);
  const passwordAttempt = inputs.passwordInput;
  passwordInput.value = '';
  const resultsUnlocked = verifyResultsAccess(passwordAttempt);
  writeStateToUrl(inputs);

  currentProblems = generateProblemsFromSeed(inputs, inputs.seedInput);
  renderProblems(currentProblems, resultsUnlocked, prepareUi(resultsUnlocked));
}

function showToast(message: string): void {
  toast.textContent = message;
  toast.classList.add('show');
  window.setTimeout(() => toast.classList.remove('show'), 2000);
}

async function writeToClipboard(text: string, successMessage: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMessage);
  } catch {
    window.alert('Kopírovanie zlyhalo. Skontroluj oprávnenia prehliadača.');
  }
}

async function shareGame(): Promise<void> {
  if (!lastGeneratedUrl) return;

  const studentUrl = new URL(lastGeneratedUrl.toString());
  studentUrl.searchParams.delete('pwd');
  const finalUrl = studentUrl.toString();

  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Matematika - Vyrieš tieto príklady!',
        text: 'Klikni na odkaz a vypočítaj pripravené príklady.',
        url: finalUrl,
      });
    } catch {
      console.log('Zdieľanie zrušené používateľom.');
    }
    return;
  }

  try {
    await navigator.clipboard.writeText(finalUrl);
    showToast('Odkaz pre žiaka bol skopírovaný!');
  } catch {
    window.alert('Kopírovanie odkazu zlyhalo. Skontroluj oprávnenia prehliadača.');
  }
}

function initializeFromUrl(): void {
  const url = new URL(window.location.href);
  const state = parseUrlState(url);

  // Staré odkazy s pwd nesmú odomknúť výsledky ani parameter ďalej šíriť.
  if (url.searchParams.has('pwd')) {
    url.searchParams.delete('pwd');
    window.history.replaceState({}, '', url.toString());
  }

  applyInputsToForm({
    ...state.settings,
    seedInput: state.seedInput,
    passwordInput: '',
  });

  if (state.shouldAutoStart) runGame(false);
}

settingsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  runGame(false);
});

newProblemsButton.addEventListener('click', () => runGame(true));
shareButton.addEventListener('click', () => void shareGame());
copyProblemsButton.addEventListener('click', () => {
  void writeToClipboard(currentProblems.map(formatProblem).join('\n'), 'Skopírované!');
});
copyResultsButton.addEventListener('click', () => {
  void writeToClipboard(currentProblems.map(formatResult).join('\n'), 'Skopírované!');
});

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initializeFromUrl, { once: true });
} else {
  initializeFromUrl();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./service-worker.js').catch((error: unknown) => {
      console.error('SW failed', error);
    });
  });
}
