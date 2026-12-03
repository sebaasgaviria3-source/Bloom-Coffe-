/* Bloom Coffee · main.js (IIFE, sin módulos) */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  function safe(fn, name) {
    try { fn(); } catch (e) { if (window.console) console.warn("[bloom] " + name + " falló:", e); }
  }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- Flores de línea (SVG dibujadas a mano) ---------- */
  function daisyPetals(cx, cy, n, r0, r1) {
    var d = "";
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n - Math.PI / 2;
      var p = function (r, da) { return (cx + r * Math.cos(a + da)).toFixed(1) + " " + (cy + r * Math.sin(a + da)).toFixed(1); };
      d += "M" + p(r0, -0.2) + " Q" + p(r1 + 2, -0.24) + " " + p(r1, 0) + " Q" + p(r1 + 2, 0.24) + " " + p(r0, 0.2) + " ";
    }
    return d;
  }

  var FLOWERS = {
    rose: { vb: "0 0 120 160", paths: [
      "M60 30c-5-1-9 3-7 7s9 3 10-2c1-6-6-10-12-8-8 3-10 13-5 19 6 7 19 6 24-2 5-9 1-20-8-24",
      "M44 34c-10 4-14 18-8 28 6 9 20 12 30 7",
      "M76 30c8 5 11 16 7 26-3 8-10 13-18 13",
      "M38 52c4 14 14 22 24 22s18-7 22-20",
      "M61 74c-1 18 2 38-1 82",
      "M60 108c-10-10-24-10-32-2 10 8 24 9 32 2",
      "M57 107c-8-3-16-3-24-1",
      "M61 128c8-10 22-12 31-5-9 9-22 11-31 5"
    ]},
    daisy: { vb: "0 0 120 160", paths: [
      "M53 46a7 7 0 1 0 14 0a7 7 0 1 0-14 0",
      daisyPetals(60, 46, 10, 9, 31),
      "M60 77c3 28-4 50 0 80",
      "M60 112c10-12 24-12 30-6-8 8-20 10-30 6"
    ]},
    sprig: { vb: "0 0 120 160", paths: [
      "M60 156C58 120 66 80 54 20",
      "M58 130c-12-4-20-14-20-24 10 2 18 12 20 24",
      "M60 112c12-6 22-16 22-26-10 2-20 12-22 26",
      "M59 92c-12-4-18-14-18-24 9 2 16 11 18 24",
      "M60 74c10-6 18-14 18-24-9 2-16 10-18 24",
      "M57 54c-9-4-14-12-14-20 8 2 13 9 14 20",
      "M50 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0"
    ]},
    heart: { vb: "0 0 120 100", paths: [
      "M60 82C46 72 34 64 34 52c0-8 6-13 13-13 6 0 10 4 13 9 3-5 7-9 13-9 7 0 13 5 13 13 0 12-12 20-26 30",
      "M88 34c4-8 14-10 18-4",
      "M22 40c-6-4-8-12-2-16"
    ]}
  };

  function mountFlowers() {
    $all("[data-flower]").forEach(function (el) {
      if (el.children.length > 0) return;
      var f = FLOWERS[el.getAttribute("data-flower")];
      if (!f) return;
      var svg = '<svg viewBox="' + f.vb + '" focusable="false" aria-hidden="true">';
      f.paths.forEach(function (d) { svg += '<path d="' + d + '"/>'; });
      el.innerHTML = svg + "</svg>";
    });
  }

  function prepDraw(el) {
    var paths = $all("path", el);
    paths.forEach(function (p) {
      var len = 400;
      try { len = Math.ceil(p.getTotalLength()) + 2; } catch (e) {}
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      p.__len = len;
    });
    return paths;
  }

  function animateFlowers() {
    var flowers = $all("[data-flower]").filter(function (el) { return !el.closest(".menu"); });
    if (!hasGsap) return; // sin GSAP se ven dibujadas, sin animación
    flowers.forEach(function (el) {
      var paths = prepDraw(el);
      var inHero = !!el.closest(".hero");
      var draw = function () {
        gsap.to(paths, { strokeDashoffset: 0, duration: 1.8, stagger: 0.16, ease: "power2.out", delay: inHero ? 0.5 : 0 });
      };
      if (inHero) draw();
      else ScrollTrigger.create({ trigger: el, start: "top 92%", once: true, onEnter: draw });
      if (!reduce) {
        gsap.fromTo(el, { rotation: -5 }, {
          rotation: 5, ease: "none",
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 1.2 }
        });
      }
    });
    // Safety: si algo no dispara, a los 6 s todo queda dibujado
    setTimeout(function () {
      $all("[data-flower] path").forEach(function (p) {
        if (p.closest(".menu")) return;
        var off = parseFloat(getComputedStyle(p).strokeDashoffset) || 0;
        if (off > 0 && p.getBoundingClientRect().top < window.innerHeight) p.style.strokeDashoffset = 0;
      });
    }, 6000);
  }

  function drawMenuFlowers() {
    if (!hasGsap) return;
    $all(".menu [data-flower]").forEach(function (el) {
      var paths = prepDraw(el);
      gsap.to(paths, { strokeDashoffset: 0, duration: 1.4, stagger: 0.12, ease: "power2.out", delay: 0.25 });
    });
  }

  /* ---------- Revelado de textos ---------- */
  function initReveal() {
    var items = $all(".reveal");
    if (!("IntersectionObserver" in window)) { items.forEach(function (el) { el.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });
    setTimeout(function () { items.forEach(function (el) { el.classList.add("is-in"); }); }, 6000);
  }

  /* ---------- Cabecera ---------- */
  function initTopbar() {
    var bar = document.getElementById("topbar");
    var hero = document.querySelector(".hero");
    if (!bar || !hero) return;
    var tick = false;
    function update() {
      tick = false;
      var limit = hero.offsetHeight * 0.8;
      bar.classList.toggle("is-scrolled", window.scrollY > limit);
    }
    window.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- Menú ---------- */
  function initMenu() {
    var btn = document.getElementById("burger");
    var menu = document.getElementById("menu");
    if (!btn || !menu) return;
    var drawn = false;
    function set(open) {
      menu.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      document.body.style.overflow = open ? "hidden" : "";
      if (open && !drawn) { drawn = true; drawMenuFlowers(); }
      if (open) { var first = menu.querySelector("a"); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 350); }
    }
    btn.addEventListener("click", function () { set(!menu.classList.contains("is-open")); });
    $all("a", menu).forEach(function (a) { a.addEventListener("click", function () { set(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("is-open")) { set(false); btn.focus(); }
    });
  }

  /* ---------- Portada ---------- */
  function initHero() {
    if (!hasGsap) return;
    var tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".hero__img", { scale: 1.1, duration: 1.8, ease: "power2.out" })
      .from(".hero__cta > *", { y: 24, opacity: 0, duration: 0.9, stagger: 0.12 }, 0.5);
    if (!reduce) {
      gsap.to(".hero__img", {
        yPercent: 8, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
      });
    }
  }

  /* ---------- Carrusel a pantalla completa ---------- */
  function initGallery() {
    var slides = $all(".slide");
    slides.forEach(function (s) {
      if (!s.querySelector(".slide__shade")) {
        var sh = document.createElement("span");
        sh.className = "slide__shade";
        s.appendChild(sh);
      }
    });
    if (!hasGsap || reduce) return;
    slides.forEach(function (slide, i) {
      var img = slide.querySelector("img");
      // al entrar: la foto sube un poco más despacio que la página (profundidad)
      gsap.fromTo(img, { yPercent: -10 }, {
        yPercent: 0, ease: "none",
        scrollTrigger: { trigger: slide, start: "top bottom", end: "top top", scrub: true }
      });
      // al ser tapada por la siguiente: se aleja y se oscurece un poco
      var next = slides[i + 1];
      if (next) {
        gsap.to(slide, {
          scale: 0.94, ease: "none",
          scrollTrigger: { trigger: next, start: "top bottom", end: "top top", scrub: true }
        });
        gsap.to(slide.querySelector(".slide__shade"), {
          opacity: 0.55, ease: "none",
          scrollTrigger: { trigger: next, start: "top bottom", end: "top top", scrub: true }
        });
      }
      gsap.from(slide.querySelector("figcaption"), {
        y: 30, opacity: 0, duration: 0.9, ease: "power3.out",
        scrollTrigger: { trigger: slide, start: "top 45%", toggleActions: "play none none reverse" }
      });
    });
  }

  /* ---------- Parallax de fotos grandes ---------- */
  function initParallax() {
    if (!hasGsap || reduce) return;
    [".mood__media", ".finale__media"].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      gsap.fromTo(el, { yPercent: -5 }, {
        yPercent: 5, ease: "none",
        scrollTrigger: { trigger: el.parentNode, start: "top bottom", end: "bottom top", scrub: true }
      });
    });
    var arch = document.querySelector(".arch img");
    if (arch) {
      gsap.fromTo(arch, { scale: 1.15 }, {
        scale: 1, ease: "none",
        scrollTrigger: { trigger: ".arch", start: "top bottom", end: "bottom 40%", scrub: true }
      });
    }
  }

  function boot() {
    if (hasGsap) gsap.registerPlugin(ScrollTrigger);
    safe(mountFlowers, "flores");
    safe(initReveal, "reveal");
    safe(initTopbar, "cabecera");
    safe(initMenu, "menú");
    safe(initHero, "portada");
    safe(initGallery, "carrusel");
    safe(initParallax, "parallax");
    safe(animateFlowers, "animación flores");
    if (hasGsap) window.addEventListener("load", function () { ScrollTrigger.refresh(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
