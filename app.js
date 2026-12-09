(function () {
  "use strict";

  var cfg = window.DI_CONFIG || {};
  var state = {
    weather: null,
    sun: null,
    football: [],
    markets: [],
    news: [],
    customCountdown: null,
    lastUpdated: null,
    demo: window.__DI_DEMO === true || /(?:\?|&)demo=1(?:&|$)/.test(window.location.search || "")
  };

  var prestigeTeams = {
    "real madrid": 38, "barcelona": 35, "atletico madrid": 27,
    "manchester city": 37, "manchester united": 32, "liverpool": 36,
    "arsenal": 34, "chelsea": 30, "tottenham hotspur": 24, "newcastle united": 20,
    "bayern munich": 36, "bayer leverkusen": 25, "borussia dortmund": 28,
    "paris saint-germain": 34, "marseille": 21, "lyon": 18,
    "inter milan": 36, "internazionale": 36, "juventus": 34, "ac milan": 34,
    "milan": 34, "napoli": 30, "roma": 26, "lazio": 22, "atalanta": 24,
    "benfica": 23, "porto": 22, "sporting cp": 21, "ajax": 20,
    "psv eindhoven": 18, "feyenoord": 18, "galatasaray": 18
  };

  var weatherMap = {
    0: ["Sereno", "☀"], 1: ["Prevalentemente sereno", "☀"], 2: ["Parzialmente nuvoloso", "◒"],
    3: ["Coperto", "☁"], 45: ["Nebbia", "≋"], 48: ["Nebbia", "≋"],
    51: ["Pioviggine", "☂"], 53: ["Pioviggine", "☂"], 55: ["Pioviggine intensa", "☂"],
    56: ["Pioviggine gelata", "❄"], 57: ["Pioviggine gelata", "❄"],
    61: ["Pioggia debole", "☂"], 63: ["Pioggia", "☂"], 65: ["Pioggia intensa", "☂"],
    66: ["Pioggia gelata", "❄"], 67: ["Pioggia gelata", "❄"],
    71: ["Neve debole", "❄"], 73: ["Neve", "❄"], 75: ["Neve intensa", "❄"], 77: ["Nevischio", "❄"],
    80: ["Rovesci", "☂"], 81: ["Rovesci", "☂"], 82: ["Rovesci intensi", "☂"],
    85: ["Rovesci di neve", "❄"], 86: ["Rovesci di neve", "❄"],
    95: ["Temporale", "ϟ"], 96: ["Temporale con grandine", "ϟ"], 99: ["Temporale con grandine", "ϟ"]
  };

  function byId(id) { return document.getElementById(id); }

  function safeText(value) {
    return value === null || typeof value === "undefined" ? "" : String(value);
  }

  function escapeHtml(value) {
    return safeText(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function pad2(number) {
    number = parseInt(number, 10);
    return number < 10 ? "0" + number : String(number);
  }

  function roundTemp(value) {
    return typeof value === "number" ? Math.round(value) + "°" : "--°";
  }

  function formatNumber(value, decimals) {
    if (typeof value !== "number" || isNaN(value)) { return "—"; }
    try {
      return value.toLocaleString("it-IT", {
        minimumFractionDigits: decimals || 0,
        maximumFractionDigits: decimals || 0
      });
    } catch (e) {
      return (decimals ? value.toFixed(decimals) : Math.round(value)).toString();
    }
  }

  function formatClockTime(date) {
    if (!date || isNaN(date.getTime())) { return "--:--"; }
    return pad2(date.getHours()) + ":" + pad2(date.getMinutes());
  }

  function getDateKey(date) {
    return date.getFullYear() + pad2(date.getMonth() + 1) + pad2(date.getDate());
  }

  function getItalianDayShort(date) {
    var names = ["DOM", "LUN", "MAR", "MER", "GIO", "VEN", "SAB"];
    return names[date.getDay()];
  }

  function getItalianMonthName(month) {
    var names = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
    return names[month];
  }

  function formatFullDate(date) {
    var days = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
    return days[date.getDay()] + " " + date.getDate() + " " + getItalianMonthName(date.getMonth()) + " " + date.getFullYear();
  }

  function getIsoWeek(date) {
    var copy = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dayNum = copy.getUTCDay() || 7;
    copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
    return Math.ceil((((copy - yearStart) / 86400000) + 1) / 7);
  }

  function xhrJson(url, timeout, callback) {
    var req = new XMLHttpRequest();
    var done = false;

    function finish(error, data) {
      if (done) { return; }
      done = true;
      callback(error, data);
    }

    try {
      req.open("GET", url, true);
      req.timeout = timeout || 12000;
      req.onreadystatechange = function () {
        if (req.readyState !== 4) { return; }
        if (req.status >= 200 && req.status < 300) {
          try { finish(null, JSON.parse(req.responseText)); }
          catch (parseError) { finish(parseError); }
        } else {
          finish(new Error("HTTP " + req.status));
        }
      };
      req.onerror = function () { finish(new Error("Errore di rete")); };
      req.ontimeout = function () { finish(new Error("Timeout")); };
      req.send();
    } catch (error) {
      finish(error);
    }
  }

  function cacheSet(key, value) {
    try {
      window.localStorage.setItem("di_" + key, JSON.stringify({ savedAt: new Date().getTime(), value: value }));
    } catch (e) {}
  }

  function cacheGet(key, maxAgeHours) {
    try {
      var raw = window.localStorage.getItem("di_" + key);
      if (!raw) { return null; }
      var parsed = JSON.parse(raw);
      if (maxAgeHours && new Date().getTime() - parsed.savedAt > maxAgeHours * 3600000) { return null; }
      return parsed.value;
    } catch (e) { return null; }
  }

  function markUpdated() {
    state.lastUpdated = new Date();
    byId("lastUpdated").innerHTML = "ULTIMO AGGIORNAMENTO: " + formatClockTime(state.lastUpdated);
  }

  function showToast(message) {
    var toast = byId("toast");
    toast.innerHTML = escapeHtml(message);
    toast.className = "toast show";
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(function () { toast.className = "toast"; }, 2400);
  }

  function updateConnection() {
    var online = navigator.onLine !== false;
    var badge = byId("connectionBadge");
    badge.className = online ? "connection-badge" : "connection-badge offline";
    byId("connectionText").innerHTML = online ? "CONNESSO" : "OFFLINE";
  }

  function updateClock() {
    var now = new Date();
    byId("clock").innerHTML = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
    byId("fullDate").innerHTML = formatFullDate(now);
    byId("weekNumber").innerHTML = "SETTIMANA " + getIsoWeek(now);

    var elapsed = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    var progress = Math.floor((elapsed / 86400) * 100);
    byId("dayProgress").innerHTML = "GIORNATA " + progress + "%";

    updateCountdown(now);
    updateSunPosition(now);
  }

  function weatherInfo(code) {
    return weatherMap.hasOwnProperty(code) ? weatherMap[code] : ["Condizioni variabili", "◌"];
  }

  function loadWeather() {
    if (state.demo) {
      renderWeather(demoWeather());
      return;
    }

    var base = "https://api.open-meteo.com/v1/forecast";
    var url = base + "?latitude=" + encodeURIComponent(cfg.latitude) +
      "&longitude=" + encodeURIComponent(cfg.longitude) +
      "&current=temperature_2m,apparent_temperature,weather_code,is_day" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset" +
      "&timezone=" + encodeURIComponent(cfg.timezone || "Europe/Rome") +
      "&forecast_days=5";

    xhrJson(url, 12000, function (error, data) {
      if (!error && data && data.current && data.daily) {
        cacheSet("weather", data);
        renderWeather(data);
        markUpdated();
      } else {
        var cached = cacheGet("weather", 12);
        if (cached) {
          renderWeather(cached);
        } else {
          renderWeatherUnavailable();
        }
      }
    });
  }

  function renderWeather(data) {
    state.weather = data;
    var currentCode = parseInt(data.current.weather_code, 10);
    var info = weatherInfo(currentCode);
    byId("weatherGlyph").innerHTML = info[1];
    byId("currentTemp").innerHTML = roundTemp(data.current.temperature_2m);
    byId("weatherDescription").innerHTML = escapeHtml(info[0]);
    byId("feelsLike").innerHTML = roundTemp(data.current.apparent_temperature);
    byId("todayMin").innerHTML = roundTemp(data.daily.temperature_2m_min[0]);
    byId("todayMax").innerHTML = roundTemp(data.daily.temperature_2m_max[0]);

    var forecastHtml = "";
    var i;
    for (i = 1; i < Math.min(5, data.daily.time.length); i++) {
      var date = new Date(data.daily.time[i] + "T12:00:00");
      var dayInfo = weatherInfo(parseInt(data.daily.weather_code[i], 10));
      forecastHtml += '<div class="forecast-day">' +
        '<div class="forecast-name">' + getItalianDayShort(date) + '</div>' +
        '<div class="forecast-icon">' + escapeHtml(dayInfo[1]) + '</div>' +
        '<div class="forecast-temp"><strong>' + Math.round(data.daily.temperature_2m_max[i]) + '°</strong> / ' + Math.round(data.daily.temperature_2m_min[i]) + '°</div>' +
        '</div>';
    }
    byId("weatherForecast").innerHTML = forecastHtml;

    state.sun = {
      sunrise: new Date(data.daily.sunrise[0]),
      sunset: new Date(data.daily.sunset[0])
    };
    renderSunStats();
  }

  function renderWeatherUnavailable() {
    byId("weatherDescription").innerHTML = "Meteo non disponibile";
    byId("weatherForecast").innerHTML = '<div class="empty-state">Riprovo automaticamente tra poco.</div>';
    computeSunFallback();
  }

  function demoWeather() {
    var today = new Date();
    var times = [], codes = [2, 1, 3, 61, 1], max = [11, 12, 9, 8, 10], min = [4, 3, 2, 4, 3], sunrise = [], sunset = [];
    var i;
    for (i = 0; i < 5; i++) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      times.push(d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()));
      sunrise.push(times[i] + "T07:51");
      sunset.push(times[i] + "T16:39");
    }
    return {
      current: { temperature_2m: 8, apparent_temperature: 6, weather_code: 2, is_day: 1 },
      daily: { time: times, weather_code: codes, temperature_2m_max: max, temperature_2m_min: min, sunrise: sunrise, sunset: sunset }
    };
  }

  function teamWeight(name) {
    var key = safeText(name).toLowerCase();
    var weight = prestigeTeams[key] || 0;
    if (/inter|juventus|milan|napoli|roma|lazio|atalanta|fiorentina|bologna/.test(key)) { weight += 10; }
    return weight;
  }

  function parseEspnEvent(event, league) {
    try {
      var competition = event.competitions[0];
      var competitors = competition.competitors || [];
      var home = null, away = null, i;
      for (i = 0; i < competitors.length; i++) {
        if (competitors[i].homeAway === "home") { home = competitors[i]; }
        if (competitors[i].homeAway === "away") { away = competitors[i]; }
      }
      if (!home || !away) { return null; }

      var statusType = competition.status && competition.status.type ? competition.status.type : {};
      var live = statusType.state === "in";
      var completed = statusType.completed === true || statusType.state === "post";
      var eventDate = new Date(event.date || competition.date);
      var score = league.weight + teamWeight(home.team.displayName) + teamWeight(away.team.displayName);
      if (live) { score += 45; }
      if (completed) { score += 4; }
      if (eventDate.getHours() >= 18) { score += 4; }

      return {
        id: event.id,
        league: league.name,
        leagueCode: league.code,
        date: eventDate,
        home: {
          name: home.team.shortDisplayName || home.team.displayName,
          fullName: home.team.displayName,
          logo: home.team.logo || "",
          score: safeText(home.score)
        },
        away: {
          name: away.team.shortDisplayName || away.team.displayName,
          fullName: away.team.displayName,
          logo: away.team.logo || "",
          score: safeText(away.score)
        },
        live: live,
        completed: completed,
        status: competition.status && competition.status.type ? (competition.status.type.shortDetail || competition.status.type.detail || "") : "",
        importance: score
      };
    } catch (e) { return null; }
  }

  function loadFootball(date, isTomorrowFallback) {
    if (state.demo) {
      renderFootball(demoFootball(), false);
      return;
    }

    var leagues = cfg.footballLeagues || [];
    var dateKey = getDateKey(date);
    var pending = leagues.length;
    var events = [];

    if (!pending) {
      renderFootballUnavailable();
      return;
    }

    function completeOne() {
      pending -= 1;
      if (pending > 0) { return; }

      events.sort(function (a, b) {
        if (b.importance !== a.importance) { return b.importance - a.importance; }
        return a.date - b.date;
      });

      if (!events.length && !isTomorrowFallback) {
        var tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
        loadFootball(tomorrow, true);
        return;
      }

      if (events.length) {
        cacheSet("football", { tomorrow: isTomorrowFallback, events: events.slice(0, 5) });
        renderFootball(events.slice(0, 5), isTomorrowFallback);
        markUpdated();
      } else {
        var cached = cacheGet("football", 18);
        if (cached && cached.events) { renderFootball(cached.events, cached.tomorrow); }
        else { renderFootballUnavailable(); }
      }
    }

    var i;
    for (i = 0; i < leagues.length; i++) {
      (function (league) {
        var url = "https://site.api.espn.com/apis/site/v2/sports/soccer/" + encodeURIComponent(league.code) + "/scoreboard?dates=" + dateKey;
        xhrJson(url, 11000, function (error, data) {
          if (!error && data && data.events) {
            var j;
            for (j = 0; j < data.events.length; j++) {
              var parsed = parseEspnEvent(data.events[j], league);
              if (parsed) { events.push(parsed); }
            }
          }
          completeOne();
        });
      })(leagues[i]);
    }
  }

  function renderFootball(events, tomorrow) {
    state.football = events;
    byId("footballDateLabel").innerHTML = tomorrow ? "DOMANI" : "OGGI";
    var html = "", i;
    for (i = 0; i < Math.min(5, events.length); i++) {
      html += renderMatchRow(events[i]);
    }
    while (i < 5) {
      html += '<div class="match-row"><div class="empty-state">—</div></div>';
      i += 1;
    }
    byId("footballList").innerHTML = html;
  }

  function renderMatchRow(match) {
    var status;
    if (match.live) { status = match.status || "LIVE"; }
    else if (match.completed) { status = "FINALE"; }
    else { status = formatClockTime(match.date); }

    return '<div class="match-row">' +
      '<div class="match-info">' +
        '<div class="match-competition">' + escapeHtml(match.league) + '</div>' +
        '<div class="match-status' + (match.live ? ' live' : '') + '">' + escapeHtml(status) + '</div>' +
      '</div>' +
      '<div class="match-teams">' +
        renderTeamLine(match.home, match.live || match.completed) +
        renderTeamLine(match.away, match.live || match.completed) +
      '</div>' +
    '</div>';
  }

  function renderTeamLine(team, showScore) {
    var logo = team.logo ? '<img class="team-logo" src="' + escapeHtml(team.logo) + '" alt="" onerror="this.style.display=\'none\';this.nextSibling.style.display=\'inline-flex\';">' : '';
    var initials = safeText(team.name).replace(/[^A-Za-zÀ-ÿ0-9 ]/g, "").split(" ").slice(0, 2).map(function (p) { return p.charAt(0); }).join("").toUpperCase();
    var fallbackStyle = team.logo ? ' style="display:none"' : '';
    return '<div class="team-line">' + logo + '<span class="team-fallback"' + fallbackStyle + '>' + escapeHtml(initials || "FC") + '</span>' +
      '<span class="team-name">' + escapeHtml(team.name) + '</span>' +
      '<span class="team-score">' + (showScore ? escapeHtml(team.score || "0") : "") + '</span>' +
      '</div>';
  }

  function renderFootballUnavailable() {
    byId("footballDateLabel").innerHTML = "OGGI";
    byId("footballList").innerHTML = '<div class="empty-state">Partite non disponibili.<br>Il modulo riprova automaticamente.</div>';
  }

  function demoFootball() {
    var now = new Date();
    return [
      makeDemoMatch("Champions League", "Inter", "Liverpool", 21, 0, "", ""),
      makeDemoMatch("Champions League", "Real Madrid", "Manchester City", 21, 0, "", ""),
      makeDemoMatch("Serie A", "Juventus", "Napoli", 18, 30, "", ""),
      makeDemoMatch("Premier League", "Arsenal", "Chelsea", 20, 45, "", ""),
      makeDemoMatch("LaLiga", "Barcellona", "Atlético Madrid", 22, 0, "", "")
    ];

    function makeDemoMatch(league, home, away, hour, minute, hs, as) {
      return {
        league: league,
        date: new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute),
        home: { name: home, logo: "", score: hs },
        away: { name: away, logo: "", score: as },
        live: false,
        completed: false,
        status: "",
        importance: 100
      };
    }
  }

  function loadMarkets() {
    if (state.demo) {
      renderMarkets(demoMarkets());
      return;
    }

    var markets = cfg.markets || [];
    var pending = markets.length;
    var results = [];

    if (!pending) {
      renderMarketsUnavailable();
      return;
    }

    function completeOne() {
      pending -= 1;
      if (pending > 0) { return; }

      results.sort(function (a, b) { return a.order - b.order; });
      if (results.length) {
        cacheSet("markets", results);
        renderMarkets(results);
        markUpdated();
      } else {
        var cached = cacheGet("markets", 24);
        if (cached) { renderMarkets(cached); }
        else { renderMarketsUnavailable(); }
      }
    }

    var i;
    for (i = 0; i < markets.length; i++) {
      (function (market, order) {
        var yahooUrl = "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(market.symbol) + "?interval=15m&range=5d";
        var url = safeText(cfg.yahooProxyPrefix) + yahooUrl;
        xhrJson(url, 14000, function (error, data) {
          if (!error) {
            var parsed = parseYahooMarket(data, market, order);
            if (parsed) { results.push(parsed); }
          }
          completeOne();
        });
      })(markets[i], i);
    }
  }

  function parseYahooMarket(data, market, order) {
    try {
      var result = data.chart.result[0];
      var meta = result.meta || {};
      var quote = result.indicators.quote[0] || {};
      var closes = quote.close || [];
      var clean = [], i;
      for (i = 0; i < closes.length; i++) {
        if (typeof closes[i] === "number" && !isNaN(closes[i])) { clean.push(closes[i]); }
      }
      var price = typeof meta.regularMarketPrice === "number" ? meta.regularMarketPrice : clean[clean.length - 1];
      var previous = typeof meta.chartPreviousClose === "number" ? meta.chartPreviousClose : meta.previousClose;
      if (typeof previous !== "number" && clean.length > 1) { previous = clean[0]; }
      var change = typeof price === "number" && typeof previous === "number" && previous !== 0 ? ((price - previous) / previous) * 100 : 0;
      return {
        order: order,
        symbol: market.symbol,
        label: market.label,
        decimals: market.decimals || 0,
        price: price,
        change: change,
        points: clean.slice(-35)
      };
    } catch (e) { return null; }
  }

  function renderMarkets(markets) {
    state.markets = markets;
    var html = "", i;
    for (i = 0; i < Math.min(6, markets.length); i++) {
      var item = markets[i];
      var cls = item.change > 0.005 ? "positive" : item.change < -0.005 ? "negative" : "neutral";
      var sign = item.change > 0 ? "+" : "";
      html += '<div class="market-row">' +
        '<div class="market-name"><strong>' + escapeHtml(item.label) + '</strong><span>' + escapeHtml(item.symbol) + '</span></div>' +
        '<div class="market-price">' + formatNumber(item.price, item.decimals) + '</div>' +
        '<div class="spark-wrap">' + sparklineSvg(item.points, cls) + '</div>' +
        '<div class="market-change ' + cls + '">' + sign + (typeof item.change === "number" ? item.change.toFixed(2) : "—") + '%</div>' +
      '</div>';
    }
    while (i < 6) {
      html += '<div class="market-row"><div class="empty-state">—</div></div>';
      i += 1;
    }
    byId("marketList").innerHTML = html;
  }

  function sparklineSvg(points, cls) {
    if (!points || points.length < 2) {
      return '<svg viewBox="0 0 100 24"><path d="M0 12 H100" fill="none" stroke="rgba(116,142,167,.18)" stroke-width="1"/></svg>';
    }
    var min = points[0], max = points[0], i;
    for (i = 1; i < points.length; i++) {
      if (points[i] < min) { min = points[i]; }
      if (points[i] > max) { max = points[i]; }
    }
    var range = max - min || 1;
    var d = "";
    for (i = 0; i < points.length; i++) {
      var x = (i / (points.length - 1)) * 100;
      var y = 21 - ((points[i] - min) / range) * 18;
      d += (i === 0 ? "M" : " L") + x.toFixed(1) + " " + y.toFixed(1);
    }
    var color = cls === "positive" ? "#5ed39a" : cls === "negative" ? "#ff7b82" : "#7890a8";
    return '<svg viewBox="0 0 100 24" preserveAspectRatio="none"><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/></svg>';
  }

  function renderMarketsUnavailable() {
    byId("marketList").innerHTML = '<div class="empty-state">Mercati non disponibili.<br>Verranno mostrati gli ultimi dati salvati.</div>';
  }

  function demoMarkets() {
    return [
      demoMarket(0, "^GSPC", "S&P 500", 6978, 0.62, [6900, 6915, 6908, 6931, 6950, 6942, 6968, 6978]),
      demoMarket(1, "^NDX", "NASDAQ 100", 25741, 0.88, [25310, 25350, 25420, 25390, 25530, 25610, 25741]),
      demoMarket(2, "FTSEMIB.MI", "FTSE MIB", 46142, -0.21, [46250, 46310, 46280, 46190, 46210, 46142]),
      demoMarket(3, "^STOXX50E", "EURO STOXX 50", 5892, 0.14, [5870, 5878, 5880, 5876, 5888, 5892]),
      demoMarket(4, "BTC-USD", "BITCOIN", 108420, 1.74, [105200, 106100, 105900, 107200, 108420]),
      demoMarket(5, "GC=F", "ORO", 4168, -0.33, [4198, 4192, 4182, 4176, 4168])
    ];

    function demoMarket(order, symbol, label, price, change, points) {
      return { order: order, symbol: symbol, label: label, decimals: 0, price: price, change: change, points: points };
    }
  }

  function loadNews() {
    if (state.demo) {
      renderNews(demoNews());
      return;
    }

    var feeds = cfg.newsFeeds || [];
    var pending = feeds.length;
    var items = [];

    if (!pending) {
      renderNewsUnavailable();
      return;
    }

    function completeOne() {
      pending -= 1;
      if (pending > 0) { return; }

      items.sort(function (a, b) { return b.date - a.date; });
      items = removeDuplicateNews(items).slice(0, 8);
      if (items.length) {
        cacheSet("news", items);
        renderNews(items);
        markUpdated();
      } else {
        var cached = cacheGet("news", 24);
        if (cached) { renderNews(cached); }
        else { renderNewsUnavailable(); }
      }
    }

    var i;
    for (i = 0; i < feeds.length; i++) {
      (function (feed) {
        var url = safeText(cfg.rssJsonEndpoint) + encodeURIComponent(feed.url);
        xhrJson(url, 13000, function (error, data) {
          if (!error && data && data.status === "ok" && data.items) {
            var j;
            for (j = 0; j < Math.min(8, data.items.length); j++) {
              items.push({
                source: feed.name,
                title: stripHtml(data.items[j].title || ""),
                link: data.items[j].link || "",
                date: new Date(data.items[j].pubDate || data.items[j].published || new Date()),
                weight: feed.weight || 1
              });
            }
          }
          completeOne();
        });
      })(feeds[i]);
    }
  }

  function stripHtml(value) {
    return safeText(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  }

  function removeDuplicateNews(items) {
    var seen = {}, output = [], i, key;
    for (i = 0; i < items.length; i++) {
      key = safeText(items[i].title).toLowerCase().replace(/[^a-zà-ÿ0-9]/g, "").slice(0, 50);
      if (!seen[key] && key) {
        seen[key] = true;
        output.push(items[i]);
      }
    }
    return output;
  }

  function relativeTime(date) {
    var delta = new Date().getTime() - date.getTime();
    var minutes = Math.max(0, Math.floor(delta / 60000));
    if (minutes < 1) { return "ora"; }
    if (minutes < 60) { return minutes + " min fa"; }
    var hours = Math.floor(minutes / 60);
    if (hours < 24) { return hours + (hours === 1 ? " ora fa" : " ore fa"); }
    return Math.floor(hours / 24) + " g fa";
  }

  function renderNews(items) {
    state.news = items;
    var html = "", i;
    for (i = 0; i < Math.min(4, items.length); i++) {
      var item = items[i];
      html += '<div class="news-item" data-link="' + escapeHtml(item.link) + '">' +
        '<div class="news-meta"><span class="news-source">' + escapeHtml(item.source) + '</span><span>' + escapeHtml(relativeTime(new Date(item.date))) + '</span></div>' +
        '<div class="news-title">' + escapeHtml(item.title) + '</div>' +
      '</div>';
    }
    while (i < 4) {
      html += '<div class="news-item"><div class="news-title">—</div></div>';
      i += 1;
    }
    byId("newsList").innerHTML = html;

    var rows = byId("newsList").getElementsByClassName("news-item");
    for (i = 0; i < rows.length; i++) {
      rows[i].onclick = function () {
        var link = this.getAttribute("data-link");
        if (link) { window.open(link, "_blank"); }
      };
    }
  }

  function renderNewsUnavailable() {
    byId("newsList").innerHTML = '<div class="empty-state">Notizie non disponibili.<br>Riprovo automaticamente tra poco.</div>';
  }

  function demoNews() {
    var now = new Date();
    return [
      { source: "RaiNews", title: "Le principali notizie dall’Italia e dal mondo, aggiornate durante la giornata", link: "", date: new Date(now.getTime() - 12 * 60000) },
      { source: "Il Post", title: "Mercati, tecnologia e politica internazionale nel briefing del mattino", link: "", date: new Date(now.getTime() - 35 * 60000) },
      { source: "RaiNews", title: "Gli appuntamenti economici e sportivi da seguire oggi", link: "", date: new Date(now.getTime() - 70 * 60000) },
      { source: "Il Post", title: "Intelligenza artificiale: nuovi strumenti e applicazioni in arrivo", link: "", date: new Date(now.getTime() - 130 * 60000) }
    ];
  }

  function computeEaster(year) {
    var f = Math.floor, G = year % 19, C = f(year / 100), H = (C - f(C / 4) - f((8 * C + 13) / 25) + 19 * G + 15) % 30;
    var I = H - f(H / 28) * (1 - f(29 / (H + 1)) * f((21 - G) / 11));
    var J = (year + f(year / 4) + I + 2 - C + f(C / 4)) % 7;
    var L = I - J;
    var month = 3 + f((L + 40) / 44);
    var day = L + 28 - 31 * f(month / 4);
    return new Date(year, month - 1, day, 9, 0, 0);
  }

  function getAutomaticEvents(now) {
    var year = now.getFullYear();
    var events = [
      { name: "Pasqua", date: computeEaster(year) },
      { name: "Inizio estate", date: new Date(year, 5, 21, 0, 0, 0) },
      { name: "Natale", date: new Date(year, 11, 25, 0, 0, 0) },
      { name: "Capodanno", date: new Date(year + 1, 0, 1, 0, 0, 0) },
      { name: "Pasqua", date: computeEaster(year + 1) },
      { name: "Inizio estate", date: new Date(year + 1, 5, 21, 0, 0, 0) },
      { name: "Natale", date: new Date(year + 1, 11, 25, 0, 0, 0) }
    ];
    var future = [], i;
    for (i = 0; i < events.length; i++) {
      if (events[i].date.getTime() > now.getTime()) { future.push(events[i]); }
    }
    future.sort(function (a, b) { return a.date - b.date; });
    return future;
  }

  function loadCustomCountdown() {
    try {
      var raw = window.localStorage.getItem("di_custom_countdown");
      if (!raw) { return null; }
      var parsed = JSON.parse(raw);
      var date = new Date(parsed.date);
      if (!parsed.name || isNaN(date.getTime()) || date.getTime() <= new Date().getTime()) { return null; }
      return { name: parsed.name, date: date };
    } catch (e) { return null; }
  }

  function updateCountdown(now) {
    state.customCountdown = loadCustomCountdown();
    var events = getAutomaticEvents(now);
    var event = state.customCountdown || events[0];
    if (!event) { return; }

    var diff = Math.max(0, event.date.getTime() - now.getTime());
    var days = Math.floor(diff / 86400000);
    var hours = Math.floor((diff % 86400000) / 3600000);
    var minutes = Math.floor((diff % 3600000) / 60000);
    var seconds = Math.floor((diff % 60000) / 1000);

    byId("countdownEvent").innerHTML = escapeHtml(event.name);
    byId("countdownDate").innerHTML = event.date.getDate() + " " + getItalianMonthName(event.date.getMonth()) + " " + event.date.getFullYear();
    byId("countDays").innerHTML = days;
    byId("countHours").innerHTML = pad2(hours);
    byId("countMinutes").innerHTML = pad2(minutes);
    byId("countSeconds").innerHTML = pad2(seconds);

    var upcoming = state.customCountdown ? events.slice(0, 2) : events.slice(1, 3);
    var html = "", i;
    for (i = 0; i < upcoming.length; i++) {
      var eventDays = Math.ceil((upcoming[i].date.getTime() - now.getTime()) / 86400000);
      html += '<span class="upcoming-chip">' + escapeHtml(upcoming[i].name) + '<strong>' + eventDays + 'g</strong></span>';
    }
    byId("upcomingEvents").innerHTML = html;
  }

  function openCountdownModal() {
    var modal = byId("countdownModal");
    var custom = loadCustomCountdown();
    if (custom) {
      byId("eventName").value = custom.name;
      byId("eventDate").value = toDatetimeLocal(custom.date);
    } else {
      byId("eventName").value = "";
      var suggested = new Date(new Date().getTime() + 30 * 86400000);
      suggested.setMinutes(0, 0, 0);
      byId("eventDate").value = toDatetimeLocal(suggested);
    }
    modal.className = "modal-backdrop open";
    modal.setAttribute("aria-hidden", "false");
  }

  function closeCountdownModal() {
    var modal = byId("countdownModal");
    modal.className = "modal-backdrop";
    modal.setAttribute("aria-hidden", "true");
  }

  function toDatetimeLocal(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate()) + "T" + pad2(date.getHours()) + ":" + pad2(date.getMinutes());
  }

  function saveCountdown() {
    var name = stripHtml(byId("eventName").value);
    var dateValue = byId("eventDate").value;
    var date = new Date(dateValue);
    if (!name) {
      showToast("Inserisci il nome dell’evento.");
      return;
    }
    if (!dateValue || isNaN(date.getTime()) || date.getTime() <= new Date().getTime()) {
      showToast("Scegli una data futura.");
      return;
    }
    try {
      window.localStorage.setItem("di_custom_countdown", JSON.stringify({ name: name, date: date.toISOString() }));
    } catch (e) {}
    closeCountdownModal();
    updateCountdown(new Date());
    showToast("Countdown salvato su questo iPad.");
  }

  function resetCountdown() {
    try { window.localStorage.removeItem("di_custom_countdown"); } catch (e) {}
    closeCountdownModal();
    updateCountdown(new Date());
    showToast("Ripristinati gli eventi automatici.");
  }

  function renderSunStats() {
    if (!state.sun || !state.sun.sunrise || !state.sun.sunset) { return; }
    var sunrise = state.sun.sunrise;
    var sunset = state.sun.sunset;
    var duration = Math.max(0, sunset.getTime() - sunrise.getTime());
    var hours = Math.floor(duration / 3600000);
    var minutes = Math.floor((duration % 3600000) / 60000);
    byId("sunriseTime").innerHTML = formatClockTime(sunrise);
    byId("sunsetTime").innerHTML = formatClockTime(sunset);
    byId("daylightTime").innerHTML = hours + "h " + pad2(minutes) + "m";
    updateSunPosition(new Date());
  }

  function computeSunFallback() {
    var now = new Date();
    var times = approximateSunTimes(now, cfg.latitude || 45.4642, cfg.longitude || 9.19);
    state.sun = times;
    renderSunStats();
  }

  function approximateSunTimes(date, latitude, longitude) {
    var rad = Math.PI / 180;
    var dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var startYear = new Date(date.getFullYear(), 0, 0);
    var dayOfYear = Math.floor((dayStart - startYear) / 86400000);
    var gamma = 2 * Math.PI / 365 * (dayOfYear - 1);
    var eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    var decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    var latRad = latitude * rad;
    var hourAngle = Math.acos((Math.cos(90.833 * rad) / (Math.cos(latRad) * Math.cos(decl))) - Math.tan(latRad) * Math.tan(decl));
    var haDeg = hourAngle / rad;
    var timezoneOffsetHours = -date.getTimezoneOffset() / 60;
    var solarNoonMinutes = 720 - 4 * longitude - eqtime + timezoneOffsetHours * 60;
    var sunriseMinutes = solarNoonMinutes - haDeg * 4;
    var sunsetMinutes = solarNoonMinutes + haDeg * 4;
    return { sunrise: minutesToDate(dayStart, sunriseMinutes), sunset: minutesToDate(dayStart, sunsetMinutes) };
  }

  function minutesToDate(dayStart, minutes) {
    return new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate(), 0, Math.round(minutes), 0);
  }

  function quadraticPoint(t) {
    var x0 = 22, y0 = 98, x1 = 180, y1 = -28, x2 = 338, y2 = 98;
    var mt = 1 - t;
    return {
      x: mt * mt * x0 + 2 * mt * t * x1 + t * t * x2,
      y: mt * mt * y0 + 2 * mt * t * y1 + t * t * y2
    };
  }

  function updateSunPosition(now) {
    if (!state.sun) { return; }
    var sunrise = state.sun.sunrise, sunset = state.sun.sunset;
    var t = (now.getTime() - sunrise.getTime()) / (sunset.getTime() - sunrise.getTime());
    var clamped = Math.max(0, Math.min(1, t));
    var point = quadraticPoint(clamped);
    var sun = byId("sunPosition");
    sun.setAttribute("cx", point.x.toFixed(1));
    sun.setAttribute("cy", point.y.toFixed(1));
    sun.style.opacity = t >= 0 && t <= 1 ? "1" : ".22";

    var path = byId("sunArcProgress");
    var length = 400;
    path.style.strokeDasharray = length;
    path.style.strokeDashoffset = String(length * (1 - clamped));
  }

  function moonData(date) {
    var synodic = 29.530588853;
    var knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
    var days = (date.getTime() - knownNewMoon) / 86400000;
    var age = ((days % synodic) + synodic) % synodic;
    var phase = age / synodic;
    var illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
    var names = [
      [0.03, "Luna nuova"], [0.22, "Falce crescente"], [0.28, "Primo quarto"],
      [0.47, "Gibbosa crescente"], [0.53, "Luna piena"], [0.72, "Gibbosa calante"],
      [0.78, "Ultimo quarto"], [0.97, "Falce calante"], [1.01, "Luna nuova"]
    ];
    var name = "Luna nuova", i;
    for (i = 0; i < names.length; i++) {
      if (phase <= names[i][0]) { name = names[i][1]; break; }
    }
    var daysUntilFull = ((synodic / 2 - age) + synodic) % synodic;
    return { phase: phase, age: age, illumination: illumination, name: name, daysUntilFull: daysUntilFull };
  }

  function renderMoon() {
    var data = moonData(new Date());
    byId("moonPhaseName").innerHTML = escapeHtml(data.name);
    byId("moonIllumination").innerHTML = Math.round(data.illumination * 100) + "% illuminata";
    byId("nextFullMoon").innerHTML = Math.max(0, Math.round(data.daysUntilFull)) + " giorni";

    var canvas = byId("moonCanvas");
    var ctx = canvas.getContext("2d");
    var w = canvas.width, h = canvas.height, r = 34, cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    var glow = ctx.createRadialGradient(cx, cy, r * .3, cx, cy, r * 1.45);
    glow.addColorStop(0, "rgba(196,218,238,.18)");
    glow.addColorStop(1, "rgba(196,218,238,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.42, 0, Math.PI * 2, false);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2, false);
    ctx.clip();
    ctx.fillStyle = "#172331";
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    var phase = data.phase;
    var waxing = phase <= 0.5;
    var fraction = data.illumination;
    var litWidth = r * 2 * fraction;
    ctx.fillStyle = "#d8e2eb";

    if (fraction > 0.001) {
      if (waxing) {
        ctx.fillRect(cx + r - litWidth, cy - r, litWidth, r * 2);
      } else {
        ctx.fillRect(cx - r, cy - r, litWidth, r * 2);
      }
    }

    var grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    if (waxing) {
      grad.addColorStop(0, "rgba(6,12,20,.96)");
      grad.addColorStop(.55, "rgba(20,30,42,.35)");
      grad.addColorStop(1, "rgba(255,255,255,.06)");
    } else {
      grad.addColorStop(0, "rgba(255,255,255,.06)");
      grad.addColorStop(.45, "rgba(20,30,42,.35)");
      grad.addColorStop(1, "rgba(6,12,20,.96)");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();

    ctx.strokeStyle = "rgba(215,230,242,.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2, false);
    ctx.stroke();
  }

  function bindEvents() {
    byId("editCountdown").onclick = function (event) {
      if (event && event.stopPropagation) { event.stopPropagation(); }
      openCountdownModal();
    };
    byId("countdownPanel").onclick = function (event) {
      if (event && event.target && event.target.id === "editCountdown") { return; }
      openCountdownModal();
    };
    byId("closeModal").onclick = closeCountdownModal;
    byId("saveCountdown").onclick = saveCountdown;
    byId("resetCountdown").onclick = resetCountdown;
    byId("countdownModal").onclick = function (event) {
      if (event.target === byId("countdownModal")) { closeCountdownModal(); }
    };
    window.addEventListener("online", function () { updateConnection(); refreshAll(); });
    window.addEventListener("offline", updateConnection);
    document.addEventListener("touchmove", function (event) {
      if (!byId("countdownModal").className.match(/open/)) { event.preventDefault(); }
    }, false);
  }

  function refreshAll() {
    loadWeather();
    loadFootball(new Date(), false);
    loadMarkets();
    loadNews();
  }

  function scheduleRefreshes() {
    window.setInterval(loadWeather, (cfg.refreshMinutes.weather || 30) * 60000);
    window.setInterval(function () { loadFootball(new Date(), false); }, (cfg.refreshMinutes.football || 5) * 60000);
    window.setInterval(loadMarkets, (cfg.refreshMinutes.markets || 15) * 60000);
    window.setInterval(loadNews, (cfg.refreshMinutes.news || 20) * 60000);
    window.setInterval(renderMoon, 3600000);
  }

  function init() {
    updateConnection();
    bindEvents();
    updateClock();
    renderMoon();
    computeSunFallback();
    refreshAll();
    scheduleRefreshes();
    window.setInterval(updateClock, 1000);

    if (state.demo) {
      byId("appVersion").innerHTML = "V1.0 · DEMO MODE";
      markUpdated();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
