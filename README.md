# BeatVault

Web app voor muziekproducers: upload je beats of DAW-projectbestanden, laat ze
automatisch labelen met BPM, key (Camelot) en een genre-suggestie, beheer je
library, en maak social media video's (waveform + producer tag) om te posten.

- **Frontend**: Vite + React + TypeScript, mobiel-first, donker thema, gehost
  op GitHub Pages.
- **Backend**: Supabase (Auth, Postgres, Storage). De frontend praat alleen
  met de publieke `anon` key — er zit nergens een service-role key in deze
  repo.
- **Analyse**: BPM-, key- en genre-detectie gebeurt volledig in de browser
  (Web Audio API), zonder externe diensten. Zie "Over de analyse" hieronder
  voor de eerlijke beperkingen.

## 1. Supabase-project opzetten

1. Ga naar [supabase.com](https://supabase.com) en maak een nieuw project aan.
2. Open de **SQL Editor** in je Supabase-project en plak de volledige inhoud
   van [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).
   Voer dit uit. Dit maakt:
   - de tabellen `profiles` en `beats`, met Row Level Security zodat
     gebruikers alleen hun eigen data zien en wijzigen;
   - de privé Storage-bucket `beats`;
   - een trigger die automatisch een profiel aanmaakt bij registratie;
   - een functie voor opslagquota en een functie voor account-verwijdering.
3. Ga naar **Authentication → Providers** en zet **Email** aan (standaard
   al aan). Voor Google-login: zet **Google** aan en vul de Client ID en
   Client Secret in (aan te maken via de Google Cloud Console → OAuth
   consent screen + credentials). Zet bij "Authorized redirect URI" de URL
   die Supabase toont (`https://<project>.supabase.co/auth/v1/callback`).
4. Ga naar **Authentication → URL Configuration** en zet de **Site URL** en
   **Redirect URLs** op je GitHub Pages-URL, bijvoorbeeld:
   `https://<jouw-gebruikersnaam>.github.io/Ableton-app/`
5. Ga naar **Project Settings → API** en kopieer de **Project URL** en de
   **anon public key**. Die heb je zo nodig.

## 2. Lokaal draaien

```bash
npm install
cp .env.example .env
```

Vul in `.env` je eigen Supabase-gegevens in:

```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=jouw-anon-key
```

Start de dev-server:

```bash
npm run dev
```

## 3. Deployen naar GitHub Pages

De workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
bouwt de app en publiceert hem naar GitHub Pages bij elke push naar `main`.

1. Ga in je GitHub-repo naar **Settings → Secrets and variables → Actions**
   en voeg twee **Repository secrets** toe:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. Ga naar **Settings → Pages** en zet **Source** op **GitHub Actions**.
3. Push naar `main` (of draai de workflow handmatig via **Actions → Deploy
   to GitHub Pages → Run workflow**).
4. Je app staat na een paar minuten op
   `https://<jouw-gebruikersnaam>.github.io/Ableton-app/`.

Let op: als je repo een andere naam dan `Ableton-app` heeft (hoofdlettergevoelig!), pas dan `base`
in [`vite.config.ts`](vite.config.ts) aan naar `/<jouw-repo-naam>/`.

De app gebruikt een hash-router (`#/library`, `#/upload`, ...), zodat er geen
aparte SPA-fallback nodig is op GitHub Pages — elke URL wordt altijd naar
dezelfde `index.html` opgelost.

## 4. Gebruik

- **Account**: registreren met e-mail/wachtwoord of Google, inloggen,
  wachtwoord resetten, producer tag instellen bij je profiel.
- **Upload**: sleep een audiobestand (wav/mp3/flac/m4a/aiff) of DAW-project
  (als/flp) naar de uploadpagina. Max. 50 MB voor audio, 100 MB voor
  projectbestanden, met een opslaglimiet van 1 GB per gebruiker.
- **Library**: zoek/filter op titel, BPM, key of genre, speel beats af met
  een waveform-speler, bewerk de metadata, download of verwijder een beat,
  of zet 'm op "openbaar" voor een deelbare luister-link.
- **Video maker**: kies een beat uit je library, een waveform-stijl
  (bars/line/circle), kleuren, formaat (9:16, 1:1, 16:9) en lengte, en neem
  een video op (canvas + MediaRecorder) met live preview. Download als
  `.webm` (of `.mp4` als je browser dat ondersteunt voor opname).
- **Privacy**: geen tracking. Op je profielpagina kun je je account en alle
  bijbehorende data permanent verwijderen.

## Over de analyse (eerlijk over de beperkingen)

- **BPM**: via een energie-envelope-autocorrelatie op de audio (klassieke
  DSP-techniek, geen AI/ML). Werkt goed bij een duidelijke ritmische puls,
  maar kan de helft/dubbel raden — vandaar de x2/÷2-knoppen. Voor `.als`
  wordt de tempo direct uit het (gzip-gecomprimeerde) XML-projectbestand
  gelezen, wat zeer betrouwbaar is. Voor `.flp` is dit een best-effort
  binaire parse (FL Studio's formaat is niet officieel gedocumenteerd) —
  lukt dit niet, dan vul je de BPM gewoon handmatig in.
- **Key**: via een 12-bins chroma-vector vergeleken met de
  Krumhansl-Kessler toonaard-profielen (een gevestigde MIR-techniek), met
  een betrouwbaarheidsscore. Key-detectie uit audio is inherent lastiger
  dan BPM; controleer en corrigeer altijd via de Camelot-dropdown.
- **Genre**: er is geen getraind genre-classificatiemodel in deze app — dat
  zou nep-precisie suggereren. In plaats daarvan geeft de app een ruwe
  suggestie op basis van tempo (en een beetje op basis van hoe "percussief"
  het signaal klinkt), met een bewust lage, gelimiteerde
  betrouwbaarheidsscore en de tekst "controleer dit". Kies zelf het juiste
  genre uit de dropdown.
- Alles is altijd aanpasbaar, en als iets niet gedetecteerd kon worden zegt
  de app dat expliciet in plaats van een verzonnen waarde te tonen.

## Projectstructuur

```
src/
  lib/
    analysis/       BPM-, key-, genre-detectie en ALS/FLP tempo-parsers
    video/           Canvas-waveform-renderer en MediaRecorder-opname
    supabase.ts      Supabase-client + bestandsvalidatie-constanten
    beats.ts         Database/storage-helpers voor beats
  contexts/          AuthContext (sessie + profiel)
  components/        NavBar, BeatCard, WaveformPlayer, ProtectedRoute
  pages/             Login, Register, ResetPassword, Profile, Upload,
                      Library, VideoGenerator, SharedBeat
supabase/migrations/ SQL-migratie (tabellen, storage, RLS)
```
