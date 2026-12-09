/*
  DAILY INTELLIGENCE - configurazione modificabile.
  Il file usa solo sintassi compatibile con Safari di iOS 10.
*/
window.DI_CONFIG = {
  city: "Milano",
  latitude: 45.4642,
  longitude: 9.1900,
  timezone: "Europe/Rome",

  footballLeagues: [
    { code: "uefa.champions", name: "Champions League", weight: 150 },
    { code: "uefa.europa", name: "Europa League", weight: 130 },
    { code: "uefa.europa.conf", name: "Conference League", weight: 105 },
    { code: "ita.1", name: "Serie A", weight: 125 },
    { code: "eng.1", name: "Premier League", weight: 120 },
    { code: "esp.1", name: "LaLiga", weight: 112 },
    { code: "ger.1", name: "Bundesliga", weight: 105 },
    { code: "fra.1", name: "Ligue 1", weight: 98 }
  ],

  markets: [
    { symbol: "^GSPC", label: "S&P 500", decimals: 0 },
    { symbol: "^NDX", label: "NASDAQ 100", decimals: 0 },
    { symbol: "FTSEMIB.MI", label: "FTSE MIB", decimals: 0 },
    { symbol: "^STOXX50E", label: "EURO STOXX 50", decimals: 0 },
    { symbol: "BTC-USD", label: "BITCOIN", decimals: 0 },
    { symbol: "GC=F", label: "ORO", decimals: 0 }
  ],

  newsFeeds: [
    { name: "RaiNews", url: "https://www.rainews.it/rss/tutti", weight: 3 },
    { name: "Il Post", url: "https://www.ilpost.it/feed/", weight: 2 }
  ],

  refreshMinutes: {
    weather: 30,
    football: 5,
    markets: 15,
    news: 20
  },

  yahooProxyPrefix: "https://proxy.cors.dev/",
  rssJsonEndpoint: "https://api.rss2json.com/v1/api.json?rss_url="
};
