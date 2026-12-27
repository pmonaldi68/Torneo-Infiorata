# Torneo dell'Infiorata — Gestione Torneo Calcio Giovanile

Applicazione web pubblicata su **GitHub Pages** (`React + Vite + TypeScript + Tailwind CSS v4`) con backend online su **Supabase** (PostgreSQL + Row Level Security + Auth). Identità visiva coordinata con lo stemma **Cynthia 1920** (blu reale, azzurro cielo e oro antico) e interfaccia minimale.

## Funzionalità principali

### Area pubblica
- **Home**: panoramica del torneo, statistiche, gare in corso, ultimi risultati, prossime gare (solo con orario futuro), comunicati in evidenza.
- **Calendario & Risultati**: filtri per categoria, girone/fase finale, stato gara e ricerca per squadra o campo; il nome del campo è cliccabile e apre Google Maps.
- **Campi di gioco** (`#/campi`): elenco pubblico degli impianti con indirizzo, superficie, note e pulsante **Apri in Google Maps**; sezione dedicata anche in Home e collegamenti dai link del campo in calendario, risultati e area admin.
- **Regolamenti** (`#/regolamenti`): regolamento Google Docs dedicato per ogni categoria, con apertura del documento e pulsante **Scarica regolamento PDF** (export PDF diretto di Google Docs); in Home ogni card categoria mostra i link **Regolamento PDF** e **Apri documento** quando il regolamento è configurato.
- **Classifiche**: calcolo automatico (`Pti, G, V, N, P, GF, GS, DR, FP`). In caso di parità tra più squadre si applica la **classifica avulsa** (punti, differenza reti e gol fatti negli scontri diretti tra le squadre appaiate), poi differenza reti generale, gol fatti, fair play e ordine alfabetico.
- **Disciplina**: squalificati in corso, diffidati e storico dei provvedimenti pubblicati. Le ammonizioni generano automaticamente la giornata di squalifica al raggiungimento della soglia della categoria (ogni N gialli).
- **Comunicati ufficiali**: albo comunicati con vista dettaglio e pulsante **Stampa / PDF**. Solo i comunicati pubblicati sono visibili pubblicamente.
- **Richiesta iscrizione**: modulo pubblico con selezione di **una o più categorie** nella stessa richiesta (senza nome squadra: si usa la società sportiva), ricevuta immediata e codice pratica (`INF-2026-XXXX-XXX`), logo società facoltativo (PNG/JPG/WEBP, max 2 MB); i recapiti delle società restano privati e visibili solo agli organizzatori.

### Area Organizzatori (`#/admin`)
Caricata in modo differito (*lazy*) e protetta tramite Supabase Auth + allowlist `public.admins`:
- Riepilogo con contatori per categoria (`squadre/max`) cliccabili per aprire direttamente la categoria in Gestione squadre.
- Gestione richieste di iscrizione (conferma con creazione automatica di una squadra per ogni categoria selezionata e trasferimento logo, recupero delle squadre mancanti, **testo email di conferma pronto da copiare** per l'invio manuale da client esterno, lista d'attesa, rifiuta, pagamento, note interne).
- CRUD categorie giovanili e campi da gioco, con **link Google Maps** per ogni impianto (se assente, l'app genera una ricerca automatica per nome/indirizzo).
- **Regolamenti**: tab dedicato per associare a ogni categoria il link di un documento Google Docs, con anteprima dei pulsanti **Apri documento**, **Scarica PDF**, **Copia link PDF** e indicazioni per la condivisione pubblica del documento.
- Gestione squadre (con inserimento, modifica e rimozione del logo), gironi e **sorteggio casuale** (con pulizia delle gare dei gironi non più valide).
- **Generatore automatico del calendario girone all'italiana**: una gara per ogni coppia di squadre, alternanza casa/trasferta bilanciata, distribuzione per giornata su tutti i campi evitando sovrapposizioni di campo/squadra; rigenerando un girone il vecchio calendario viene sostituito in modo sicuro.
- Gestione gare e fase finale, salvataggio rapido dei risultati inline.
- Registrazione provvedimenti disciplinari con **squalifica automatica alla soglia di ammonizioni** e gestione giornate scontate.
- Editor comunicati con generatore automatico di bozza disciplinare (solo eventi pubblicati).
- Impostazioni generali del torneo (nome, date, sede, apertura/chiusura iscrizioni, regolamento).
- Esportazione dati in CSV e copia diretta per Google Sheets.

## Sicurezza e database (Supabase)

Lo schema completo, i vincoli e le policy **Row Level Security** sono versionati in:

```text
supabase/migrations/20260606000000_schema_and_rls.sql
```

Il file è idempotente e può essere eseguito dallo **SQL Editor di Supabase** oppure con Supabase CLI (`supabase db push`). In sintesi:
- lettura pubblica dei soli dati di torneo e dei contenuti pubblicati (`bulletins.is_published = true`, `discipline_events.published = true`);
- `registrations` e `admins` non sono leggibili pubblicamente;
- inserimento pubblico in `registrations` consentito solo con stato `pending`, pagamento `unpaid`, note admin nulle, iscrizioni aperte e tutte le categorie selezionate attive (`category_id` = prima categoria, `category_ids` = elenco completo);
- tutte le scritture gestionali richiedono un utente presente in `public.admins`;
- il file crea/aggiorna anche il bucket pubblico Supabase Storage `team-logos` (PNG/JPG/WEBP, max 2 MB), con lettura pubblica, caricamento consentito dal modulo iscrizione e modifica/rimozione riservata agli admin. Le colonne `logo_url` di `registrations` e `teams` vengono aggiunte anche a database già esistenti (`add column if not exists`).

La migrazione è idempotente e va rieseguita nel **SQL Editor** di Supabase dopo questo aggiornamento per attivare le colonne `logo_url` / `maps_url`, la colonna multi-categoria `registrations.category_ids`, la colonna `categories.regulation_url` (link Google Docs del regolamento per categoria), il bucket e le policy Storage. Per un database azzerato, `create table if not exists` crea le tabelle mancanti ma non modifica quelle già esistenti: se il progetto Supabase contiene già tabelle create manualmente, eliminare prima le tabelle dello schema `public` e poi eseguire il file; include anche la riga base di `tournament_settings`.

## Configurazione primo amministratore

1. Nel progetto Supabase vai su **Authentication → Users → Add user** e crea l'utente organizzatore (email + password).
2. Copia l'`id` (`UUID`) dell'utente e esegui nel **SQL Editor**:

```sql
insert into public.admins (user_id, email, display_name)
values ('INSERISCI-UUID-UTENTE', 'tua-email@esempio.it', 'Organizzatore')
on conflict (user_id) do nothing;
```

3. Accedi su `/#/admin` con email e password.

## Sviluppo locale

Requisiti: Node.js 22+.

```bash
npm install
cp .env.example .env.local   # poi inserisci URL e publishable key del progetto Supabase
npm run dev
```

In alternativa puoi impostare le variabili d'ambiente `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nel terminale. Il file `.env.production` contiene la publishable key pubblica usata per la build di produzione; **non inserire mai la secret key o la service role key** nel frontend.

Build di produzione:

```bash
npm run typecheck
npm run build
npm run preview
```

## Deploy su GitHub Pages

- Base path Vite: `/Torneo-Infiorata/` (`vite.config.ts`); routing con `HashRouter` (nessuna configurazione di rewrite necessaria).
- Il workflow `.github/workflows/deploy.yml` esegue `npm ci`, typecheck, build e pubblica `dist/` a ogni push su `main` (o manualmente da *Actions → Run workflow*).
- Le variabili `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` possono essere definite in **GitHub → Settings → Variables**; in assenza sono usati i valori pubblici di fallback del workflow.
- In **GitHub → Settings → Pages → Source** seleziona **GitHub Actions**.

## Note sui dati

I dati attualmente presenti su Supabase sono di esempio e verranno azzerati. Lo stemma del torneo `public/logo-cynthia.png` viene servito da GitHub Pages tramite `${BASE_URL}` così da funzionare anche sul sottopercorso `/Torneo-Infiorata/`; i loghi delle squadre vengono invece caricati su Supabase Storage nel bucket pubblico `team-logos`.
