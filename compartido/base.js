/* BASE: datos, contacto, menú y copiar. Lee window.NEGOCIO (datos.js). */
window.SITIO = (function () {
  "use strict";
  var d = window.NEGOCIO;
  var todos = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var wa = String(d.whatsapp || "").replace(/\D/g, "");
  if (!/^549\d{10}$/.test(wa)) wa = "";
  /* Sin número, WhatsApp abre igual con el mensaje y se elige el contacto */
  var enlace = function (texto) { return "https://wa.me/" + wa + "?text=" + encodeURIComponent(texto); };

  todos("[data-mensaje]").forEach(function (a) { a.href = enlace(a.dataset.mensaje); a.target = "_blank"; a.rel = "noopener"; });
  todos("[data-solo-wa]").forEach(function (e) { e.hidden = !wa && !d.borrador; });

  /* Publicado, el link queda corto: /pedidos/ en vez de /pedidos/index.html */
  if (/^http/.test(location.protocol)) todos("a[href*='pedidos/index.html']").forEach(function (a) { a.setAttribute("href", a.getAttribute("href").replace("pedidos/index.html", "pedidos/")); });

  /* Pendientes: en borrador se señalan, publicados desaparecen */
  todos("[data-dato]").forEach(function (e) {
    var v = d[e.dataset.dato], fila = e.closest("[data-fila]") || e;
    if (v) e.textContent = v;
    else if (d.borrador) { e.textContent = "[A COMPLETAR]" + (e.dataset.falta ? " " + e.dataset.falta : ""); e.classList.add("pendiente"); }
    fila.hidden = !v && !d.borrador;
  });
  var lista = document.getElementById("lista-preguntas");
  if (lista) d.preguntas.forEach(function (q) {
    if (!q.r && !d.borrador) return;
    var caja = document.createElement("details"), s = document.createElement("summary"), p = document.createElement("p");
    s.textContent = q.p; p.textContent = q.r || "[A COMPLETAR] Respuesta de Mica";
    if (!q.r) p.className = "pendiente";
    caja.append(s, p); lista.append(caja);
  });

  /* Muestra de productos en la home: cada uno lleva a su lugar en el pedido */
  var muestra = document.getElementById("muestra"), raiz = document.documentElement.dataset.raiz || "";
  if (muestra) window.CATALOGO.productos.forEach(function (p) {
    if (!p.visible || !p.foto) return;
    var li = document.createElement("li"), a = document.createElement("a"), i = document.createElement("img"), b = document.createElement("b");
    a.href = "pedidos/index.html#p-" + p.id; i.src = raiz + "img/" + p.foto + ".webp"; i.alt = ""; i.width = 680; i.height = 453; i.loading = "lazy";
    b.textContent = p.nombre; a.append(i, b); if (p.temporal) { var av = document.createElement("i"); av.textContent = "Foto ilustrativa"; a.classList.add("foto-temp"); a.append(av); } li.append(a); muestra.append(li);
  });

  /* Menú del celular */
  var boton = document.getElementById("abrir-menu"), menu = document.getElementById("menu");
  if (boton) (function () {
  var poner = function (si) {
    menu.classList.toggle("abierto", si);
    boton.setAttribute("aria-expanded", String(si));
    boton.setAttribute("aria-label", si ? "Cerrar menú" : "Abrir menú");
  };
  boton.addEventListener("click", function () { poner(!menu.classList.contains("abierto")); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) poner(false); });
  document.addEventListener("click", function (e) { if (!e.target.closest(".cabecera")) poner(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menu.classList.contains("abierto")) { poner(false); boton.focus(); }
  });

  })();

  /* Copiar, con respaldo para cuando el navegador no da permiso */
  var copiar = function (texto) {
    var respaldo = function () {
      var a = document.createElement("textarea"), antes = document.activeElement, ok = false;
      a.value = texto; a.style.cssText = "position:fixed;opacity:0";
      document.body.append(a); a.select();
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      a.remove(); if (antes) antes.focus();
      return ok;
    };
    if (!navigator.clipboard) return Promise.resolve(respaldo());
    return navigator.clipboard.writeText(texto).then(function () { return true; }, respaldo);
  };
  return { enlace: enlace, copiar: copiar };
})();
