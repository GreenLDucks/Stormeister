# Stormester

Pointføring til Stormester-aftenen. En selvstændig PWA i ren HTML/CSS/JavaScript uden byggetrin. Den hostes gratis på **GitHub Pages** og gemmer data i sit eget **Supabase**-projekt.

Lydbidder og svar ligger **krypteret** i `lyd.bin`, fordi repoet er offentligt. De låses op med en kode én gang pr. enhed. Koden må aldrig ligge i repoet.

## Opsætning

### 1. Supabase
1. Gå til [supabase.com/dashboard](https://supabase.com/dashboard), og klik **New project**. Kald det `stormester`, vælg en region tæt på (fx Frankfurt eller Stockholm), og gem databasekoden i en adgangskodemanager, aldrig i denne mappe.
2. Vælg **SQL Editor → New query**, indsæt hele `supabase/schema.sql`, og klik **Run**. Der skal stå "Success. No rows returned".
3. Åbn **Project Settings → API Keys**. Kopiér **Project URL** og **publishable key** (starter med `sb_publishable_`) ind mellem anførselstegnene i `js/config.js`, og gem filen. Brug aldrig en nøgle, der starter med `sb_secret_`.
4. Åbn **Authentication → URL Configuration**, og sæt **Site URL** til `https://greenlducks.github.io/Stormeister/`. Tilføj samme adresse under **Redirect URLs**.
5. Valgfrit: Slå **Confirm email** fra under **Authentication → Sign In / Providers → Email**. Så slipper du for bekræftelsesmailen.

### 2. GitHub Pages (i browseren)
Udfyld `js/config.js` først (trin 1.3), så den rigtige udgave bliver uploadet.
1. Gå til [github.com/new](https://github.com/new). Skriv navnet `Stormeister`, vælg **Public**, lad resten stå tomt (heller ingen README), og klik **Create repository**.
2. Klik på linket **uploading an existing file**.
3. Åbn `D:\Stormester\pointapp` i Stifinder, tryk **Ctrl+A**, og træk det hele over i browservinduet. Træk **indholdet**, ikke selve mappen `pointapp`, og aldrig mappen `lydpakke`.
4. Vent, til alle filer er på listen, og klik **Commit changes**. `index.html` skal nu ligge øverst i repoet sammen med mapperne `css`, `icons`, `js` og `supabase`.
5. Åbn **Settings → Pages → Deploy from a branch**, vælg **main** og **/ (root)**, og klik **Save**.
6. Efter et par minutter ligger appen på `https://greenlducks.github.io/Stormeister/`.

### 3. Brug
1. Åbn adressen i **Chrome** på telefonen, og tryk **Opret konto** (eller **Log ind**).
2. Åbn **Stemmegenkendelse**, og skriv koden, eller brug linket med koden.
3. Tryk **⋮ → Føj til startskærm → Installer**. Derefter virker appen og lydbidderne også uden net.

## Pointregler
- **Lommelåner:** +5 gemt, +5 tilbage, +2 for hver ting, man opdager på sig selv. Uret bliver grønt efter 5 minutter.
- **Stemmegenkendelse:** 0-10, også halve point.
- **Sport:** færrest slag giver 10, derefter 9, 8 osv. Delt plads giver samme point, og næste plads springes over (10, 10, 8). Flest slag giver altid 1.
- **100 sekunder:** 0-10.
- **Rundt på gulvet:** samme skala som Sport, men længst tid giver 10. Tryk på tiden for at rette den.

En deltager uden slag eller tid får 0.

## Ændringer senere
Åbn filen på github.com, klik på blyanten, ret, og klik **Commit changes**. Hæv også versionstallet i `sw.js` (fx `v3` til `v4`). Luk og åbn appen igen på telefonen. Mange filer på én gang: **Add file → Upload files**, og træk dem ind som i trin 2.

## Prikken øverst
Grøn = gemt i Supabase, gul = venter, rød = fejl (se **⋮ → Synkronisér nu**). Alt gemmes altid på enheden først.
