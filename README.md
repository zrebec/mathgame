# Matematika - Generátor Príkladov

Jednoduchá a rýchla PWA (Progressive Web App) aplikácia na generovanie matematických príkladov (sčítanie a odčítanie pod sebou). Aplikácia je navrhnutá tak, aby učiteľ/rodič mohol vygenerovať sadu príkladov a odkaz zdieľať žiakovi, pričom výsledky zostanú pre žiaka skryté.

## ✨ Funkcie

- **Zdieľanie stavu cez URL:** Vďaka integrácii PRNG (Pseudo-Random Number Generator) so Seedom generuje aplikácia na každom zariadení identické príklady pre rovnaký odkaz.
- **Skryté výsledky:** Výsledky sú chránené heslom. Žiak vidí len zadania, učiteľ má prístup aj k výsledkom.
- **Kopírovanie do schránky:** Jedným kliknutím je možné príklady prekopírovať ako čistý text a odoslať cez chat (WhatsApp, Messenger).
- **PWA a Mobilná optimalizácia:** Aplikáciu si môžete "nainštalovať" na plochu telefónu, je plne responzívna a prispôsobená pre dotykové ovládanie.

## 🚀 Ako to funguje?

1. Zadajte požadovaný počet príkladov a pravdepodobnosti operácií/cifier.
2. Vložte voliteľný **Seed** (akékoľvek slovo, ktoré zabezpečí, že sa vygenerujú rovnaké čísla).
3. Zadajte **Heslo pre výsledky** (predvolené heslo je `ucitel`). Ak heslo nezadáte, vygenerujú sa len príklady bez výsledkov.
4. Kliknite na **Generovať a Hrať**.
5. Kliknite na tlačidlo **Zdieľať** a pošlite odkaz žiakovi. (Ak ste zadali heslo, učiteľský odkaz obsahuje hash výsledkov. Žiakovi pošlite odkaz bez parametra `pwd`).

## 🛠️ Architektúra a Bezpečnosť

Aplikácia nevyužíva žiaden backend (server). Všetka logika beží bezpečne v prehliadači používateľa.
- Dáta z formulára sú prísne sanitizované.
- Zabraňuje sa podhodeniu cudzích hodnôt cez HTML inšpektor.
- Ochranu výsledkov zabezpečuje jednosmerný hash algoritmus `xmur3`.
