/* =========================================================
   Bloom · Panel de administración (fase 1)
   Vanilla JS + Supabase. Sin compilación: se sube tal cual.
   ========================================================= */
(function () {
  "use strict";

  // ---------- Constantes ----------
  const ROLES = { owner: "Propietario", manager: "Encargado", staff: "Empleado" };
  const TAGS = { recomendado: "Recomendado", novedad: "Novedad", vegetariano: "Vegetariano", sin_gluten: "Sin gluten", vegano: "Vegano" };
  const ALLERGENS = {
    gluten: "Gluten", crustaceos: "Crustáceos", huevos: "Huevos", pescado: "Pescado", cacahuetes: "Cacahuetes",
    soja: "Soja", lacteos: "Lácteos", frutos_cascara: "Frutos de cáscara", apio: "Apio", mostaza: "Mostaza",
    sesamo: "Sésamo", sulfitos: "Sulfitos", altramuces: "Altramuces", moluscos: "Moluscos"
  };
  const PLACEMENTS = { inicio: "Inicio", historia: "Nuestra historia", galeria: "Galería", ven: "Ven a vernos" };
  const DAYS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const ENTITIES = {
    products: "producto", categories: "categoría", photos: "foto", business_info: "datos del negocio",
    opening_hours: "horario", hours_exceptions: "excepción de horario", memberships: "equipo", businesses: "negocio"
  };
  const FIELDS = {
    name: "nombre", description: "descripción", price: "precio", active: "activo", sold_out_on: "agotado",
    position: "orden", visible: "visible", tags: "etiquetas", allergens: "alérgenos", category_id: "categoría",
    photo_url: "foto", internal_notes: "notas internas", status: "estado", status_note: "nota de estado",
    banner_text: "aviso", banner_start: "inicio del aviso", banner_end: "fin del aviso", opens: "abre", closes: "cierra",
    closed: "cerrado", placements: "dónde sale", alt: "texto alternativo", role: "rol", display_name: "nombre",
    address: "dirección", phone: "teléfono", email: "email", instagram: "Instagram", whatsapp: "WhatsApp",
    menu_pdf_url: "carta PDF", hours_label: "título del horario", hours_note: "nota del horario", note: "nota",
    day: "fecha", available_from: "disponible desde", available_to: "disponible hasta", allergens_reviewed: "alérgenos revisados",
    map_query: "mapa", logo_url: "logo", status_date: "fecha del estado"
  };
  const PRODUCT_FILTERS = {
    todos: "Todos", activos: "Activos", desactivados: "Desactivados", agotados: "Agotados hoy",
    sin_precio: "Sin precio", sin_foto: "Sin foto", sin_alergenos: "Sin alérgenos revisados", recomendados: "Recomendados"
  };

  // ---------- Estado ----------
  const cfg = window.BLOOM_CONFIG || {};
  const S = {
    sb: null, session: null, user: null,
    memberships: [], biz: null, role: null, me: null,
    cache: {}, productFilter: "todos", productSearch: "", recovery: false
  };
  const app = document.getElementById("app");
  const sheet = document.getElementById("sheet");

  // ---------- Utilidades ----------
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const euro = (n) => n == null ? "" : Number(n).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
  const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  const fmtDate = (iso) => iso ? new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "";
  const fmtDateTime = (iso) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const isEditor = () => S.role === "owner" || S.role === "manager";
  const isOwner = () => S.role === "owner";
  const soldOut = (p) => p.sold_out_on === todayISO();
  const timeShort = (t) => t ? String(t).slice(0, 5) : "";

  function relTime(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "hace un momento";
    if (s < 3600) return "hace " + Math.round(s / 60) + " min";
    if (s < 86400) return "hace " + Math.round(s / 3600) + " h";
    return fmtDateTime(iso);
  }

  function toast(msg, opts) {
    opts = opts || {};
    const el = document.createElement("div");
    el.className = "toast" + (opts.error ? " toast--mal" : "");
    el.innerHTML = "<span>" + esc(msg) + "</span>" + (opts.undo ? '<button type="button">Deshacer</button>' : "");
    document.getElementById("toasts").appendChild(el);
    let done = false;
    const close = () => { if (!done) { done = true; el.remove(); } };
    if (opts.undo) $("button", el).addEventListener("click", () => { close(); opts.undo(); });
    setTimeout(close, opts.undo ? 7000 : (opts.error ? 6000 : 3000));
  }

  function friendlyError(err) {
    const m = (err && (err.message || err.error_description)) || String(err);
    if (/Invalid login credentials/i.test(m)) return "Email o contraseña incorrectos.";
    if (/Email not confirmed/i.test(m)) return "Confirma primero tu email (revisa tu bandeja).";
    if (/rate limit|too many/i.test(m)) return "Demasiados intentos. Espera unos minutos.";
    if (/row-level security|Sin permiso|permission denied/i.test(m)) return "No tienes permiso para hacer esto.";
    if (/Failed to fetch|NetworkError/i.test(m)) return "Sin conexión. Revisa internet e inténtalo de nuevo.";
    if (/duplicate key/i.test(m)) return "Ya existe uno con ese nombre.";
    if (/price_check/i.test(m)) return "El precio debe ser mayor que 0, o déjalo vacío.";
    return m;
  }
  function fail(err) { console.error(err); toast(friendlyError(err), { error: true }); }

  async function q(promise) {
    const { data, error } = await promise;
    if (error) throw error;
    return data;
  }

  // Confirmación propia (sin diálogos nativos del navegador)
  function confirmBox(title, text, okLabel, danger) {
    return new Promise((resolve) => {
      openSheet(
        '<div class="sheet__head"><h2 id="sheet-title">' + esc(title) + "</h2></div>" +
        "<p>" + esc(text) + "</p>" +
        '<div class="form-actions"><button type="button" class="btn btn--ghost" data-no>Cancelar</button>' +
        '<button type="button" class="btn ' + (danger ? "btn--danger" : "") + '" data-yes>' + esc(okLabel || "Aceptar") + "</button></div>"
      );
      const finish = (v) => { closeSheet(); resolve(v); };
      $("[data-yes]", sheet).addEventListener("click", () => finish(true));
      $("[data-no]", sheet).addEventListener("click", () => finish(false));
      sheet.addEventListener("cancel", () => resolve(false), { once: true });
    });
  }

  function openSheet(html) {
    sheet.innerHTML = '<div class="sheet__inner">' + html + "</div>";
    if (!sheet.open) sheet.showModal();
    const first = $("input, select, textarea, button", sheet);
    if (first && first.tagName !== "BUTTON") first.focus();
  }
  function closeSheet() { if (sheet.open) sheet.close(); sheet.innerHTML = ""; }
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });

  // Comprime una imagen en el navegador: máx. 1600 px, WebP.
  function compressImage(file, maxSide) {
    maxSide = maxSide || 1600;
    return new Promise((resolve, reject) => {
      if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
        return reject(new Error("Formato no válido. Usa una foto JPG, PNG o WebP."));
      }
      if (file.size > 25 * 1024 * 1024) return reject(new Error("La foto pesa más de 25 MB."));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob((b) => b ? resolve({ blob: b, width: w, height: h, type: b.type }) : reject(new Error("No se pudo procesar la foto.")), "image/webp", 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No se pudo leer la foto.")); };
      img.src = url;
    });
  }

  async function uploadFile(folder, blob, ext, contentType) {
    const path = S.biz.id + "/" + folder + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    await q(S.sb.storage.from("media").upload(path, blob, { contentType: contentType, cacheControl: "31536000", upsert: false }));
    const { data } = S.sb.storage.from("media").getPublicUrl(path);
    return { path: path, url: data.publicUrl };
  }

  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- Datos ----------
  const db = {
    categories: () => q(S.sb.from("categories").select("*").eq("business_id", S.biz.id).order("position").order("name")),
    products: () => q(S.sb.from("products").select("*").eq("business_id", S.biz.id).order("position").order("name")),
    photos: () => q(S.sb.from("photos").select("*").eq("business_id", S.biz.id).order("position")),
    info: () => q(S.sb.from("business_info").select("*").eq("business_id", S.biz.id).maybeSingle()),
    hours: () => q(S.sb.from("opening_hours").select("*").eq("business_id", S.biz.id).order("weekday").order("opens")),
    exceptions: () => q(S.sb.from("hours_exceptions").select("*").eq("business_id", S.biz.id).gte("day", todayISO()).order("day")),
    activity: (limit, before) => {
      let r = S.sb.from("activity_log").select("*").eq("business_id", S.biz.id).order("id", { ascending: false }).limit(limit || 10);
      if (before) r = r.lt("id", before);
      return q(r);
    },
    members: () => q(S.sb.from("memberships").select("*").eq("business_id", S.biz.id).order("created_at"))
  };

  // =========================================================
  // ARRANQUE Y SESIÓN
  // =========================================================
  async function boot() {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
      app.innerHTML =
        '<div class="auth"><div class="auth__card"><h1>Falta conectar la base de datos</h1>' +
        '<p>Abre <b>config.js</b> (en la carpeta principal de la web) y pega la <b>Project URL</b> y la clave <b>anon public</b> de Supabase. ' +
        "Los pasos están en <b>supabase/LEEME.md</b>.</p></div></div>";
      return;
    }
    if (localStorage.getItem("bloom.letra") === "grande") document.documentElement.classList.add("letra-grande");
    S.sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    S.sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") { S.recovery = true; S.session = session; renderNewPassword(); return; }
      if (event === "SIGNED_OUT") { S.session = null; S.biz = null; renderLogin(); }
      if (event === "TOKEN_REFRESHED") S.session = session;
    });
    const { data } = await S.sb.auth.getSession();
    S.session = data.session;
    if (S.recovery) return;
    if (!S.session) return renderLogin();
    await enter();
  }

  async function enter() {
    S.user = S.session.user;
    try {
      S.memberships = await q(S.sb.from("memberships").select("id, role, display_name, business_id, businesses(id, slug, name, plan)").eq("user_id", S.user.id));
    } catch (e) { return fail(e); }
    if (!S.memberships.length) {
      app.innerHTML = '<div class="auth"><div class="auth__card"><h1>Sin negocio asignado</h1>' +
        "<p>Tu cuenta (" + esc(S.user.email) + ") todavía no está dada de alta en ningún negocio. Pide al propietario que te añada.</p>" +
        '<button class="btn btn--block" id="out">Salir</button></div></div>';
      $("#out").onclick = () => S.sb.auth.signOut();
      return;
    }
    const saved = localStorage.getItem("bloom.biz");
    const m = S.memberships.find((x) => x.business_id === saved) ||
              S.memberships.find((x) => x.businesses && x.businesses.slug === cfg.businessSlug) || S.memberships[0];
    selectBusiness(m);
    renderShell();
    route();
  }

  function selectBusiness(m) {
    S.biz = m.businesses; S.role = m.role; S.me = m;
    S.cache = {};
    localStorage.setItem("bloom.biz", m.business_id);
  }

  function renderLogin(msg) {
    closeSheet();
    app.innerHTML =
      '<div class="auth"><form class="auth__card stack" id="login" novalidate>' +
      '<img class="auth__logo" src="../assets/img/logo-bloom.webp" alt="Bloom Coffee">' +
      '<h1>Panel de Bloom</h1><p class="sub">Entra con tu email y contraseña</p>' +
      (msg ? '<div class="alert alert--info">' + esc(msg) + "</div>" : "") +
      '<label class="field"><span>Email</span><input type="email" name="email" autocomplete="username" required></label>' +
      '<label class="field"><span>Contraseña</span><input type="password" name="password" autocomplete="current-password" required></label>' +
      '<p class="form-error" id="err" role="alert"></p>' +
      '<button class="btn btn--block" type="submit">Entrar</button>' +
      '<button class="linkbtn" type="button" id="forgot">¿Has olvidado tu contraseña?</button>' +
      "</form></div>";
    const f = $("#login");
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("button[type=submit]", f); btn.disabled = true; $("#err").textContent = "";
      const { data, error } = await S.sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      btn.disabled = false;
      if (error) { $("#err").textContent = friendlyError(error); return; }
      S.session = data.session;
      await enter();
    });
    $("#forgot").addEventListener("click", async () => {
      const email = f.email.value.trim();
      if (!email) { $("#err").textContent = "Escribe tu email arriba y vuelve a pulsar."; f.email.focus(); return; }
      const { error } = await S.sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] });
      if (error) { $("#err").textContent = friendlyError(error); return; }
      renderLogin("Si ese email tiene cuenta, te hemos enviado un enlace para crear una contraseña nueva.");
    });
  }

  function renderNewPassword() {
    app.innerHTML =
      '<div class="auth"><form class="auth__card stack" id="np">' +
      '<h1>Nueva contraseña</h1><p class="sub">Mínimo 10 caracteres</p>' +
      '<label class="field"><span>Contraseña nueva</span><input type="password" name="p1" minlength="10" autocomplete="new-password" required></label>' +
      '<label class="field"><span>Repítela</span><input type="password" name="p2" minlength="10" autocomplete="new-password" required></label>' +
      '<p class="form-error" id="err" role="alert"></p><button class="btn btn--block">Guardar</button></form></div>';
    $("#np").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.p1.value.length < 10) { $("#err").textContent = "Debe tener al menos 10 caracteres."; return; }
      if (f.p1.value !== f.p2.value) { $("#err").textContent = "Las dos contraseñas no coinciden."; return; }
      const { error } = await S.sb.auth.updateUser({ password: f.p1.value });
      if (error) { $("#err").textContent = friendlyError(error); return; }
      S.recovery = false;
      history.replaceState(null, "", location.pathname + "#inicio");
      toast("Contraseña cambiada");
      const { data } = await S.sb.auth.getSession(); S.session = data.session;
      await enter();
    });
  }

  // =========================================================
  // ESTRUCTURA Y RUTAS
  // =========================================================
  const PAGES = [
    { id: "inicio", label: "Inicio", roles: ["owner", "manager", "staff"], render: pageHome },
    { id: "productos", label: "Productos", roles: ["owner", "manager", "staff"], render: pageProducts },
    { id: "categorias", label: "Categorías", roles: ["owner", "manager"], render: pageCategories },
    { id: "fotos", label: "Fotos", roles: ["owner", "manager"], render: pagePhotos },
    { id: "negocio", label: "Negocio", roles: ["owner", "manager"], render: pageBusiness },
    { id: "actividad", label: "Actividad", roles: ["owner", "manager"], render: pageActivity },
    { id: "equipo", label: "Equipo", roles: ["owner", "manager"], render: pageTeam }
  ];

  function renderShell() {
    const multi = S.memberships.length > 1;
    app.innerHTML =
      '<header class="top"><div class="top__bar">' +
      '<div class="top__name">' + esc(S.biz.name) + "<small>" + esc(S.me.display_name || S.user.email) + " · " + ROLES[S.role] + "</small></div>" +
      (multi ? '<label class="sr-only" for="bizsel">Negocio</label><select id="bizsel">' +
        S.memberships.map((m) => '<option value="' + m.business_id + '"' + (m.business_id === S.biz.id ? " selected" : "") + ">" + esc(m.businesses.name) + "</option>").join("") + "</select>" : "") +
      '<button class="iconbtn" id="fontbtn" title="Tamaño de letra" aria-label="Cambiar tamaño de letra">Aa</button>' +
      '<button class="btn btn--ghost btn--sm" id="logout">Salir</button>' +
      '</div><nav class="nav" aria-label="Secciones">' +
      PAGES.filter((p) => p.roles.includes(S.role)).map((p) => '<a href="#' + p.id + '" data-page="' + p.id + '">' + p.label + "</a>").join("") +
      '</nav></header><main id="main" tabindex="-1"></main>' +
      '<p class="foot"><a href="../" target="_blank" rel="noopener">Ver la web</a> · Panel Bloom</p>';
    $("#logout").onclick = async () => { if (await confirmBox("¿Salir del panel?", "Tendrás que volver a entrar con tu email y contraseña.", "Salir")) S.sb.auth.signOut(); };
    $("#fontbtn").onclick = () => {
      const on = document.documentElement.classList.toggle("letra-grande");
      localStorage.setItem("bloom.letra", on ? "grande" : "normal");
    };
    if (multi) $("#bizsel").onchange = (e) => {
      selectBusiness(S.memberships.find((m) => m.business_id === e.target.value));
      renderShell(); route();
    };
  }

  async function route() {
    if (!S.biz) return;
    const [id, arg] = (location.hash.replace(/^#/, "") || "inicio").split("/");
    const page = PAGES.find((p) => p.id === id && p.roles.includes(S.role)) || PAGES[0];
    $$(".nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.page === page.id ? "page" : "false"));
    const old = $("#main");
    if (!old) return;
    // Un <main> nuevo en cada página para no acumular eventos.
    const main = old.cloneNode(false);
    old.replaceWith(main);
    main.innerHTML = '<div class="boot"><span class="spinner"></span></div>';
    try { await page.render(main, arg); }
    catch (e) { main.innerHTML = '<div class="alert alert--mal">No se pudo cargar: ' + esc(friendlyError(e)) + "</div>"; console.error(e); }
  }
  window.addEventListener("hashchange", () => { if (!S.recovery && S.session) route(); });

  // =========================================================
  // INICIO
  // =========================================================
  async function pageHome(main) {
    const [products, info, activity] = await Promise.all([db.products(), isEditor() ? db.info() : null, db.activity(8)]);
    const name = (S.me.display_name || "").split(" ")[0];
    const hour = Number(new Intl.DateTimeFormat("es-ES", { hour: "numeric", hour12: false, timeZone: "Europe/Madrid" }).format(new Date()));
    const hello = hour < 14 ? "Buenos días" : hour < 21 ? "Buenas tardes" : "Buenas noches";
    const today = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });

    const active = products.filter((p) => p.active);
    const inactive = products.filter((p) => !p.active);
    const outToday = products.filter(soldOut);
    const noPrice = active.filter((p) => p.price == null);
    const noPhoto = active.filter((p) => !p.photo_url);
    const noAllergens = active.filter((p) => !p.allergens_reviewed);

    const statusToday = info && info.status_date === todayISO() ? info.status : "auto";
    const statusBtn = (v, l) => '<button type="button" data-status="' + v + '" aria-pressed="' + (statusToday === v) + '">' + l + "</button>";

    main.innerHTML =
      "<h1>" + hello + (name ? ", " + esc(name) : "") + ' <span class="serif">✿</span></h1>' +
      '<p class="muted" style="margin-top:-6px">' + esc(today.charAt(0).toUpperCase() + today.slice(1)) + "</p>" +
      (outToday.length ? '<div class="alert alert--ojo"><span>Hoy hay ' + outToday.length + " producto(s) agotado(s).</span>" +
        '<a class="btn btn--sm btn--ghost" href="#productos/agotados">Verlos</a></div>' : "") +
      (isEditor() ? '<section class="card"><h2>Estado del local hoy</h2><div class="status" role="group" aria-label="Estado del local">' +
        statusBtn("auto", "Según horario") + statusBtn("open", "Abierto") + statusBtn("closed", "Cerrado") + statusBtn("early_close", "Cierre anticipado") +
        '</div><p class="hint" style="margin-top:8px">Se muestra en la web solo hoy. Mañana vuelve a "Según horario".</p></section>' : "") +
      '<div class="grid grid--stats" style="margin-bottom:16px">' +
      stat(active.length, "Productos publicados", "#productos/activos", "ok") +
      stat(inactive.length, "Desactivados (por revisar)", "#productos/desactivados", "gris") +
      stat(outToday.length, "Agotados hoy", "#productos/agotados", outToday.length ? "ojo" : "") +
      stat(noPrice.length, "Sin precio", "#productos/sin_precio", noPrice.length ? "ojo" : "") +
      stat(noPhoto.length, "Sin foto", "#productos/sin_foto", "") +
      stat(noAllergens.length, "Alérgenos por revisar", "#productos/sin_alergenos", noAllergens.length ? "ojo" : "") +
      soon("Tareas de hoy") + soon("Tareas atrasadas") +
      "</div>" +
      '<section class="card"><h2>Atajos</h2><div class="shortcuts">' +
      '<a class="shortcut" href="#productos/agotados_marcar">Marcar agotado</a>' +
      (isEditor() ? '<a class="shortcut" href="#fotos/nueva">Añadir foto</a>' +
        '<button class="shortcut" type="button" data-status-quick="early_close">Hoy cerramos antes</button>' +
        '<a class="shortcut" href="#productos/nuevo">Añadir producto</a>' : "") +
      "</div></section>" +
      '<section class="card"><div class="row row--between"><h2 style="margin:0">Actividad reciente</h2>' +
      (isEditor() ? '<a href="#actividad">Ver más</a>' : "") + "</div>" + feed(activity) + "</section>" +
      '<p class="muted small">Tareas, limpieza, temperaturas y mantenimiento llegan en la siguiente fase.</p>';

    function stat(n, label, href, tone) {
      return '<a class="stat ' + (tone ? "stat--" + tone : "") + '" href="' + href + '"><b>' + n + "</b><span>" + label + "</span></a>";
    }
    function soon(label) { return '<div class="stat stat--soon"><b>–</b><span>' + label + " · próximamente</span></div>"; }

    $$("[data-status]", main).forEach((b) => b.addEventListener("click", () => setStatus(b.dataset.status)));
    $$("[data-status-quick]", main).forEach((b) => b.addEventListener("click", () => setStatus(b.dataset.statusQuick)));

    async function setStatus(v) {
      let note = "";
      if (v === "early_close") {
        const ok = await promptSheet("Hoy cerramos antes", "¿A qué hora cerráis hoy? (se mostrará en la web)", "Ej.: Hoy cerramos a las 18:00", info ? info.status_note : "");
        if (ok === null) return;
        note = ok;
      }
      try {
        await q(S.sb.from("business_info").update({ status: v, status_note: note, status_date: v === "auto" ? null : todayISO() }).eq("business_id", S.biz.id));
        toast(v === "auto" ? "La web sigue el horario normal" : "Estado de hoy actualizado en la web");
        route();
      } catch (e) { fail(e); }
    }
  }

  function promptSheet(title, label, placeholder, value) {
    return new Promise((resolve) => {
      openSheet('<form><div class="sheet__head"><h2 id="sheet-title">' + esc(title) + "</h2></div>" +
        '<label class="field"><span>' + esc(label) + '</span><input type="text" name="v" maxlength="140" placeholder="' + esc(placeholder) + '" value="' + esc(value || "") + '"></label>' +
        '<div class="form-actions"><button type="button" class="btn btn--ghost" data-no>Cancelar</button><button class="btn">Guardar</button></div></form>');
      let settled = false;
      const finish = (v) => { if (settled) return; settled = true; closeSheet(); resolve(v); };
      $("form", sheet).addEventListener("submit", (e) => { e.preventDefault(); finish(e.target.v.value.trim()); });
      $("[data-no]", sheet).addEventListener("click", () => finish(null));
      sheet.addEventListener("close", () => finish(null), { once: true });
    });
  }

  function feed(rows) {
    if (!rows.length) return '<p class="empty">Todavía no hay actividad.</p>';
    return '<ul class="feed">' + rows.map((r) => {
      const what = ENTITIES[r.entity] || r.entity;
      const verb = r.action === "insert" ? "añadió" : r.action === "delete" ? "eliminó" : "cambió";
      let detail = "";
      if (r.action === "update" && r.after) {
        const keys = Object.keys(r.after).filter((k) => FIELDS[k]);
        if (keys.length) {
          detail = "<details><summary>" + keys.map((k) => FIELDS[k]).join(", ") + '</summary><ul class="diff">' +
            keys.map((k) => "<li><b>" + FIELDS[k] + ":</b> <del>" + esc(showVal(k, r.before && r.before[k])) + "</del> → <ins>" + esc(showVal(k, r.after[k])) + "</ins></li>").join("") +
            "</ul></details>";
        }
      }
      return '<li><span class="dot dot--' + r.action + '"></span><div><b>' + esc(r.actor_name) + "</b> " + verb + " " + what +
        (r.summary ? " «" + esc(r.summary) + "»" : "") + '<time datetime="' + r.created_at + '">' + relTime(r.created_at) + "</time>" + detail + "</div></li>";
    }).join("") + "</ul>";
  }
  function showVal(k, v) {
    if (v == null || v === "") return "vacío";
    if (k === "price") return euro(v);
    if (typeof v === "boolean") return v ? "sí" : "no";
    if (Array.isArray(v)) return v.length ? v.map((x) => ALLERGENS[x] || TAGS[x] || PLACEMENTS[x] || x).join(", ") : "ninguno";
    if (k === "sold_out_on") return "agotado el " + fmtDate(v);
    if (k === "category_id") { const c = (S.cache.categories || []).find((x) => x.id === v); return c ? c.name : "otra"; }
    if (k === "role") return ROLES[v] || v;
    return String(v).length > 60 ? String(v).slice(0, 60) + "…" : String(v);
  }

  // =========================================================
  // PRODUCTOS
  // =========================================================
  async function pageProducts(main, arg) {
    const [cats, prods] = await Promise.all([db.categories(), db.products()]);
    S.cache.categories = cats; S.cache.products = prods;
    if (arg && PRODUCT_FILTERS[arg]) S.productFilter = arg;
    if (arg === "agotados_marcar") S.productFilter = "activos";

    main.innerHTML =
      '<div class="row row--between"><h1 style="margin:0">Productos</h1>' +
      (isEditor() ? '<div class="row"><button class="btn btn--ghost btn--sm" id="bulk">Cambios en bloque</button><button class="btn" id="add">+ Añadir producto</button></div>' : "") +
      '</div><div class="toolbar" style="margin-top:14px"><label class="sr-only" for="psearch">Buscar</label>' +
      '<input type="search" id="psearch" placeholder="Buscar producto…" value="' + esc(S.productSearch) + '"></div>' +
      '<div class="chips" role="group" aria-label="Filtros">' +
      Object.keys(PRODUCT_FILTERS).map((k) => '<button class="chip" data-f="' + k + '" aria-pressed="' + (S.productFilter === k) + '">' + PRODUCT_FILTERS[k] + "</button>").join("") +
      '</div><div id="plist"></div>';

    const draw = () => {
      const term = S.productSearch.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      const f = S.productFilter;
      const visible = S.cache.products.filter((p) => {
        if (term && !(p.name + " " + p.description).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(term)) return false;
        if (f === "activos") return p.active;
        if (f === "desactivados") return !p.active;
        if (f === "agotados") return soldOut(p);
        if (f === "sin_precio") return p.price == null;
        if (f === "sin_foto") return !p.photo_url;
        if (f === "sin_alergenos") return !p.allergens_reviewed;
        if (f === "recomendados") return p.tags.includes("recomendado");
        return true;
      });
      const groups = S.cache.categories.map((c) => ({ c: c, items: visible.filter((p) => p.category_id === c.id) }));
      const orphan = visible.filter((p) => !p.category_id || !S.cache.categories.some((c) => c.id === p.category_id));
      if (orphan.length) groups.push({ c: { id: null, name: "Sin categoría", visible: true }, items: orphan });
      const html = groups.filter((g) => g.items.length).map((g) =>
        '<div class="group-title"><h2>' + esc(g.c.name) + (g.c.visible ? "" : ' <span class="pill pill--gris">Oculta</span>') + '</h2><span class="muted small">' + g.items.length + "</span></div>" +
        '<ul class="list">' + g.items.map((p, i) => productRow(p, i, g.items)).join("") + "</ul>").join("");
      $("#plist").innerHTML = html || '<p class="empty">No hay productos con este filtro.</p>';
    };

    function productRow(p, i, list) {
      const out = soldOut(p);
      return '<li class="item' + (p.active ? "" : " item--off") + '" data-id="' + p.id + '">' +
        (isEditor() && !S.productSearch && S.productFilter === "todos" ? '<div class="item__order">' +
          '<button class="iconbtn" data-move="-1" aria-label="Subir ' + esc(p.name) + '"' + (i === 0 ? " disabled" : "") + ">▲</button>" +
          '<button class="iconbtn" data-move="1" aria-label="Bajar ' + esc(p.name) + '"' + (i === list.length - 1 ? " disabled" : "") + ">▼</button></div>" : "") +
        (p.photo_url ? '<img class="item__thumb" src="' + esc(p.photo_url) + '" alt="" loading="lazy">' : '<span class="item__thumb" aria-hidden="true">✿</span>') +
        '<div class="item__body">' +
        (isEditor() ? '<button class="item__name" data-edit>' + esc(p.name) + "</button>" : '<span class="item__name">' + esc(p.name) + "</span>") +
        '<div class="item__meta">' +
        (p.price == null ? '<span class="item__price item__price--none">Sin precio</span>' : '<span class="item__price">' + euro(p.price) + "</span>") +
        p.tags.map((t) => '<span class="pill pill--rosa">' + (TAGS[t] || t).toUpperCase() + "</span>").join("") +
        (!p.active ? '<span class="pill pill--gris">Desactivado</span>' : "") +
        (out ? '<span class="pill pill--ojo">Agotado hoy</span>' : "") +
        "</div></div>" +
        '<div class="item__side">' +
        (isEditor() ? '<label class="switch"><input type="checkbox" data-toggle="active"' + (p.active ? " checked" : "") + ' aria-label="Activo: ' + esc(p.name) + '">Activo</label>' : "") +
        '<label class="switch switch--mal"><input type="checkbox" data-toggle="sold"' + (out ? " checked" : "") + ' aria-label="Agotado hoy: ' + esc(p.name) + '">Agotado</label>' +
        "</div></li>";
    }

    draw();
    $("#psearch").addEventListener("input", (e) => { S.productSearch = e.target.value; draw(); });
    $$(".chip", main).forEach((b) => b.addEventListener("click", () => {
      S.productFilter = b.dataset.f;
      $$(".chip", main).forEach((x) => x.setAttribute("aria-pressed", x === b));
      draw();
    }));
    if (isEditor()) {
      $("#add").onclick = () => editProduct(null);
      $("#bulk").onclick = bulkSheet;
    }
    if (arg === "nuevo" && isEditor()) editProduct(null);

    $("#plist").addEventListener("click", async (e) => {
      const li = e.target.closest(".item"); if (!li) return;
      const p = S.cache.products.find((x) => x.id === li.dataset.id);
      if (e.target.closest("[data-edit]")) return editProduct(p);
      const mv = e.target.closest("[data-move]");
      if (mv) return moveProduct(p, Number(mv.dataset.move));
    });
    $("#plist").addEventListener("change", async (e) => {
      const t = e.target.dataset.toggle; if (!t) return;
      const li = e.target.closest(".item");
      const p = S.cache.products.find((x) => x.id === li.dataset.id);
      const val = e.target.checked;
      try {
        if (t === "active") {
          await q(S.sb.from("products").update({ active: val }).eq("id", p.id));
          p.active = val;
          toast(val ? "«" + p.name + "» vuelve a la web" : "«" + p.name + "» ya no sale en la web", {
            undo: async () => { await q(S.sb.from("products").update({ active: !val }).eq("id", p.id)); p.active = !val; draw(); }
          });
        } else {
          await q(S.sb.rpc("set_sold_out", { p_product: p.id, p_sold_out: val }));
          p.sold_out_on = val ? todayISO() : null;
          toast(val ? "«" + p.name + "» agotado hoy. Mañana vuelve solo." : "«" + p.name + "» disponible otra vez", {
            undo: async () => { await q(S.sb.rpc("set_sold_out", { p_product: p.id, p_sold_out: !val })); p.sold_out_on = !val ? todayISO() : null; draw(); }
          });
        }
        draw();
      } catch (err) { e.target.checked = !val; fail(err); }
    });

    async function moveProduct(p, dir) {
      const list = S.cache.products.filter((x) => x.category_id === p.category_id);
      const i = list.indexOf(p), j = i + dir;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      try {
        await q(S.sb.rpc("reorder", { p_table: "products", p_ids: list.map((x) => x.id) }));
        list.forEach((x, k) => { x.position = k + 1; });
        S.cache.products.sort((a, b) => a.position - b.position);
        draw();
      } catch (e) { fail(e); }
    }

    function bulkSheet() {
      openSheet('<div class="sheet__head"><h2 id="sheet-title">Cambios en bloque</h2><button class="iconbtn" data-close aria-label="Cerrar">✕</button></div>' +
        '<form id="bp" class="card stack"><h3>Subir o bajar precios</h3>' +
        '<p class="hint">Solo cambia los productos que ya tienen precio. Los "Sin precio" no se tocan.</p>' +
        '<label class="field"><span>Porcentaje</span><input type="number" name="pct" step="0.5" min="-50" max="100" placeholder="Ej.: 5 para subir un 5 %" required></label>' +
        '<label class="field"><span>¿Qué productos?</span><select name="cat"><option value="">Toda la carta</option>' +
        S.cache.categories.map((c) => '<option value="' + c.id + '">' + esc(c.name) + "</option>").join("") + "</select></label>" +
        '<button class="btn">Aplicar</button></form>' +
        '<form id="bc" class="card stack"><h3>Activar o desactivar una categoría entera</h3>' +
        '<label class="field"><span>Categoría</span><select name="cat">' + S.cache.categories.map((c) => '<option value="' + c.id + '">' + esc(c.name) + "</option>").join("") + "</select></label>" +
        '<div class="row"><button class="btn btn--ghost" name="act" value="off">Desactivar todos</button><button class="btn" name="act" value="on">Activar todos</button></div></form>');
      $("[data-close]", sheet).onclick = closeSheet;
      $("#bp").addEventListener("submit", async (e) => {
        e.preventDefault();
        const pct = Number(e.target.pct.value);
        if (!pct) return;
        const cat = e.target.cat.value || null;
        const ok = await confirmBox("¿Cambiar precios?", (pct > 0 ? "Subir" : "Bajar") + " un " + Math.abs(pct) + " % los precios de " + (cat ? "esta categoría" : "toda la carta") + ". Queda en el historial de precios.", "Sí, cambiar");
        if (!ok) return;
        try { const n = await q(S.sb.rpc("bulk_adjust_prices", { p_business: S.biz.id, p_percent: pct, p_category: cat })); toast(n + " precio(s) actualizados"); route(); }
        catch (err) { fail(err); }
      });
      $("#bc").addEventListener("submit", async (e) => {
        e.preventDefault();
        const on = e.submitter && e.submitter.value === "on";
        const cat = e.target.cat.value;
        try {
          await q(S.sb.from("products").update({ active: on }).eq("business_id", S.biz.id).eq("category_id", cat));
          closeSheet(); toast(on ? "Categoría activada" : "Categoría desactivada: ya no sale en la web"); route();
        } catch (err) { fail(err); }
      });
    }
  }

  async function editProduct(p) {
    const isNew = !p;
    const cats = S.cache.categories || await db.categories();
    p = p || { name: "", description: "", price: null, category_id: (cats[0] || {}).id, tags: [], allergens: [], active: true, photo_url: "", internal_notes: "", available_from: null, available_to: null, allergens_reviewed: false };
    let history = [];
    if (!isNew) {
      try { history = await q(S.sb.from("price_history").select("*").eq("product_id", p.id).order("created_at", { ascending: false }).limit(10)); } catch (e) { /* opcional */ }
    }
    let photo = p.photo_url;
    openSheet(
      '<form id="pf"><div class="sheet__head"><h2 id="sheet-title">' + (isNew ? "Nuevo producto" : "Editar producto") + '</h2><button type="button" class="iconbtn" data-close aria-label="Cerrar">✕</button></div>' +
      '<div class="stack">' +
      '<label class="field"><span>Nombre</span><input type="text" name="name" required maxlength="120" value="' + esc(p.name) + '"></label>' +
      '<label class="field"><span>Descripción</span><textarea name="description" maxlength="400">' + esc(p.description) + "</textarea></label>" +
      '<div class="grid grid--2"><label class="field"><span>Categoría</span><select name="category_id">' +
      cats.map((c) => '<option value="' + c.id + '"' + (c.id === p.category_id ? " selected" : "") + ">" + esc(c.name) + "</option>").join("") + "</select></label>" +
      '<label class="field"><span>Precio (€)</span><input type="text" inputmode="decimal" name="price" placeholder="Sin precio" value="' + (p.price == null ? "" : String(p.price).replace(".", ",")) + '"><span class="hint">Déjalo vacío si aún no tiene precio. Nunca se mostrará 0 €.</span></label></div>' +
      '<div><span class="field-label">Foto</span><div class="row"><img id="pimg" class="item__thumb" style="width:88px;height:88px' + (photo ? "" : ";display:none") + '" src="' + esc(photo) + '" alt="">' +
      '<label class="btn btn--ghost btn--sm">' + (photo ? "Cambiar foto" : "Subir foto") + '<input type="file" accept="image/*" id="pfile" hidden></label>' +
      (photo ? '<button type="button" class="linkbtn" id="pnophoto">Quitar foto</button>' : "") + "</div></div>" +
      '<div><span class="field-label">Etiquetas</span><div class="checks">' + Object.keys(TAGS).map((t) => '<label class="check"><input type="checkbox" name="tags" value="' + t + '"' + (p.tags.includes(t) ? " checked" : "") + ">" + TAGS[t] + "</label>").join("") + "</div></div>" +
      '<div><span class="field-label">Alérgenos</span><span class="hint">Los 14 de declaración obligatoria en la UE. Marca los que contiene.</span><div class="checks" style="margin-top:6px">' +
      Object.keys(ALLERGENS).map((a) => '<label class="check"><input type="checkbox" name="allergens" value="' + a + '"' + (p.allergens.includes(a) ? " checked" : "") + ">" + ALLERGENS[a] + "</label>").join("") + "</div>" +
      '<label class="check" style="margin-top:8px"><input type="checkbox" name="allergens_reviewed"' + (p.allergens_reviewed ? " checked" : "") + "> Alérgenos revisados</label></div>" +
      '<div class="grid grid--2"><label class="field"><span>Disponible desde</span><input type="time" name="available_from" value="' + timeShort(p.available_from) + '"></label>' +
      '<label class="field"><span>Disponible hasta</span><input type="time" name="available_to" value="' + timeShort(p.available_to) + '"><span class="hint">Opcional. Por ejemplo, solo en horario de brunch.</span></label></div>' +
      '<label class="switch"><input type="checkbox" name="active"' + (p.active ? " checked" : "") + "> Activo (sale en la web)</label>" +
      '<label class="field"><span>Notas internas</span><textarea name="internal_notes" maxlength="2000" placeholder="Receta, proveedor… No sale en la web.">' + esc(p.internal_notes) + "</textarea></label>" +
      (history.length ? '<details><summary>Historial de precios</summary><ul class="diff">' + history.map((h) => "<li>" + fmtDateTime(h.created_at) + ": " + (h.old_price == null ? "sin precio" : euro(h.old_price)) + " → " + (h.new_price == null ? "sin precio" : euro(h.new_price)) + "</li>").join("") + "</ul></details>" : "") +
      '<p class="form-error" id="perr" role="alert"></p></div>' +
      '<div class="form-actions">' +
      (!isNew ? '<button type="button" class="btn btn--danger btn--sm" id="pdel">Eliminar</button><button type="button" class="btn btn--ghost btn--sm" id="pdup">Duplicar</button>' : "") +
      '<button class="btn" type="submit">Guardar</button></div></form>');

    $$("[data-close]", sheet).forEach((b) => b.onclick = closeSheet);
    const f = $("#pf", sheet);
    $("#pfile", sheet).addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      const lbl = e.target.parentElement; lbl.firstChild.textContent = "Subiendo…";
      try {
        const img = await compressImage(file, 1200);
        const up = await uploadFile("productos", img.blob, "webp", "image/webp");
        photo = up.url;
        const el = $("#pimg", sheet); el.src = photo; el.style.display = "";
        lbl.firstChild.textContent = "Cambiar foto";
      } catch (err) { lbl.firstChild.textContent = "Subir foto"; $("#perr", sheet).textContent = friendlyError(err); }
    });
    const np = $("#pnophoto", sheet);
    if (np) np.onclick = () => { photo = ""; $("#pimg", sheet).style.display = "none"; np.remove(); };

    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const raw = f.price.value.trim().replace(/\s|€/g, "").replace(",", ".");
      let price = null;
      if (raw) {
        price = Number(raw);
        if (!isFinite(price) || price <= 0) { $("#perr", sheet).textContent = "El precio debe ser un número mayor que 0, o déjalo vacío."; return; }
        price = Math.round(price * 100) / 100;
      }
      const row = {
        name: f.name.value.trim(), description: f.description.value.trim(), category_id: f.category_id.value || null, price: price,
        photo_url: photo || "", tags: $$("input[name=tags]:checked", f).map((x) => x.value),
        allergens: $$("input[name=allergens]:checked", f).map((x) => x.value), allergens_reviewed: f.allergens_reviewed.checked,
        available_from: f.available_from.value || null, available_to: f.available_to.value || null,
        active: f.active.checked, internal_notes: f.internal_notes.value.trim()
      };
      if (!row.name) { $("#perr", sheet).textContent = "Ponle un nombre."; return; }
      const btn = $("button[type=submit]", f); btn.disabled = true;
      try {
        if (isNew) {
          const last = (S.cache.products || []).filter((x) => x.category_id === row.category_id).reduce((m, x) => Math.max(m, x.position), 0);
          row.business_id = S.biz.id; row.position = last + 1;
          await q(S.sb.from("products").insert(row));
        } else {
          await q(S.sb.from("products").update(row).eq("id", p.id));
        }
        closeSheet(); toast("Guardado"); route();
      } catch (err) { btn.disabled = false; $("#perr", sheet).textContent = friendlyError(err); }
    });

    if (!isNew) {
      $("#pdel", sheet).onclick = async () => {
        if (!(await confirmBox("¿Eliminar «" + p.name + "»?", "Se borra de la carta y de la web. Si solo quieres ocultarlo un tiempo, mejor desactívalo.", "Eliminar", true))) return;
        try { await q(S.sb.from("products").delete().eq("id", p.id)); toast("Producto eliminado"); route(); } catch (err) { fail(err); }
      };
      $("#pdup", sheet).onclick = async () => {
        const copy = Object.assign({}, p);
        ["id", "created_at", "updated_at", "sold_out_on"].forEach((k) => delete copy[k]);
        copy.name = p.name + " (copia)"; copy.active = false; copy.position = p.position + 1;
        try { await q(S.sb.from("products").insert(copy)); closeSheet(); toast("Copia creada (desactivada)"); route(); } catch (err) { fail(err); }
      };
    }
  }

  // =========================================================
  // CATEGORÍAS
  // =========================================================
  async function pageCategories(main) {
    const [cats, prods] = await Promise.all([db.categories(), db.products()]);
    S.cache.categories = cats;
    const count = (id) => prods.filter((p) => p.category_id === id).length;
    main.innerHTML = '<div class="row row--between"><h1 style="margin:0">Categorías de la carta</h1><button class="btn" id="add">+ Nueva categoría</button></div>' +
      '<p class="muted">El orden de aquí es el orden de la carta en la web.</p>' +
      (cats.length ? '<ul class="list">' + cats.map((c, i) =>
        '<li class="item' + (c.visible ? "" : " item--off") + '" data-id="' + c.id + '"><div class="item__order">' +
        '<button class="iconbtn" data-move="-1" aria-label="Subir"' + (i === 0 ? " disabled" : "") + '>▲</button><button class="iconbtn" data-move="1" aria-label="Bajar"' + (i === cats.length - 1 ? " disabled" : "") + ">▼</button></div>" +
        '<div class="item__body"><button class="item__name" data-edit>' + esc(c.name) + '</button><div class="item__meta"><span class="muted">' + count(c.id) + " producto(s)</span>" +
        (c.available_from ? '<span class="pill pill--rosa">' + timeShort(c.available_from) + "–" + timeShort(c.available_to) + "</span>" : "") +
        (c.visible ? "" : '<span class="pill pill--gris">Oculta</span>') + "</div></div>" +
        '<div class="item__side"><label class="switch"><input type="checkbox" data-visible' + (c.visible ? " checked" : "") + ' aria-label="Visible: ' + esc(c.name) + '">Visible</label></div></li>').join("") + "</ul>"
        : '<p class="empty">Aún no hay categorías.</p>');

    $("#add").onclick = () => editCategory(null);
    main.addEventListener("click", async (e) => {
      const li = e.target.closest(".item"); if (!li) return;
      const c = cats.find((x) => x.id === li.dataset.id);
      if (e.target.closest("[data-edit]")) return editCategory(c, count(c.id));
      const mv = e.target.closest("[data-move]");
      if (mv) {
        const i = cats.indexOf(c), j = i + Number(mv.dataset.move);
        [cats[i], cats[j]] = [cats[j], cats[i]];
        try { await q(S.sb.rpc("reorder", { p_table: "categories", p_ids: cats.map((x) => x.id) })); route(); } catch (err) { fail(err); }
      }
    });
    main.addEventListener("change", async (e) => {
      if (!e.target.hasAttribute("data-visible")) return;
      const c = cats.find((x) => x.id === e.target.closest(".item").dataset.id);
      const val = e.target.checked;
      try {
        await q(S.sb.from("categories").update({ visible: val }).eq("id", c.id));
        toast(val ? "«" + c.name + "» visible en la web" : "«" + c.name + "» oculta en la web", { undo: async () => { await q(S.sb.from("categories").update({ visible: !val }).eq("id", c.id)); route(); } });
        route();
      } catch (err) { e.target.checked = !val; fail(err); }
    });
  }

  function editCategory(c, nProducts) {
    const isNew = !c;
    c = c || { name: "", description: "", visible: true, available_from: null, available_to: null };
    openSheet('<form id="cf"><div class="sheet__head"><h2 id="sheet-title">' + (isNew ? "Nueva categoría" : "Editar categoría") + '</h2><button type="button" class="iconbtn" data-close aria-label="Cerrar">✕</button></div><div class="stack">' +
      '<label class="field"><span>Nombre</span><input type="text" name="name" required maxlength="80" value="' + esc(c.name) + '"></label>' +
      '<label class="field"><span>Texto corto</span><input type="text" name="description" maxlength="160" value="' + esc(c.description) + '"></label>' +
      '<div class="grid grid--2"><label class="field"><span>Disponible desde</span><input type="time" name="from" value="' + timeShort(c.available_from) + '"></label>' +
      '<label class="field"><span>Disponible hasta</span><input type="time" name="to" value="' + timeShort(c.available_to) + '"></label></div>' +
      '<label class="switch"><input type="checkbox" name="visible"' + (c.visible ? " checked" : "") + "> Visible en la web</label>" +
      '<p class="form-error" id="cerr" role="alert"></p></div><div class="form-actions">' +
      (!isNew ? '<button type="button" class="btn btn--danger btn--sm" id="cdel">Eliminar</button>' : "") +
      '<button type="button" class="btn btn--ghost" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>');
    $$("[data-close]", sheet).forEach((b) => b.onclick = closeSheet);
    $("#cf", sheet).addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      const row = { name: f.name.value.trim(), description: f.description.value.trim(), visible: f.visible.checked, available_from: f.from.value || null, available_to: f.to.value || null };
      if (!row.name) return;
      try {
        if (isNew) {
          row.business_id = S.biz.id;
          row.position = (S.cache.categories || []).reduce((m, x) => Math.max(m, x.position), 0) + 1;
          await q(S.sb.from("categories").insert(row));
        } else await q(S.sb.from("categories").update(row).eq("id", c.id));
        closeSheet(); toast("Guardado"); route();
      } catch (err) { $("#cerr", sheet).textContent = friendlyError(err); }
    });
    if (!isNew) $("#cdel", sheet).onclick = async () => {
      const msg = nProducts ? "Tiene " + nProducts + " producto(s). Se quedarán «Sin categoría» y dejarán de salir en la web hasta que los muevas." : "La categoría está vacía.";
      if (!(await confirmBox("¿Eliminar «" + c.name + "»?", msg, "Eliminar", true))) return;
      try { await q(S.sb.from("categories").delete().eq("id", c.id)); toast("Categoría eliminada"); route(); } catch (err) { fail(err); }
    };
  }

  // =========================================================
  // FOTOS DE LA WEB
  // =========================================================
  async function pagePhotos(main, arg) {
    const photos = await db.photos();
    main.innerHTML = '<h1>Fotos de la web</h1><p class="muted">Sube una foto, escribe qué se ve y marca dónde sale. Se comprime sola (máx. 1600 px, WebP).</p>' +
      '<label class="dropzone" id="drop"><input type="file" accept="image/*" id="pup" multiple><b>+ Subir foto</b><span class="muted small">Toca para elegir o arrastra aquí</span></label>' +
      '<div class="photos" style="margin-top:16px">' + photos.map((ph, i) =>
        '<form class="photo" data-id="' + ph.id + '"><img src="' + esc(ph.url) + '" alt="' + esc(ph.alt) + '" loading="lazy"><div class="photo__body stack">' +
        '<label class="field"><span>Descripción</span><input type="text" name="description" maxlength="160" value="' + esc(ph.description) + '"></label>' +
        '<label class="field"><span>Texto alternativo</span><input type="text" name="alt" maxlength="200" value="' + esc(ph.alt) + '"><span class="hint">Qué se ve en la foto, para personas que no ven bien y para Google.</span></label>' +
        '<div><span class="field-label">Dónde sale</span><div class="checks">' + Object.keys(PLACEMENTS).map((k) => '<label class="check"><input type="checkbox" name="pl" value="' + k + '"' + (ph.placements.includes(k) ? " checked" : "") + ">" + PLACEMENTS[k] + "</label>").join("") + "</div></div>" +
        '<div class="row row--between"><div class="row"><span class="muted small">Orden ' + (i + 1) + '</span><button type="button" class="iconbtn" data-move="-1" aria-label="Antes"' + (i === 0 ? " disabled" : "") + '>◀</button><button type="button" class="iconbtn" data-move="1" aria-label="Después"' + (i === photos.length - 1 ? " disabled" : "") + ">▶</button></div>" +
        '<div class="row"><button type="button" class="btn btn--danger btn--sm" data-del>Eliminar</button><button class="btn btn--sm">Guardar</button></div></div></div></form>').join("") + "</div>" +
      (photos.length ? "" : '<p class="empty">Aún no hay fotos subidas desde el panel. La web sigue usando sus fotos actuales.</p>');

    const input = $("#pup");
    if (arg === "nueva") setTimeout(() => input.click(), 50);
    input.addEventListener("change", () => uploadMany(input.files));
    const drop = $("#drop");
    ["dragover", "dragenter"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); }));
    drop.addEventListener("drop", (e) => { e.preventDefault(); uploadMany(e.dataTransfer.files); });

    async function uploadMany(files) {
      files = Array.from(files || []);
      if (!files.length) return;
      drop.querySelector("b").textContent = "Subiendo " + files.length + " foto(s)…";
      let pos = photos.reduce((m, x) => Math.max(m, x.position), 0);
      for (const file of files) {
        try {
          const img = await compressImage(file, 1600);
          const up = await uploadFile("fotos", img.blob, "webp", "image/webp");
          await q(S.sb.from("photos").insert({ business_id: S.biz.id, storage_path: up.path, url: up.url, width: img.width, height: img.height, position: ++pos, placements: ["galeria"], alt: "", description: file.name.replace(/\.[^.]+$/, "") }));
        } catch (err) { fail(err); }
      }
      toast("Foto(s) subida(s). Revisa la descripción y dónde salen.");
      route();
    }

    main.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, id = f.dataset.id;
      try {
        await q(S.sb.from("photos").update({ description: f.description.value.trim(), alt: f.alt.value.trim(), placements: $$("input[name=pl]:checked", f).map((x) => x.value) }).eq("id", id));
        toast("Foto guardada");
      } catch (err) { fail(err); }
    });
    main.addEventListener("click", async (e) => {
      const f = e.target.closest(".photo"); if (!f) return;
      const ph = photos.find((x) => x.id === f.dataset.id);
      if (e.target.closest("[data-del]")) {
        if (!(await confirmBox("¿Eliminar esta foto?", "Desaparece de la web y del almacén. No se puede deshacer.", "Eliminar", true))) return;
        try {
          await q(S.sb.from("photos").delete().eq("id", ph.id));
          if (ph.storage_path) await S.sb.storage.from("media").remove([ph.storage_path]);
          toast("Foto eliminada"); route();
        } catch (err) { fail(err); }
      }
      const mv = e.target.closest("[data-move]");
      if (mv) {
        const i = photos.indexOf(ph), j = i + Number(mv.dataset.move);
        [photos[i], photos[j]] = [photos[j], photos[i]];
        try { await q(S.sb.rpc("reorder", { p_table: "photos", p_ids: photos.map((x) => x.id) })); route(); } catch (err) { fail(err); }
      }
    });
  }

  // =========================================================
  // NEGOCIO
  // =========================================================
  async function pageBusiness(main) {
    const [info, hours, exc] = await Promise.all([db.info(), db.hours(), db.exceptions()]);
    const i = info || {};
    const byDay = {};
    for (let d = 1; d <= 7; d++) byDay[d] = hours.filter((h) => h.weekday === d);

    main.innerHTML = "<h1>Negocio</h1>" +
      '<form class="card stack" id="fi"><h2>Datos de contacto</h2>' +
      field("Dirección", "address", i.address, "textarea") +
      '<div class="grid grid--2">' + field("Teléfono", "phone", i.phone, "tel") + field("WhatsApp (con prefijo, solo números)", "whatsapp", i.whatsapp, "tel") +
      field("Email", "email", i.email, "email") + field("Instagram (usuario, sin @)", "instagram", i.instagram) + "</div>" +
      field("Dirección para el mapa", "map_query", i.map_query) +
      '<div class="row" style="justify-content:flex-end"><button class="btn">Guardar datos</button></div></form>' +

      '<form class="card" id="fh"><h2>Horario semanal</h2>' +
      '<div class="grid grid--2">' + field("Título (ej.: Horario de invierno)", "hours_label", i.hours_label) + field("Nota (ej.: hasta las 22:00 si hay clientes)", "hours_note", i.hours_note) + "</div>" +
      [1, 2, 3, 4, 5, 6, 7].map((d) => {
        const slots = byDay[d].filter((h) => !h.closed);
        const closed = !slots.length;
        const s1 = slots[0] || {}, s2 = slots[1] || {};
        return '<div class="hours-row" data-day="' + d + '"><b>' + DAYS[d] + '</b><div class="slots">' +
          '<label class="switch"><input type="checkbox" name="open' + d + '"' + (closed ? "" : " checked") + "> Abierto</label>" +
          '<span class="slot1"' + (closed ? " hidden" : "") + '><input type="time" name="o' + d + '" value="' + timeShort(s1.opens) + '" aria-label="' + DAYS[d] + ' abre"> a <input type="time" name="c' + d + '" value="' + timeShort(s1.closes) + '" aria-label="' + DAYS[d] + ' cierra"></span>' +
          '<span class="slot2"' + (closed ? " hidden" : "") + '><span class="muted small">y</span> <input type="time" name="o2' + d + '" value="' + timeShort(s2.opens) + '" aria-label="' + DAYS[d] + ' abre por la tarde"> a <input type="time" name="c2' + d + '" value="' + timeShort(s2.closes) + '" aria-label="' + DAYS[d] + ' cierra por la tarde"></span>' +
          "</div></div>";
      }).join("") +
      '<p class="hint">La segunda franja es opcional (por ejemplo, si cerráis a mediodía).</p><p class="form-error" id="herr"></p>' +
      '<div class="row" style="justify-content:flex-end"><button class="btn">Guardar horario</button></div></form>' +

      '<section class="card"><h2>Excepciones (festivos, vacaciones, cierres puntuales)</h2>' +
      (exc.length ? '<ul class="list" style="margin-bottom:12px">' + exc.map((x) => '<li class="item" data-id="' + x.id + '"><div class="item__body"><b>' + fmtDate(x.day) + "</b> · " +
        (x.closed ? '<span class="pill pill--mal">Cerrado</span>' : timeShort(x.opens) + "–" + timeShort(x.closes)) + (x.note ? ' <span class="muted">' + esc(x.note) + "</span>" : "") +
        '</div><button class="iconbtn" data-delexc aria-label="Quitar excepción">✕</button></li>').join("") + "</ul>" : '<p class="muted">No hay excepciones próximas.</p>') +
      '<form id="fe" class="grid grid--2">' +
      '<label class="field"><span>Desde</span><input type="date" name="from" required min="' + todayISO() + '"></label>' +
      '<label class="field"><span>Hasta (opcional)</span><input type="date" name="to" min="' + todayISO() + '"></label>' +
      '<label class="switch"><input type="checkbox" name="closed" checked> Cerrado todo el día</label>' +
      '<div class="row" id="exhours" hidden><input type="time" name="opens" aria-label="Abre"> a <input type="time" name="closes" aria-label="Cierra"></div>' +
      '<label class="field"><span>Nota</span><input type="text" name="note" maxlength="120" placeholder="Ej.: Festivo local"></label>' +
      '<div class="row" style="align-items:end;justify-content:flex-end"><button class="btn">Añadir</button></div></form></section>' +

      '<form class="card stack" id="fb"><h2>Aviso en la web</h2><p class="hint">Un banner arriba de la web. Ej.: «Cerrado por vacaciones del 10 al 20». Se muestra solo entre las fechas que pongas.</p>' +
      field("Texto del aviso", "banner_text", i.banner_text) +
      '<div class="grid grid--2">' + field("Desde", "banner_start", i.banner_start, "date") + field("Hasta", "banner_end", i.banner_end, "date") + "</div>" +
      '<div class="row" style="justify-content:flex-end"><button type="button" class="btn btn--ghost" id="bclear">Quitar aviso</button><button class="btn">Guardar aviso</button></div></form>' +

      '<section class="card stack"><h2>Carta en PDF</h2><p>La web enlaza siempre a la última carta subida.</p>' +
      '<p class="small">Actual: ' + (i.menu_pdf_url ? '<a href="' + esc(/^https?:/.test(i.menu_pdf_url) ? i.menu_pdf_url : "../" + i.menu_pdf_url) + '" target="_blank" rel="noopener">ver carta</a>' : "ninguna") + "</p>" +
      '<label class="btn btn--ghost" style="align-self:flex-start">Subir carta nueva (PDF)<input type="file" accept="application/pdf" id="pdf" hidden></label></section>' +

      (isEditor() ? '<section class="card stack"><h2>Tus datos</h2><p>Descarga una copia de todo lo que hay en el panel (carta, fotos, horario, historial).</p>' +
        '<div class="row"><button class="btn btn--ghost" id="exjson">Descargar todo (JSON)</button><button class="btn btn--ghost" id="excsv">Carta en Excel (CSV)</button></div></section>' : "");

    function field(label, name, value, type) {
      if (type === "textarea") return '<label class="field"><span>' + label + '</span><textarea name="' + name + '" rows="2">' + esc(value) + "</textarea></label>";
      return '<label class="field"><span>' + label + '</span><input type="' + (type || "text") + '" name="' + name + '" value="' + esc(value || "") + '"></label>';
    }
    const saveInfo = async (patch, msg) => {
      try {
        if (info) await q(S.sb.from("business_info").update(patch).eq("business_id", S.biz.id));
        else await q(S.sb.from("business_info").insert(Object.assign({ business_id: S.biz.id }, patch)));
        toast(msg || "Guardado"); route();
      } catch (e) { fail(e); }
    };

    $("#fi").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      saveInfo({ address: f.address.value.trim(), phone: f.phone.value.trim(), whatsapp: f.whatsapp.value.replace(/\D/g, ""), email: f.email.value.trim(), instagram: f.instagram.value.trim().replace(/^@/, ""), map_query: f.map_query.value.trim() });
    });

    const fh = $("#fh");
    fh.addEventListener("change", (e) => {
      const m = /^open(\d)$/.exec(e.target.name); if (!m) return;
      const row = e.target.closest(".hours-row");
      $(".slot1", row).hidden = $(".slot2", row).hidden = !e.target.checked;
    });
    fh.addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target; $("#herr").textContent = "";
      const rows = [];
      for (let d = 1; d <= 7; d++) {
        if (!f["open" + d].checked) { rows.push({ business_id: S.biz.id, weekday: d, closed: true, opens: null, closes: null }); continue; }
        const o = f["o" + d].value, c = f["c" + d].value, o2 = f["o2" + d].value, c2 = f["c2" + d].value;
        if (!o || !c || o >= c) { $("#herr").textContent = DAYS[d] + ": revisa la hora de apertura y de cierre."; return; }
        rows.push({ business_id: S.biz.id, weekday: d, closed: false, opens: o, closes: c });
        if (o2 || c2) {
          if (!o2 || !c2 || o2 >= c2 || o2 < c) { $("#herr").textContent = DAYS[d] + ": revisa la segunda franja."; return; }
          rows.push({ business_id: S.biz.id, weekday: d, closed: false, opens: o2, closes: c2 });
        }
      }
      try {
        // Se insertan las nuevas antes de borrar las viejas para no dejar la web sin horario.
        const oldIds = hours.map((h) => h.id);
        await q(S.sb.from("opening_hours").insert(rows));
        if (oldIds.length) await q(S.sb.from("opening_hours").delete().in("id", oldIds));
        await q(S.sb.from("business_info").update({ hours_label: f.hours_label.value.trim(), hours_note: f.hours_note.value.trim() }).eq("business_id", S.biz.id));
        toast("Horario guardado y publicado en la web"); route();
      } catch (err) { fail(err); }
    });

    const fe = $("#fe");
    fe.closed.addEventListener("change", () => { $("#exhours").hidden = fe.closed.checked; });
    fe.addEventListener("submit", async (e) => {
      e.preventDefault();
      const from = fe.from.value, to = fe.to.value || from;
      if (!from || to < from) return toast("Revisa las fechas", { error: true });
      if (!fe.closed.checked && (!fe.opens.value || !fe.closes.value || fe.opens.value >= fe.closes.value)) return toast("Revisa las horas", { error: true });
      const days = [];
      for (let d = new Date(from + "T12:00:00"); d <= new Date(to + "T12:00:00") && days.length < 120; d.setDate(d.getDate() + 1)) days.push(d.toISOString().slice(0, 10));
      const rows = days.map((day) => ({ business_id: S.biz.id, day: day, closed: fe.closed.checked, opens: fe.closed.checked ? null : fe.opens.value, closes: fe.closed.checked ? null : fe.closes.value, note: fe.note.value.trim() }));
      try { await q(S.sb.from("hours_exceptions").upsert(rows, { onConflict: "business_id,day" })); toast(days.length + " día(s) añadidos"); route(); } catch (err) { fail(err); }
    });
    main.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-delexc]"); if (!b) return;
      try { await q(S.sb.from("hours_exceptions").delete().eq("id", b.closest(".item").dataset.id)); route(); } catch (err) { fail(err); }
    });

    $("#fb").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      if (f.banner_start.value && f.banner_end.value && f.banner_end.value < f.banner_start.value) return toast("La fecha final es anterior a la inicial", { error: true });
      saveInfo({ banner_text: f.banner_text.value.trim(), banner_start: f.banner_start.value || null, banner_end: f.banner_end.value || null }, "Aviso guardado");
    });
    $("#bclear").onclick = () => saveInfo({ banner_text: "", banner_start: null, banner_end: null }, "Aviso quitado");

    $("#pdf").addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      if (file.type !== "application/pdf") return toast("Tiene que ser un PDF", { error: true });
      if (file.size > 10 * 1024 * 1024) return toast("El PDF pesa más de 10 MB", { error: true });
      try { const up = await uploadFile("carta", file, "pdf", "application/pdf"); await saveInfo({ menu_pdf_url: up.url }, "Carta nueva publicada en la web"); }
      catch (err) { fail(err); }
    });

    if (isEditor()) {
      $("#exjson").onclick = async () => {
        try { const data = await q(S.sb.rpc("export_business", { p_business: S.biz.id })); download("bloom-datos-" + todayISO() + ".json", JSON.stringify(data, null, 2), "application/json"); }
        catch (err) { fail(err); }
      };
      $("#excsv").onclick = async () => {
        try {
          const [cats, prods] = await Promise.all([db.categories(), db.products()]);
          const cell = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
          const lines = [["Categoría", "Producto", "Descripción", "Precio", "Activo", "Etiquetas", "Alérgenos"].map(cell).join(";")];
          prods.forEach((p) => {
            const c = cats.find((x) => x.id === p.category_id);
            lines.push([c ? c.name : "", p.name, p.description, p.price == null ? "" : String(p.price).replace(".", ","), p.active ? "sí" : "no",
              p.tags.map((t) => TAGS[t]).join(", "), p.allergens.map((a) => ALLERGENS[a]).join(", ")].map(cell).join(";"));
          });
          download("bloom-carta-" + todayISO() + ".csv", "﻿" + lines.join("\r\n"), "text/csv");
        } catch (err) { fail(err); }
      };
    }
  }

  // =========================================================
  // ACTIVIDAD
  // =========================================================
  async function pageActivity(main) {
    const rows = await db.activity(30);
    main.innerHTML = '<h1>Actividad</h1><p class="muted">Todo lo que se cambia queda registrado: quién, qué, antes y después. No se puede borrar.</p><section class="card" id="feedbox">' + feed(rows) + "</section>" +
      (rows.length === 30 ? '<button class="btn btn--ghost btn--block" id="more">Ver más</button>' : "");
    let last = rows.length ? rows[rows.length - 1].id : null;
    const more = $("#more");
    if (more) more.onclick = async () => {
      try {
        const next = await db.activity(30, last);
        if (next.length) { last = next[next.length - 1].id; $("#feedbox").insertAdjacentHTML("beforeend", feed(next)); }
        if (next.length < 30) more.remove();
      } catch (e) { fail(e); }
    };
  }

  // =========================================================
  // EQUIPO
  // =========================================================
  async function pageTeam(main) {
    const members = await db.members();
    const canManage = (m) => isOwner() || (S.role === "manager" && m.role === "staff");
    main.innerHTML = '<h1>Equipo</h1>' +
      '<p class="muted"><b>Propietario:</b> todo. <b>Encargado:</b> todo menos facturación y gestionar propietarios y encargados. <b>Empleado:</b> ve la carta y marca agotados (en la fase 2 también tareas y temperaturas).</p>' +
      '<ul class="list">' + members.map((m) =>
        '<li class="item" data-id="' + m.id + '"><div class="item__body"><b>' + esc(m.display_name || "Sin nombre") + "</b>" + (m.user_id === S.user.id ? ' <span class="pill pill--rosa">Tú</span>' : "") +
        '<div class="item__meta"><span class="muted">' + ROLES[m.role] + "</span></div></div>" +
        (canManage(m) && m.user_id !== S.user.id ? '<div class="item__side row"><select data-role aria-label="Rol de ' + esc(m.display_name) + '">' +
          Object.keys(ROLES).filter((r) => isOwner() || r === "staff").map((r) => '<option value="' + r + '"' + (r === m.role ? " selected" : "") + ">" + ROLES[r] + "</option>").join("") +
          '</select><button class="iconbtn" data-remove aria-label="Quitar del equipo">✕</button></div>' : "") + "</li>").join("") + "</ul>" +
      '<form class="card stack" id="fadd" style="margin-top:16px"><h2>Añadir a alguien</h2>' +
      '<p class="hint">1) En Supabase → Authentication → Users → «Invite user», invita a la persona por email. 2) Cuando haya creado su contraseña, añádela aquí.</p>' +
      '<div class="grid grid--2"><label class="field"><span>Email</span><input type="email" name="email" required></label>' +
      '<label class="field"><span>Nombre</span><input type="text" name="name" maxlength="60"></label></div>' +
      '<label class="field"><span>Rol</span><select name="role">' + Object.keys(ROLES).filter((r) => isOwner() || r === "staff").map((r) => '<option value="' + r + '"' + (r === "staff" ? " selected" : "") + ">" + ROLES[r] + "</option>").join("") + "</select></label>" +
      '<div class="row" style="justify-content:flex-end"><button class="btn">Añadir</button></div></form>';

    main.addEventListener("change", async (e) => {
      if (!e.target.hasAttribute("data-role")) return;
      const id = e.target.closest(".item").dataset.id;
      try { await q(S.sb.from("memberships").update({ role: e.target.value }).eq("id", id)); toast("Rol cambiado"); route(); } catch (err) { fail(err); route(); }
    });
    main.addEventListener("click", async (e) => {
      if (!e.target.closest("[data-remove]")) return;
      const m = members.find((x) => x.id === e.target.closest(".item").dataset.id);
      if (!(await confirmBox("¿Quitar a " + (m.display_name || "esta persona") + "?", "Dejará de tener acceso a este negocio. Su cuenta sigue existiendo.", "Quitar", true))) return;
      try { await q(S.sb.from("memberships").delete().eq("id", m.id)); toast("Quitado del equipo"); route(); } catch (err) { fail(err); }
    });
    $("#fadd").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      try { await q(S.sb.rpc("add_member_by_email", { p_business: S.biz.id, p_email: f.email.value.trim(), p_role: f.role.value, p_name: f.name.value.trim() })); toast("Añadido al equipo"); route(); }
      catch (err) { fail(err); }
    });
  }

  boot().catch(fail);
})();
