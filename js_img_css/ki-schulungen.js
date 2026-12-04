/* KI-Schulungen | Norbert Szpak
   Sprache DE/EN (über ?lang=en, ohne Speicher im Browser), Handy-Menü, Formular "Grundfragen".
   Das Formular sendet an eine Google-Apps-Script-Web-App (Google-Tabelle). Keine Cookies, kein localStorage. */
(function () {
  "use strict";

  // Adresse der Google-Apps-Script-Web-App (Google-Tabelle der Bedarfsanfragen, Anleitung in 01_konzept-intern).
  // Ohne Adresse: lokal Testmodus, online E-Mail-Ersatzweg. Lokal (localhost) wird nur mit ?senden=1 wirklich gesendet.
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbzJeGbizVayWs_2OvIAciqJYhtxqwWgeI-2Mf-KzwDjEszGPwDcxyuTYtCafp8LMlkZ/exec";
  if (ENDPOINT.charAt(0) === "<") ENDPOINT = "";
  var CONSENT_VERSION = "ki-schulungen-1"; // bei Änderung des Einwilligungstexts hochzählen
  var MAIL = "n.szpak@web.de";
  var start = Date.now();

  /* ---------- Sprache ---------- */
  var params = new URLSearchParams(location.search);
  var lang = params.get("lang") === "en" ? "en" : "de";

  function setzeAttr(el, attr, enKey) {
    var deKey = "data-de-" + attr;
    if (!el.hasAttribute(deKey)) el.setAttribute(deKey, el.getAttribute(attr) || "");
    el.setAttribute(attr, lang === "en" ? el.getAttribute(enKey) : el.getAttribute(deKey));
  }

  function wendeSpracheAn() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-en]").forEach(function (el) {
      if (!el.hasAttribute("data-de")) el.setAttribute("data-de", el.innerHTML);
      el.innerHTML = lang === "en" ? el.getAttribute("data-en") : el.getAttribute("data-de");
    });
    ["placeholder", "aria-label", "alt", "content", "href"].forEach(function (attr) {
      document.querySelectorAll("[data-en-" + attr + "]").forEach(function (el) { setzeAttr(el, attr, "data-en-" + attr); });
    });
    document.querySelectorAll(".sprache button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang ? "true" : "false");
    });
    // interne Links tragen die Sprache weiter
    document.querySelectorAll("a[data-keep-lang]").forEach(function (a) {
      var basis = a.getAttribute("href").split("?")[0].split("#")[0];
      a.setAttribute("href", lang === "en" ? basis + "?lang=en" : basis);
    });
  }

  document.querySelectorAll(".sprache button").forEach(function (b) {
    b.addEventListener("click", function () {
      lang = b.getAttribute("data-lang");
      var url = new URL(location.href);
      if (lang === "en") url.searchParams.set("lang", "en"); else url.searchParams.delete("lang");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      wendeSpracheAn();
    });
  });
  wendeSpracheAn();

  /* ---------- Handy-Menü ---------- */
  var menu = document.querySelector("details.menu");
  if (menu) {
    menu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { menu.open = false; }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); } });
    document.addEventListener("click", function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  }

  /* ---------- Formular ---------- */
  var form = document.getElementById("anfrage");
  if (!form) return;
  var fehlerBox = document.getElementById("fehler");
  var knopf = document.getElementById("senden");
  var ersatz = document.getElementById("ersatz");
  var ersatzText = document.getElementById("ersatz-text");
  var ersatzMail = document.getElementById("ersatz-mail");
  var erfolg = document.getElementById("erfolg");
  var erfolgTest = document.getElementById("erfolg-test");
  var lokal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  var T = {
    de: {
      fehler: "Bitte füllen Sie die markierten Pflichtangaben aus.",
      email: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
      sende: "Wird gesendet …",
      betreff: "Anfrage Bedarfsgespräch KI-Schulung",
      L: ["Name", "Firma", "E-Mail", "Telefon", "1. Unternehmensgröße", "2. Branche", "3. Teilnehmer", "4. KI-Nutzung heute", "5. KI-Werkzeuge", "6. Wichtig", "7. Format", "Wunschzeitraum / Anmerkungen"]
    },
    en: {
      fehler: "Please complete the highlighted required fields.",
      email: "Please enter a valid email address.",
      sende: "Sending …",
      betreff: "Request needs assessment AI training",
      L: ["Name", "Company", "Email", "Phone", "1. Company size", "2. Industry", "3. Participants", "4. AI use today", "5. AI tools", "6. Priorities", "7. Format", "Preferred period / notes"]
    }
  };

  function text(name) { var el = form.elements[name]; return el ? String(el.value || "").trim() : ""; }
  function gewaehlt(name) {
    return Array.prototype.filter.call(form.querySelectorAll('input[name="' + name + '"]'), function (i) { return i.checked; })
      .map(function (i) { return lang === "en" && i.getAttribute("data-en-value") ? i.getAttribute("data-en-value") : i.value; });
  }
  function markiere(el, schlecht) {
    if (!el) return;
    if (el.tagName === "FIELDSET" || el.classList.contains("einwilligung")) el.classList.toggle("ungueltig", schlecht);
    else el.setAttribute("aria-invalid", schlecht ? "true" : "false");
  }
  var MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function pruefe() {
    var erstes = null, meldung = T[lang].fehler;
    function pruefPunkt(ok, el, fokus) { markiere(el, !ok); if (!ok && !erstes) erstes = fokus || el; }
    pruefPunkt(text("name").length >= 2, form.elements.name);
    pruefPunkt(text("firma").length >= 2, form.elements.firma);
    var mailOk = MAIL_RE.test(text("email"));
    if (!mailOk && text("email")) meldung = T[lang].email;
    pruefPunkt(mailOk, form.elements.email);
    pruefPunkt(text("branche").length >= 2, form.elements.branche);
    ["groesse", "teilnehmer", "erfahrung", "ziele", "format"].forEach(function (n) {
      var erstesInput = form.querySelector('input[name="' + n + '"]');
      pruefPunkt(gewaehlt(n).length > 0, erstesInput.closest("fieldset"), erstesInput);
    });
    var ew = form.elements.einwilligung;
    pruefPunkt(ew.checked, ew.closest("label"), ew);
    if (erstes) { fehlerBox.textContent = meldung; fehlerBox.hidden = false; erstes.focus(); return false; }
    fehlerBox.hidden = true; return true;
  }

  // Fehlermarkierung verschwindet, sobald korrigiert wird
  function entmarkiere(e) {
    var t = e.target;
    if (t.getAttribute("aria-invalid") === "true") t.setAttribute("aria-invalid", "false");
    var fs = t.closest("fieldset.ungueltig"); if (fs) fs.classList.remove("ungueltig");
    var lb = t.closest("label.ungueltig"); if (lb) lb.classList.remove("ungueltig");
  }
  form.addEventListener("input", entmarkiere);
  form.addEventListener("change", entmarkiere);

  function daten() {
    return {
      name: text("name"), firma: text("firma"), email: text("email"), telefon: text("telefon"),
      groesse: gewaehlt("groesse").join(", "), branche: text("branche"), teilnehmer: gewaehlt("teilnehmer").join(", "),
      erfahrung: gewaehlt("erfahrung").join(", "), werkzeuge: gewaehlt("werkzeuge").join(", "),
      ziele: gewaehlt("ziele").join(", "), format: gewaehlt("format").join(", "), anmerkung: text("anmerkung")
    };
  }

  function alsText(d) {
    var L = T[lang].L, w = [d.name, d.firma, d.email, d.telefon, d.groesse, d.branche, d.teilnehmer, d.erfahrung, d.werkzeuge, d.ziele, d.format, d.anmerkung];
    return L.map(function (l, i) { return l + ": " + (w[i] || "-"); }).join("\n");
  }

  function zeigeErsatz(d) {
    var body = alsText(d);
    ersatzText.value = body;
    ersatzMail.href = "mailto:" + MAIL + "?subject=" + encodeURIComponent(T[lang].betreff) + "&body=" + encodeURIComponent(body);
    ersatz.hidden = false;
    ersatz.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  document.getElementById("kopieren").addEventListener("click", function () {
    ersatzText.select();
    if (navigator.clipboard) navigator.clipboard.writeText(ersatzText.value).catch(function () { document.execCommand("copy"); });
    else document.execCommand("copy");
  });

  function zeigeErfolg(test) {
    erfolgTest.hidden = !test;
    form.hidden = true;
    erfolg.hidden = false;
    erfolg.scrollIntoView({ behavior: "smooth", block: "center" });
    erfolg.focus({ preventScroll: true });
  }

  var sendet = false;
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (sendet) return;
    if (form.elements.website.value) { zeigeErfolg(false); return; } // Honigtopf: Bots still verwerfen
    if (!pruefe()) return;
    var d = daten();

    if (lokal && params.get("senden") !== "1") { zeigeErfolg(true); return; } // lokal: nie versehentlich ins echte Sheet
    if (!ENDPOINT) {
      zeigeErsatz(d); return;
    }
    sendet = true; knopf.disabled = true; var alt = knopf.innerHTML; knopf.textContent = T[lang].sende;
    var body = new URLSearchParams(d);
    body.set("sprache", lang);
    body.set("datenschutz", "ja");
    body.set("website", "");
    body.set("elapsed", String(Date.now() - start));
    body.set("consent_text_version", CONSENT_VERSION);
    // no-cors: Antwort nicht lesbar, Netzwerkfehler werden erkannt
    fetch(ENDPOINT, { method: "POST", mode: "no-cors", body: body })
      .then(function () { zeigeErfolg(false); form.reset(); })
      .catch(function () { zeigeErsatz(d); })
      .then(function () { sendet = false; knopf.disabled = false; knopf.innerHTML = alt; });
  });
})();
