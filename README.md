# Torneo dell'Infiorata — Gestione Torneo Calcio Giovanile

Applicazione web pubblicata su **GitHub Pages** (`React + Vite + TypeScript + Tailwind CSS v4`) con backend online su **Supabase** (PostgreSQL + Row Level Security + Auth).

## Funzionalità principali

### Area pubblica
- **Home**: panoramica del torneo, statistiche live, gare in corso, ultimi risultati, prossime partite e comunicati in evidenza.
- **Calendario & Risultati**: filtri per categoria, girone/fase finale, stato gara e ricerca per squadra o campo.
- **Classifiche live**: calcolo automatico in tempo reale (`Pti, G, V, N, P, GF, GS, DR, FP`) con tie-break (punti, scontro diretto, differenza reti, gol fatti, fair play).
- **Disciplina**: squalificati in corso, diffidati e storico ammonizioni/espulsioni pubblicati.
- **Comunicati ufficiali**: albo comunicati con vista dettaglio e pulsante **Stampa / PDF**.
- **Richiesta iscrizione**: modulo pubblico online con ricevuta immediata e codice pratica (`INF-2026-XXXX`). I recapiti delle società restano privati e visibili solo agli organizzatori.

### Area Organizzatori (`#/admin`)
Accesso protetto tramite Supabase Auth + allowlist `public.admins`:
- Gestione richieste di iscrizione (conferma con creazione automatica squadra, lista d'attesa, rifiuta, pagamento, note interne).
- CRUD categorie giovanili e campi da gioco.
- Gestione squadre, gironi e **sorteggio casuale**.
- **Generatore automatico calendario girone all'italiana**, gestione gare fase finale e salvataggio rapido risultati inline.
- Registrazione provvedimenti disciplinari con alert automatico per recidività ammonizioni e gestione giornate scontate.
- Editor **comunicati ad hoc** con generatore automatico bozza disciplinare.
- Impostazioni generali torneo (nome, date, sede, apertura/chiusura iscrizioni, regolamento).

## Configurazione primo amministratore

1. Nel progetto Supabase (`bljyjjenfqypufteknkc`) vai su **Authentication → Users → Add user** e crea l'utente organizzatore (es. email + password).
2. Copia l'`id` (`UUID`) dell'utente creato ed esegui nel **SQL Editor**:

```sql
insert into public.admins (user_id, email, display_name)
values ('INSERISCI-UUID-UTENTE', 'paolomonaldi@gmail.com', 'Organizzatore');
```

3. Accedi su `/#/admin` con email e password.

## Sviluppo locale

```bash
npm install
npm run dev
```

Build di produzione:

```bash
npm run typecheck
npm run build
```

## Deploy su GitHub Pages

Il repository include il workflow `.github/workflows/deploy.yml`: ad ogni push su `main`, GitHub Actions compila il progetto e pubblica la cartella `dist/`.

Assicurati in **GitHub → Settings → Pages → Source** di selezionare **GitHub Actions**.
