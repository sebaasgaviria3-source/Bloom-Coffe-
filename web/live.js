/* =========================================================
   Bloom · datos en directo desde el panel
   La web funciona sin esto (con lo escrito en el HTML).
   Si config.js tiene los datos de Supabase, se actualizan:
   horario, abierto/cerrado, aviso, contacto, carta PDF y galería.
   ========================================================= */
(function () {
  "use strict";
  var cfg = window.BLOOM_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return;

  var DAYS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var hm = function (t) { return t ? t.replace(/^0/, "") : ""; };

  window.bloomLive = fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/public_site", {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json", apikey: cfg.supabaseAnonKey },
      // Las claves antiguas "anon" son JWT y van también como Bearer; las nuevas "publishable" no.
      /^eyJ/.test(cfg.supabaseAnonKey) ? { Authorization: "Bearer " + cfg.supabaseAnonKey } : {}),
    body: JSON.stringify({ p_slug: cfg.businessSlug || "bloom" })
  })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (d) {
      if (!d) return null;
      var run = function () {
        [banner, hours, contact, pdf, gallery, menuLink].forEach(function (fn) {
          try { fn(d); } catch (e) { console.warn("[Bloom] " + fn.name, e); }
        });
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
      return d;
    })
    .catch(function (e) { console.warn("[Bloom] Datos en directo no disponibles:", e.message); return null; });

  // ---------- Aviso (banner) ----------
  function banner(d) {
    if (!d.banner || document.querySelector(".notice")) return;
    var el = document.createElement("div");
    el.className = "notice";
    el.setAttribute("role", "status");
    el.innerHTML = "<span>" + esc(d.banner) + '</span><button type="button" aria-label="Cerrar aviso">✕</button>';
    el.querySelector("button").addEventListener("click", function () { el.remove(); });
    document.body.appendChild(el);
  }

  // ---------- Horario y estado de hoy ----------
  function hours(d) {
    var box = document.querySelector("#abierto .hours");
    if (!box || !d.hours || !d.hours.length) return;
    var byDay = {};
    d.hours.forEach(function (h) {
      byDay[h.weekday] = byDay[h.weekday] || [];
      if (!h.closed) byDay[h.weekday].push(hm(h.opens) + " a " + hm(h.closes));
    });
    var rows = [];
    for (var i = 1; i <= 7; i++) {
      var txt = (byDay[i] && byDay[i].length) ? byDay[i].join(" y ") : "cerrado";
      var last = rows[rows.length - 1];
      if (last && last.txt === txt) last.to = i; else rows.push({ from: i, to: i, txt: txt });
    }
    var label = function (r) {
      if (r.from === r.to) return DAYS[r.from];
      return DAYS[r.from] + (r.to - r.from === 1 ? " y " : " a ") + DAYS[r.to].toLowerCase();
    };
    var stateTxt = { open: "Abierto ahora", closed: "Cerrado ahora", early_close: "Hoy cerramos antes" }[d.status] || "";
    var exc = (d.exceptions || []).slice(0, 4).map(function (x) {
      var day = new Date(x.day + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
      return '<span class="hours__exc">' + esc(day.charAt(0).toUpperCase() + day.slice(1)) + ": " +
        (x.closed ? "cerrado" : esc(hm(x.opens) + " a " + hm(x.closes))) + (x.note ? " · " + esc(x.note) : "") + "</span>";
    }).join("");

    box.innerHTML =
      (stateTxt ? '<span class="hours__now hours__now--' + d.status + '">' + stateTxt + (d.status_note ? " · " + esc(d.status_note) : "") + "</span>" : "") +
      (d.info.hours_label ? '<span class="hours__label">' + esc(d.info.hours_label) + "</span>" : "") +
      rows.map(function (r) { return '<span class="hours__row"><b>' + label(r) + "</b> " + esc(r.txt) + "</span>"; }).join("") +
      (d.info.hours_note ? '<span class="hours__note">' + esc(d.info.hours_note) + "</span>" : "") +
      exc;
  }

  // ---------- Contacto ----------
  function contact(d) {
    var i = d.info || {};
    var sec = document.getElementById("abierto");
    if (i.phone) {
      var tel = "tel:" + i.phone.replace(/[^\d+]/g, "");
      document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
        a.href = tel;
        if (sec && sec.contains(a) && !a.classList.contains("btn")) a.textContent = i.phone;
      });
    }
    if (i.whatsapp) document.querySelectorAll('a[href^="https://wa.me/"]').forEach(function (a) { a.href = "https://wa.me/" + i.whatsapp; });
    if (i.email) document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) { a.href = "mailto:" + i.email; if (sec && sec.contains(a)) a.textContent = i.email; });
    if (i.address && sec) {
      var first = sec.querySelector(".info li span");
      if (first) first.innerHTML = esc(i.address).replace(/\n/g, "<br>");
    }
    if (i.instagram) document.querySelectorAll('a[href*="instagram.com/"]').forEach(function (a) { a.href = "https://www.instagram.com/" + encodeURIComponent(i.instagram) + "/"; });
  }

  // ---------- Carta en PDF: siempre la última ----------
  function pdf(d) {
    var url = d.info && d.info.menu_pdf_url;
    if (!url) return;
    document.querySelectorAll('a[href$=".pdf"]').forEach(function (a) { a.href = url; });
  }

  // ---------- Enlace a la carta online (carta.html) ----------
  function menuLink(d) {
    var btn = document.querySelector("#carta .btn");
    if (!btn || !(d.menu || []).length || document.querySelector(".menu-cta__online")) return;
    var a = document.createElement("a");
    a.className = "menu-cta__online";
    a.href = "carta.html";
    a.textContent = "o mírala online, con alérgenos";
    btn.insertAdjacentElement("afterend", a);
  }

  // ---------- Galería: fotos marcadas "Galería" en el panel ----------
  function gallery(d) {
    var photos = (d.photos || []).filter(function (p) { return p.placements.indexOf("galeria") !== -1; });
    var sec = document.getElementById("galeria");
    if (!photos.length || !sec) return;
    sec.innerHTML = photos.map(function (p, i) {
      var n = (i + 1 < 10 ? "0" : "") + (i + 1);
      return '<figure class="slide"><img src="' + esc(p.url) + '" ' +
        (p.width ? 'width="' + p.width + '" height="' + p.height + '" ' : "") +
        'loading="lazy" decoding="async" alt="' + esc(p.alt || p.description) + '">' +
        '<figcaption><span class="slide__n">' + n + "</span> " + esc(p.description) + "</figcaption></figure>";
    }).join("");
    if (window.gsap && window.ScrollTrigger && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sec.querySelectorAll(".slide").forEach(function (fig, i) {
        gsap.from(fig, { xPercent: i % 2 === 0 ? -100 : 100, opacity: 0, duration: 1.1, ease: "power3.out",
          scrollTrigger: { trigger: fig, start: "top 88%", once: true } });
      });
      ScrollTrigger.refresh();
    }
  }
})();
