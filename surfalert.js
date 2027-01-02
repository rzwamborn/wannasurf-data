/* WannaSurf surfalert-widget. Gebruik op de pagina:
 *   <div id="ws-surfalert"></div>
 *   <script src="https://<host>/surfalert.js" defer></script>
 * Het script haalt surfalert.json op uit dezelfde map als dit script (of uit data-src op de div)
 * en tekent per spot per dag de rating van het beste daglichtuur.
 */
(function () {
  "use strict";
  var me = document.currentScript;
  var base = me ? me.src.replace(/[^/]*$/, "") : "";

  var CSS =
    ".ws-sa{margin:24px 0 48px;text-align:left;font-family:inherit;color:#123d35}" +
    ".ws-sa h2{text-align:center}" +
    ".ws-sa__intro{line-height:1.6}" +
    ".ws-sa__scroll{overflow-x:auto}" +
    ".ws-sa table{width:100%;min-width:640px;border-collapse:collapse;line-height:1.4}" +
    ".ws-sa caption{text-align:left;padding-bottom:12px;font-size:.9em}" +
    ".ws-sa th,.ws-sa td{padding:10px 8px;border-bottom:1px solid #d8dfdc;text-align:center;vertical-align:top}" +
    ".ws-sa thead th{background:#f4f7f5;font-weight:600}" +
    ".ws-sa tbody th{text-align:left;min-width:110px;position:sticky;left:0;background:#fff;z-index:1}" +
    ".ws-sa thead th:first-child{position:sticky;left:0;z-index:2}" +
    ".ws-sa td{white-space:nowrap}" +
    ".ws-sa__r{display:inline-block;min-width:2.2em;padding:4px 6px;border-radius:6px;font-weight:700;color:#fff}" +
    ".ws-sa__r1{background:#c0392b}.ws-sa__r2{background:#e67e22}.ws-sa__r3{background:#f7dc3e;color:#123d35}" +
    ".ws-sa__r4{background:#27ae60}.ws-sa__r5{background:#0b6e4f;box-shadow:0 0 0 2px #f39c12}" +
    ".ws-sa__d{display:block;font-size:.8em;margin-top:4px;color:#3d5a53}" +
    ".ws-sa__w{display:block;font-size:.8em;margin-top:4px;font-weight:700;color:#0b6e4f}" +
    ".ws-sa__row{cursor:pointer}.ws-sa__row:hover td,.ws-sa tbody tr.ws-sa__row:hover th{background:#f4f7f5}.ws-sa__tog{background:none;border:0;padding:0 6px 0 0;font:inherit;color:#3d5a53;cursor:pointer}.ws-sa__tog::before{content:\"\\25B8\";display:inline-block;transition:transform .15s}.ws-sa__tog[aria-expanded=\"true\"]::before{transform:rotate(90deg)}.ws-sa__tog:focus-visible{outline:2px solid #123d35;outline-offset:2px;border-radius:4px}.ws-sa tbody tr.ws-sa__row.is-open th,.ws-sa__row.is-open td{border-bottom:0;background:#f4f7f5}.ws-sa tbody tr.ws-sa__det th,.ws-sa__det td{background:#f4f7f5;padding-top:0}.ws-sa__det th{font-weight:400;font-size:.85em;color:#3d5a53}" +
    ".ws-sa__legend,.ws-sa__meta{font-size:.85em;color:#3d5a53;line-height:1.6}" +
    ".ws-sa__item{display:inline-block;margin:0 12px 6px 0}" +
    ".ws-sa__legend .ws-sa__r{min-width:1.6em;padding:2px 4px}" +
    ".ws-sa tbody th a{color:inherit}" +
    "@media (max-width:600px){.ws-sa th,.ws-sa td{padding:8px 6px;font-size:.9em}}";

  var LABELS = { 1: "niet surfbaar", 2: "matig", 3: "surfbaar", 4: "goed", 5: "epic" };
  var WIND = { offshore: "aflandig", side: "zijwind", "side-onshore": "schuin aanlandig", onshore: "aanlandig" };
  var PAGES = {
    domburg: "/surfspots/zeeland/domburg", "hoek-van-holland": "/surfspots/zuid-holland/hoek-van-holland",
    maasvlakte: "/surfspots/zuid-holland/maasvlakte", scheveningen: "/surfspots/zuid-holland/scheveningen-noord",
    noordwijk: "/surfspots/zuid-holland/noordwijk", zandvoort: "/surfspots/noord-holland/zandvoort",
    "wijk-aan-zee": "/surfspots/noord-holland/wijk-aan-zee"
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function nl(n) { return String(n).replace(".", ","); }
  function dateLabel(d) {
    var p = d.date.split("-");
    return d.name + " " + Number(p[2]) + "-" + Number(p[1]);
  }

  function render(box, data) {
    box.textContent = "";
    if (!document.getElementById("ws-sa-style")) {
      var st = el("style", null, CSS);
      st.id = "ws-sa-style";
      document.head.appendChild(st);
    }
    var wrap = el("section", "ws-sa");
    wrap.setAttribute("aria-labelledby", "ws-sa-title");
    var h = el("h2", null, "Surfalert: waar en wanneer staat het?");
    h.id = "ws-sa-title";
    wrap.appendChild(h);
    wrap.appendChild(el("p", "ws-sa__intro",
      "Onze eigen surfverwachting voor de komende dagen. Per spot zie je de rating (1 tot 5) van het beste uur met daglicht, " +
      "berekend uit drie golfmodellen (ECMWF WAM, DWD EWAM en Météo-France), windverwachtingen van KNMI HARMONIE en ECMWF IFS en metingen van de boeien van Rijkswaterstaat. " +
      "Een groen tijdvak betekent een surfvenster van minstens twee uur met een 4 of 5."));

    var scroll = el("div", "ws-sa__scroll");
    scroll.tabIndex = 0;
    scroll.setAttribute("aria-label", "Surfalert per spot, horizontaal scrollbaar");
    var t = el("table");
    t.appendChild(el("caption", null, "Rating van het beste daglichtuur per spot en dag"));
    var thead = el("thead"), hr = el("tr");
    hr.appendChild(el("th", null, "Spot"));
    data.days.forEach(function (d) { var th = el("th", null, dateLabel(d)); th.scope = "col"; hr.appendChild(th); });
    thead.appendChild(hr);
    t.appendChild(thead);
    var tb = el("tbody");
    data.spots.forEach(function (s) {
      var id = "ws-sa-det-" + String(s.id || s.name).toLowerCase().replace(/[^a-z0-9-]/g, "");
      var tr = el("tr", "ws-sa__row"), th = el("th"), tog = el("button", "ws-sa__tog");
      tog.type = "button";
      tog.setAttribute("aria-expanded", "false");
      tog.setAttribute("aria-controls", id);
      tog.setAttribute("aria-label", "Details " + s.name);
      th.scope = "row";
      th.appendChild(tog);
      if (PAGES[s.id]) { var a = el("a", null, s.name); a.href = PAGES[s.id]; th.appendChild(a); } else th.appendChild(document.createTextNode(s.name));
      tr.appendChild(th);
      var det = el("tr", "ws-sa__det"), dth = el("th", null, "Golven, wind en tijd");
      det.id = id;
      det.hidden = true;
      dth.scope = "row";
      det.appendChild(dth);
      var byDate = {};
      s.days.forEach(function (e) { byDate[e.date] = e; });
      data.days.forEach(function (d) {
        var td = el("td"), dd = el("td"), e = byDate[d.date];
        det.appendChild(dd);
        if (!e) { td.textContent = "–"; tr.appendChild(td); return; }
        var r = Math.max(1, Math.min(5, Number(e.rating) || 1));
        var badge = el("span", "ws-sa__r ws-sa__r" + r, r + (e.sure ? "" : "*"));
        badge.title = LABELS[r];
        td.appendChild(badge);
        dd.appendChild(el("span", "ws-sa__d", nl(e.hs) + " m · " + Math.round(e.t) + " s · " + e.swell));
        dd.appendChild(el("span", "ws-sa__d", "wind " + e.wind + " " + e.wind_kmh + " km/u"));
        if (WIND[e.wind_class]) dd.appendChild(el("span", "ws-sa__d", WIND[e.wind_class]));
        dd.appendChild(el("span", "ws-sa__d", "rond " + e.time));
        if (e.window) dd.appendChild(el("span", "ws-sa__w", e.window + " uur"));
        td.title = s.name + " " + dateLabel(d) + ": " + r + "/5 (" + LABELS[r] + "), " + nl(e.hs) + " m, " +
          Math.round(e.t) + " s uit " + e.swell + ", wind " + e.wind + " " + e.wind_kmh + " km/u " + (WIND[e.wind_class] || "");
        tr.appendChild(td);
      });
      tb.appendChild(tr);
      tb.appendChild(det);
    });
    t.appendChild(tb);
    scroll.appendChild(t);
    wrap.appendChild(scroll);

    var lg = el("p", "ws-sa__legend");
    [1, 2, 3, 4, 5].forEach(function (r) {
      var sp = el("span", "ws-sa__item");
      sp.appendChild(el("span", "ws-sa__r ws-sa__r" + r, String(r)));
      sp.appendChild(document.createTextNode(" " + LABELS[r]));
      lg.appendChild(sp);
    });
    lg.appendChild(document.createTextNode(" · tik op een spot voor golven, wind en tijd · * = niet alle drie golfmodellen rekenen zo ver vooruit, dus minder zeker · wind: aflandig is het best, aanlandig het slechtst"));
    wrap.appendChild(lg);

    var g = new Date(data.generated);
    var stamp = isNaN(g) ? data.generated : g.toLocaleString("nl-NL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    wrap.appendChild(el("p", "ws-sa__meta", "Bijgewerkt: " + stamp + ". Bron: " + (data.source || "WannaSurf") +
      ". Een verwachting blijft een verwachting: check altijd de webcam en de zee zelf."));
    box.appendChild(wrap);
    (function(root){root.addEventListener('click',function(ev){var row=ev.target.closest('.ws-sa__row');if(!row||ev.target.closest('a'))return;var btn=row.querySelector('.ws-sa__tog');if(!btn)return;var open=btn.getAttribute('aria-expanded')!=='true';root.querySelectorAll('.ws-sa__tog[aria-expanded="true"]').forEach(function(b){b.setAttribute('aria-expanded','false');document.getElementById(b.getAttribute('aria-controls')).hidden=true;b.closest('tr').classList.remove('is-open');});if(open){btn.setAttribute('aria-expanded','true');document.getElementById(btn.getAttribute('aria-controls')).hidden=false;row.classList.add('is-open');}});})(wrap);
  }

  function start() {
    var box = document.getElementById("ws-surfalert");
    if (!box) return;
    if (box.querySelector(".ws-sa")) return; // de server (voorspellingen.php) heeft de tabel al in de HTML gezet
    var src = box.getAttribute("data-src") || base + "surfalert.json";
    fetch(src, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) { render(box, data); })
      .catch(function () { box.textContent = ""; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
