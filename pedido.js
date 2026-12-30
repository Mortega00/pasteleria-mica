/* PEDIDO
   Arriba, las cuentas y el mensaje (sin pantalla: se prueban con node).
   Abajo, el catálogo y el panel de pedido. Lo usan los tres bocetos.
   No hay servidor, cobro ni stock: todo termina en un mensaje de WhatsApp. El pedido vive en la pestaña: aguanta una
   recarga y se pierde al cerrarla. */
var PEDIDO = (function () {
  "use strict";
  var MAX = 999;
  var limitar = function (n) { return Math.max(0, Math.min(MAX, Math.floor(Number(n)) || 0)); };
  var pesos = function (n) { return "$ " + n.toLocaleString("es-AR"); };
  var conPrecio = function (p) { return typeof p.precio === "number" && p.precio > 0; };

  var resumir = function (productos, cant) {
    var lineas = productos.filter(function (p) { return p.visible && limitar(cant[p.id]); })
      .map(function (p) { return { p: p, n: limitar(cant[p.id]) }; });
    var completo = lineas.length > 0 && lineas.every(function (l) { return conPrecio(l.p); });
    return {
      lineas: lineas,
      unidades: lineas.reduce(function (t, l) { return t + l.n; }, 0),
      /* Un total a medias engaña: solo existe si todo lo elegido tiene precio */
      total: completo ? lineas.reduce(function (t, l) { return t + l.n * l.p.precio; }, 0) : null
    };
  };

  /* El mensaje llega completo: quién, qué, entrega y pago */
  var mensaje = function (r, datos) {
    datos = datos || {};
    var v = function (k) { return String(datos[k] || "").trim(); };
    var quien = (v("nombre") ? ", soy " + v("nombre") : "") + (v("comercio") ? (v("nombre") ? " de " : ", te escribo de ") + v("comercio") : "");
    var t = ["Hola Mica" + quien + ". Quiero hacer este pedido:", ""];
    r.lineas.forEach(function (l) {
      t.push("• " + l.n + " x " + l.p.nombre + (conPrecio(l.p) ? " (" + pesos(l.p.precio) + " c/u) = " + pesos(l.n * l.p.precio) : ""));
    });
    t.push("", "*Unidades:* " + r.unidades);
    if (r.total !== null) t.push("*Total:* " + pesos(r.total));
    [["Entrega", "entrega"], ["Zona", "zona"], ["Forma de pago", "pago"], ["Aclaraciones", "nota"]].forEach(function (x) {
      if (v(x[1])) t.push("*" + x[0] + ":* " + v(x[1]));
    });
    t.push("", r.total !== null ? "¿Me confirmás disponibilidad?" : "¿Me confirmás precio y disponibilidad?");
    return t.join("\n");
  };
  return { MAX: MAX, limitar: limitar, pesos: pesos, conPrecio: conPrecio, resumir: resumir, mensaje: mensaje };
})();
if (typeof module !== "undefined") module.exports = PEDIDO;

if (typeof document !== "undefined") (function () {
  "use strict";
  var C = window.CATALOGO, S = window.SITIO, CLAVE = "pedido-pasteleria-mica";
  var $ = function (id) { return document.getElementById(id); };
  var crear = function (tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto !== undefined) e.textContent = texto;
    return e;
  };
  var productos = C.productos.filter(function (p) { return p.visible; });
  var cant = {}, vistas = {}, borrado = null, form = $("datos-pedido"), RAIZ = document.documentElement.dataset.raiz || "";
  try {
    var g = JSON.parse(sessionStorage.getItem(CLAVE)) || {};
    productos.forEach(function (p) { var n = PEDIDO.limitar(g[p.id]); if (n) cant[p.id] = n; });
  } catch (e) { cant = {}; }

  var plural = function (n, uno, varios) { return n + " " + (n === 1 ? uno : varios); };
  var avisar = function (t) { $("avisos").textContent = t; };

  /* − cantidad +   La cantidad también se escribe: un kiosco no toca + veinte veces */
  var contador = function (p) {
    var caja = crear("div", "contador"), menos = crear("button", "", "−"), campo = crear("input"), mas = crear("button", "", "+");
    menos.type = mas.type = "button";
    menos.setAttribute("aria-label", "Sacar uno: " + p.nombre);
    mas.setAttribute("aria-label", "Sumar uno: " + p.nombre);
    campo.type = "text"; campo.inputMode = "numeric"; campo.maxLength = 3; campo.autocomplete = "off";
    campo.setAttribute("aria-label", "Cantidad de " + p.nombre);
    menos.addEventListener("click", function () { poner(p, (cant[p.id] || 0) - 1); });
    mas.addEventListener("click", function () { poner(p, (cant[p.id] || 0) + 1); });
    campo.addEventListener("focus", function () { campo.select(); });
    campo.addEventListener("input", function () { campo.value = campo.value.replace(/\D/g, ""); });
    campo.addEventListener("change", function () { poner(p, campo.value); });
    campo.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); campo.blur(); } });
    caja.append(menos, campo, mas);
    caja.pintar = function () {
      var n = cant[p.id] || 0;
      campo.value = n; mas.disabled = n >= PEDIDO.MAX;
      /* aria-disabled y no disabled: así el foco no se pierde al llegar a cero */
      menos.setAttribute("aria-disabled", String(!n));
      caja.classList.toggle("con", n > 0);
    };
    return caja;
  };

  function poner(p, n) {
    var antes = cant[p.id] || 0;
    n = PEDIDO.limitar(n);
    if (n) cant[p.id] = n; else delete cant[p.id];
    borrado = null;
    if (n !== antes) avisar(p.nombre + ": " + (n || "quitado del pedido"));
    pintar();
    if (n && !antes) {
      var s = vistas[p.id].sello;
      s.classList.remove("estampa"); void s.offsetWidth; s.classList.add("estampa");
    }
  }

  /* Catálogo */
  C.categorias.forEach(function (c) {
    var lista = productos.filter(function (p) { return p.categoria === c.id; });
    if (!lista.length) return;
    var caja = crear("section", "categoria"), h = crear("h2", "", c.nombre), ul = crear("ul", "productos");
    h.id = "cat-" + c.id; caja.setAttribute("aria-labelledby", h.id);
    lista.forEach(function (p) {
      var li = crear("li", "producto"), foto = crear("div", "producto-foto"), t = crear("div", "producto-texto"), sello = crear("span", "sello-cantidad"), cont = contador(p);
      li.id = "p-" + p.id;
      if (p.foto) {
        var img = crear("img");
        img.src = RAIZ + "img/" + p.foto + ".webp"; img.alt = p.alt; img.width = 680; img.height = 453; img.loading = "lazy"; img.decoding = "async";
        foto.append(img);
        if (p.temporal) { foto.classList.add("foto-temp"); foto.append(crear("i", "", "Foto ilustrativa")); }
      } else {
        foto.classList.add("sin-foto");
        foto.append(crear("span", "", window.NEGOCIO.borrador ? "[A COMPLETAR] Foto" : p.nombre));
      }
      sello.setAttribute("aria-hidden", "true");
      foto.append(sello);
      t.append(crear("h3", "", p.nombre), crear("p", "", p.detalle));
      if (PEDIDO.conPrecio(p)) t.append(crear("p", "precio", PEDIDO.pesos(p.precio)));
      t.append(cont); li.append(foto, t); ul.append(li);
      vistas[p.id] = { li: li, sello: sello, contador: cont };
    });
    caja.append(h, ul); $("productos").append(caja);
  });
  if (productos.some(PEDIDO.conPrecio)) $("nota-precios").textContent = productos.every(PEDIDO.conPrecio) ? "Precios por unidad. Mica te confirma disponibilidad por chat." : "Precios por unidad. Los que faltan te los pasa Mica por chat.";

  function pintar() {
    var r = PEDIDO.resumir(productos, cant);
    try { sessionStorage.setItem(CLAVE, JSON.stringify(cant)); } catch (e) { /* sin almacenamiento igual funciona */ }
    productos.forEach(function (p) {
      var v = vistas[p.id], n = cant[p.id] || 0;
      v.contador.pintar(); v.li.classList.toggle("elegido", n > 0);
      v.sello.textContent = n ? "×" + n : "";
    });
    $("barra").hidden = !r.unidades;
    document.body.classList.toggle("con-barra", r.unidades > 0);
    $("barra-texto").textContent = plural(r.unidades, "unidad", "unidades");
    $("barra-detalle").textContent = r.total !== null ? PEDIDO.pesos(r.total) : plural(r.lineas.length, "producto", "productos");

    /* Renglones: se conservan los que ya están para no perder el foco */
    var ul = $("renglones"), vivos = {};
    r.lineas.forEach(function (l) { vivos[l.p.id] = true; });
    Array.prototype.slice.call(ul.children).forEach(function (li) {
      if (vivos[li.dataset.id]) return;
      var tenia = li.contains(document.activeElement);
      li.remove();
      if (tenia) $("t-pedido").focus();
    });
    r.lineas.forEach(function (l) {
      var li = ul.querySelector('[data-id="' + l.p.id + '"]');
      if (!li) {
        li = crear("li"); li.dataset.id = l.p.id; li.contador = contador(l.p);
        li.append(crear("span", "", l.p.nombre), li.contador);
      }
      if (!li.parentNode) ul.append(li);
      li.contador.pintar();
    });
    $("pedido-lleno").hidden = !r.unidades;
    $("pedido-vacio").hidden = r.unidades > 0;
    $("deshacer").hidden = !borrado;
    $("total").hidden = r.total === null;
    if (r.total !== null) $("total-valor").textContent = PEDIDO.pesos(r.total);
    dibujarCaja(r);
    escribir(r);
  }

  /* Solo boceto B: la caja se va llenando con lo elegido */
  var enCaja = {};
  function dibujarCaja(r) {
    var caja = $("caja");
    if (!caja) return;
    caja.textContent = "";
    r.lineas.forEach(function (l) {
      var c = crear("span", "hueco" + (enCaja[l.p.id] ? "" : " cae"));
      if (l.p.foto) { var i = crear("img"); i.src = RAIZ + "img/" + l.p.foto + ".webp"; i.alt = ""; c.append(i); }
      else c.append(crear("em", "", l.p.nombre));
      c.append(crear("b", "", "×" + l.n)); caja.append(c);
    });
    enCaja = {}; r.lineas.forEach(function (l) { enCaja[l.p.id] = true; });
    for (var k = r.lineas.length; k < productos.length; k++) caja.append(crear("span", "hueco libre"));
  }

  /* Entrega y pago salen de datos.js */
  [["entrega", "entregas"], ["pago", "pagos"]].forEach(function (x) {
    window.NEGOCIO[x[1]].forEach(function (texto) {
      var l = crear("label", "opcion"), i = crear("input");
      i.type = "radio"; i.name = x[0]; i.value = texto;
      l.append(i, crear("span", "", texto)); $("op-" + x[0]).append(l);
    });
  });
  var datos = function () {
    var o = {};
    ["nombre", "comercio", "zona", "entrega", "pago", "nota"].forEach(function (k) { o[k] = form.elements[k].value; });
    return o;
  };
  var ultimo = "";
  function escribir(r) {
    var texto = PEDIDO.mensaje(r || PEDIDO.resumir(productos, cant), datos());
    ultimo = texto;
    /* En pantalla, *así* se ve en negrita, igual que en WhatsApp */
    $("mensaje").textContent = "";
    texto.split(/\*([^*\n]+)\*/).forEach(function (t, i) { $("mensaje").append(i % 2 ? crear("strong", "", t) : t); });
    $("enviar").href = S.enlace(texto);
    $("despues").hidden = true;
  }

  /* Faltantes: se marcan recién al enviar, y se borran al completar */
  var FALTA = { nombre: "Escribí tu nombre.", entrega: "Elegí cómo lo recibís.", pago: "Elegí una forma de pago." };
  var marcar = function (k, si) {
    $("error-" + k).textContent = si ? FALTA[k] : "";
    var campos = form.querySelectorAll('[name="' + k + '"]');
    Array.prototype.forEach.call(campos, function (c) { if (si) c.setAttribute("aria-invalid", "true"); else c.removeAttribute("aria-invalid"); });
    return campos[0];
  };
  form.addEventListener("input", function (e) { if (FALTA[e.target.name] && e.target.value.trim()) marcar(e.target.name, false); escribir(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  $("enviar").addEventListener("click", function (e) {
    var d = datos(), primero = null;
    Object.keys(FALTA).forEach(function (k) { var c = marcar(k, !d[k].trim()); if (!d[k].trim() && !primero) primero = c; });
    if (primero) { e.preventDefault(); primero.focus(); return; }
    $("despues").hidden = false; $("estado").textContent = "";
  });
  $("copiar").addEventListener("click", function () {
    S.copiar(ultimo).then(function (si) {
      $("estado").textContent = si ? "Mensaje copiado." : "Seleccioná el mensaje y copialo a mano.";
      if (!si && $("vista")) $("vista").open = true;
    });
  });

  $("vaciar").addEventListener("click", function () { borrado = cant; cant = {}; pintar(); avisar("Pedido vacío"); $("deshacer").focus(); });
  $("deshacer").addEventListener("click", function () { cant = borrado || {}; borrado = null; pintar(); avisar("Pedido recuperado"); $("t-pedido").focus(); });
  $("ir-pedido").addEventListener("click", function () { $("pedido").scrollIntoView(); $("t-pedido").focus({ preventScroll: true }); });
  /* La barra se va cuando el panel ya está a la vista */
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) {
    document.body.classList.toggle("viendo-pedido", e[0].isIntersecting);
  }, { rootMargin: "0px 0px -30% 0px" }).observe($("pedido"));

  pintar();
  /* pedidos/#p-brownie-nuez: la lista se dibuja recién ahora */
  var destino = /^#p-/.test(location.hash) && $(location.hash.slice(1));
  if (destino) destino.scrollIntoView();
})();
