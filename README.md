# Stormester

Pointføring til Stormester-aftenen. En selvstændig PWA i ren HTML/CSS/JavaScript uden byggetrin. Den hostes gratis på **GitHub Pages** og gemmer data i sit eget **Supabase**-projekt.

Lydbidder og svar ligger **ikke** i denne mappe, fordi repoet er offentligt. Du vælger dem inde i appen, og de gemmes i en privat Supabase-mappe.

## Opsætning

### 1. Supabase
1. Gå til [supabase.com/dashboard](https://supabase.com/dashboard), og klik **New project**. Kald det `stormester`, vælg en region tæt på (fx Frankfurt eller Stockholm), og gem databasekoden i en adgangskodemanager, aldrig i denne mappe.
2. Vælg **SQL Editor → New query**, indsæt hele `supabase/schema.sql`, og klik **Run**. Der skal stå "Success. No rows returned".
3. Åbn **Project Settings → API Keys**. Kopiér **Project URL** og **publishable key** (starter med `sb_publishable_`) ind mellem anførselstegnene i `js/config.js`, og gem filen. Brug aldrig en nøgle, der starter med `sb_secret_`.
4. Åbn **Authentication → URL Configuration**, og sæt **Site URL** til `https://greenlducks.github.io/Stormester/`. Tilføj samme adresse under **Redirect URLs**.
5. Valgfrit: Slå **Confirm email** fra under **Authentication → Sign In / Providers → Email**. Så slipper du for bekræftelsesmailen.

### 2. GitHub Pages
Med GitHub Desktop:
1. **File → Add local repository**, og vælg mappen `D:\Stormester\pointapp`. Klik **create a repository**, når den foreslår det, og derefter **Create repository**.
2. Klik **Publish repository**. Skriv navnet `Stormester`, og fjern fluebenet i **Keep this code private** (Pages er kun gratis for offentlige repos).
3. Åbn repoet på github.com: **Settings → Pages → Deploy from a branch**, vælg **main** og **/ (root)**, og klik **Save**.
4. Efter et par minutter ligger appen på `https://greenlducks.github.io/Stormester/`.

### 3. Konto og lydbidder (på computeren)
1. Åbn adressen, skriv e-mail og en ny adgangskode, og tryk **Opret konto**.
2. Gå til **Stemmegenkendelse → Vælg lydfiler**, og markér **alle 11 filer** i `D:\Stormester\lydpakke` (Ctrl+A), også `svar.json`.

### 4. Telefonen
1. Åbn adressen i **Chrome**, og log ind.
2. Tryk **⋮ → Føj til startskærm → Installer**.
3. Åbn **Stemmegenkendelse** én gang med net, så lydbidderne hentes ned. Derefter virker de også uden net.

## Pointregler
- **Lommelåner:** +5 gemt, +5 tilbage, +2 for hver ting, man opdager på sig selv. Uret bliver grønt efter 5 minutter.
- **Stemmegenkendelse:** 0-10, også halve point.
- **Sport:** færrest slag giver 10, derefter 9, 8 osv. Delt plads giver samme point, og næste plads springes over (10, 10, 8). Flest slag giver altid 1.
- **100 sekunder:** 0-10.
- **Rundt på gulvet:** samme skala som Sport, men længst tid giver 10. Tryk på tiden for at rette den.

En deltager uden slag eller tid får 0.

## Ændringer senere
Ret filerne, hæv versionstallet i `sw.js` (fx `v2` til `v3`), og commit og push. Luk og åbn appen igen på telefonen.

## Prikken øverst
Grøn = gemt i Supabase, gul = venter, rød = fejl (se **⋮ → Synkronisér nu**). Alt gemmes altid på enheden først.
