# DAILY INTELLIGENCE — iPad Edition

Dashboard web in formato 4:3, progettata per iPad 4 con iOS 10.3.4 e Safari 10.

## Moduli inclusi

- Orologio e data in tempo reale
- Meteo di Milano e previsione a quattro giorni
- Cinque partite più rilevanti tra Champions League, Europa League, Conference League, Serie A, Premier League, LaLiga, Bundesliga e Ligue 1
- Mercati globali con variazioni e mini-grafici
- Notizie italiane da feed RSS
- Countdown automatico e personalizzabile direttamente dall'iPad
- Alba, tramonto, durata del giorno, fase lunare e prossima luna piena
- Cache locale degli ultimi dati disponibili
- Modalità Home Screen e layout senza scorrimento

## Anteprima sul computer

Aprire `index.html` per una prova semplice. Per vedere dati dimostrativi anche senza accesso alle API, aggiungere `?demo=1` all'indirizzo.

Per una prova corretta tramite server locale:

```bash
python3 -m http.server 8080
```

Poi aprire:

```text
http://localhost:8080/?demo=1
```

## Pubblicazione gratuita consigliata: GitHub Pages

1. Creare un repository pubblico chiamato, ad esempio, `daily-intelligence`.
2. Caricare nella radice tutti i file contenuti in questa cartella.
3. Aprire **Settings → Pages**.
4. In **Build and deployment**, selezionare **Deploy from a branch**.
5. Scegliere il branch `main` e la cartella `/ (root)`, quindi salvare.
6. Dopo la pubblicazione, aprire l'indirizzo generato direttamente su Safari dell'iPad.

## Configurazione sull'iPad

1. Aprire il sito in Safari con l'iPad in orizzontale.
2. Toccare **Condividi → Aggiungi a Home**.
3. Avviare la dashboard dalla nuova icona.
4. Impostare **Impostazioni → Schermo e luminosità → Blocco automatico → Mai**.
5. Impostare luminosità tra il 20% e il 35%.
6. Attivare **Accesso guidato** per bloccare il dispositivo sulla dashboard, se desiderato.

## Personalizzazioni rapide

Modificare `config.js` per cambiare:

- città e coordinate;
- competizioni calcistiche;
- mercati visualizzati;
- fonti delle notizie;
- frequenze di aggiornamento.

Il countdown può essere modificato direttamente dalla dashboard toccando il pannello **COUNTDOWN**.

## Note sui dati

- Il meteo usa Open-Meteo.
- Il calcio usa gli endpoint pubblicamente accessibili del sito ESPN.
- I mercati vengono letti dagli endpoint chart di Yahoo Finance tramite un proxy CORS configurabile.
- Le notizie vengono convertite da RSS a JSON tramite rss2json.
- Queste fonti gratuite possono cambiare o applicare limiti. La dashboard conserva gli ultimi dati validi e mostra uno stato neutro quando una fonte non è disponibile.
