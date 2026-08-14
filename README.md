# Matematika - Generátor Príkladov

Jednoduchá a rýchla PWA (Progressive Web App) aplikácia na generovanie matematických príkladov (sčítanie a odčítanie pod sebou). Aplikácia je navrhnutá tak, aby učiteľ/rodič mohol vygenerovať sadu príkladov a odkaz zdieľať žiakovi, pričom výsledky zostanú pre žiaka skryté.

## ✨ Funkcie

- **Kompletný stav v URL:** Seed, počet príkladov, rozsah čísel, typ operácie aj povolenie záporných výsledkov sa ukladajú do odkazu. Rovnaký odkaz preto na každom zariadení vytvorí rovnakú sadu.
- **Automatický Seed:** Ak vlastný Seed nezadáte, aplikácia ho bezpečne vytvorí a vloží do formulára aj URL.
- **Nová sada jedným kliknutím:** Tlačidlo **Daj nové príklady** zachová nastavenia, ale vytvorí nový Seed a novú sadu.
- **Skryté výsledky:** Výsledky sú chránené heslom. Žiak vidí len zadania, učiteľ má prístup aj k výsledkom.
- **Kopírovanie do schránky:** Jedným kliknutím je možné príklady prekopírovať ako čistý text a odoslať cez chat (WhatsApp, Messenger).
- **PWA a Mobilná optimalizácia:** Aplikáciu si môžete "nainštalovať" na plochu telefónu, je plne responzívna a prispôsobená pre dotykové ovládanie.

## 🚀 Ako to funguje?

1. Zadajte požadovaný počet príkladov a pravdepodobnosti operácií/cifier.
2. Voliteľne vložte vlastný **Seed**. Ak ho necháte prázdny, aplikácia ho vytvorí automaticky.
3. Zadajte **Heslo pre výsledky** (predvolené heslo je `ucitel`). Ak heslo nezadáte, vygenerujú sa len príklady bez výsledkov.
4. Kliknite na **Generovať a Hrať**. URL sa doplní o Seed aj všetky nastavenia.
5. Kliknite na **Zdieľať žiakovi**. Žiakovi sa po otvorení odkazu príklady zobrazia automaticky; parameter `pwd` sa zo zdieľaného odkazu odstráni.
6. Ak chcete pri rovnakých nastaveniach inú sadu, kliknite na **Daj nové príklady**.

Príklad úplného odkazu:

```text
?seed=abc123&count=10&digits=3&op=sub&negative=0
```

## 🛠️ Architektúra a Bezpečnosť

Aplikácia nevyužíva žiaden backend (server). Všetka logika beží bezpečne v prehliadači používateľa.
- Dáta z formulára sú prísne sanitizované.
- Zabraňuje sa podhodeniu cudzích hodnôt cez HTML inšpektor.
- Ochranu výsledkov zabezpečuje jednosmerný hash algoritmus `xmur3`.
- Staršie odkazy obsahujúce iba parameter `seed` zostávajú funkčné s predvolenými nastaveniami.
