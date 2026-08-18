# RIPEZO

Osobní PWA (appka) na evidenci silového tréninku. Název z esperanta: *ripeto* (opakování) + *pezo* (váha).

- **Vše je jen v tvém telefonu** – žádné účty, žádné přihlašování, data nikam neodcházejí (ukládají se do prohlížeče přes IndexedDB).
- **Funguje offline** a jde **přidat na plochu** jako appka (Android i iOS).
- Cviky (typy: váha+opakování / opakování / čas), tréninkové plány (sekvence) s rotací, zápis sérií, historie a **záloha do souboru**.

---

## 1) Jak dostat appku na web (aby šla otevřít v telefonu)

Appka je „statická" – jsou to jen soubory ve složce **`public/`**. Stačí je někam nahrát.
**Důležité: na webu musí být obsah složky `public/` v „kořeni" webu** (aby `index.html` byl přímo na hlavní adrese).

### Varianta A – nejrychlejší (bez účtu na GitHubu): Netlify Drop
1. Otevři v počítači **https://app.netlify.com/drop**
2. Přihlas se zdarma (např. přes Google) – jinak by se web po pár hodinách smazal.
3. **Přetáhni do okna složku `public`** (tu, co je uvnitř tohohle projektu).
4. Za pár vteřin dostaneš adresu typu `https://nazev-neco.netlify.app` – tu otevři v telefonu.

### Varianta B – doporučená (GitHub + Vercel, appka se sama aktualizuje)
1. Založ si účet na **https://github.com** a vytvoř nový (klidně soukromý) repozitář.
2. Nahraj do něj **obsah tohoto projektu** (soubory z přiloženého ZIPu – `node_modules` tam být nemusí).
3. Jdi na **https://vercel.com**, přihlas se přes GitHub, **Add New… → Project** a vyber svůj repozitář.
4. V nastavení projektu najdi **„Root Directory" a nastav ho na `public`.** (Toto je jediné důležité nastavení – bez něj by se web nenačetl správně.) Framework nech „Other", žádný build není potřeba.
5. Klikni **Deploy**. Dostaneš adresu `https://…vercel.app`. Když příště do GitHubu nahraješ novou verzi, Vercel ji nasadí sám.

> Žádnou proměnnou prostředí ani API klíč appka nepotřebuje – „i" u cviku jen otevře vyhledávání na YouTube.

---

## 2) Jak si appku přidat na plochu telefonu

Nejdřív otevři adresu z kroku 1 v prohlížeči telefonu.

- **Android (Chrome):** klepni na ⋮ (tři tečky) → **„Přidat na plochu" / „Nainstalovat aplikaci"**. (Někdy Chrome nabídne instalaci sám.)
- **iPhone/iPad (Safari):** klepni na **Sdílet** (ikona čtverce se šipkou) → **„Přidat na plochu"**. Appka ti to sama připomene malou lištou dole.

Po přidání se RIPEZO chová jako běžná appka (vlastní ikona, celá obrazovka, běží offline).

---

## 3) Zálohování dat (důležité!)

Data jsou jen v telefonu. Když si vyměníš telefon nebo smažeš appku, **bez zálohy o ně přijdeš.**

- V appce jdi na **Nastavení → Záloha dat → Exportovat zálohu** – stáhne se soubor `ripezo-zaloha-…json`. Ulož si ho někam (e-mail, cloud…).
- Obnovení: **Nastavení → Importovat zálohu** a vyber ten soubor. (Import přepíše aktuální data.)

Appka ti zálohu občas připomene.

---

## 4) Pro zvědavé / vývojáře

- **Spuštění lokálně:** `npm install` a pak `npm run serve`, otevři `http://localhost:3000`.
- **Testy:** `npm test` (logika rotace, souhrnů a zálohy je pokrytá automatickými testy).
- **Struktura:** appka je v `public/` (čistý HTML/CSS/JS, bez frameworku). Čistá logika je v `public/js/logic.js`, práce s databází v `public/js/db.js`, obrazovky v `public/js/screens/`.
- **Aktualizace appky:** když někdy změníš soubory, appka se u lidí obnoví sama (service worker stahuje novou verzi na pozadí). Při velké změně můžeš pro jistotu zvýšit verzi v `public/service-worker.js` (`ripezo-v1` → `ripezo-v2`).
- **Ikony:** generují se z `public/icons/icon.svg` příkazem `node scripts/gen-icons.mjs`.
