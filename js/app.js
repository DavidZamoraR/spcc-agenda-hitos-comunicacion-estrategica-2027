/* Arranque: KPIs, filtros, ficha y enlace entre vistas. */
(function () {
  "use strict";
  const A = window.AG;
  const { D, estado, esc } = A;
  const V = A.vistas;

  /* ---------------- KPIs y tarjetas ---------------- */
  const nA = D.hitos.filter(h => h.prioridad === "A").length;
  d3.select("#kpis").html([
    [D.hitos.length, "fechas con fuente, entre internacionales, nacionales, distritales y de gestión"],
    [nA, "hitos de prioridad A"],
    [D.lineas.length, "líneas estratégicas de toda la Secretaría"],
    [D.proyectos.length, "proyectos de inversión (BP)"],
  ].map(([n, t]) => `<div><strong>${n}</strong><span>${t}</span></div>`).join(""));

  const conMensaje = D.hitos.filter(h => h.mensaje_clave).length;
  const estimadas = D.hitos.filter(h => h.confianza === "baja");
  d3.select("#validar").html(`
    <div class="tarjeta"><div class="num">${nA}</div><h3>Hitos A</h3>
      <p>¿Son estas las fechas en las que la Secretaría debe concentrar su comunicación en 2027?</p>
      <button type="button" id="v-a">Ver solo los A</button></div>
    <div class="tarjeta"><div class="num">${conMensaje}</div><h3>Mensajes en borrador</h3>
      <p>Mensaje clave, antelación de piezas (A: 4 semanas, B: 2, C: 1) y canales. Son una propuesta para corregir.</p>
      <button type="button" id="v-msg">Ir a la tabla</button></div>
    <div class="tarjeta"><div class="num">${estimadas.length}</div><h3>Fechas por confirmar</h3>
      <p>Son estimaciones (rayadas en el calendario) que hay que confirmar con quien organiza cada evento.</p>
      <button type="button" id="v-est">Ver cuáles son</button></div>`);
  d3.select("#v-a").on("click", () => { estado.prioridades = new Set(["A"]); A.avisar(); irA("#t-cal"); });
  d3.select("#v-msg").on("click", () => irA("#t-tabla"));
  d3.select("#v-est").on("click", () => A.abrirLista("Fechas por confirmar", estimadas.slice().sort((a, b) => d3.ascending(a.fecha, b.fecha)), ["Estimaciones con confianza baja"]));

  function irA(sel) {
    const el = document.querySelector(sel);
    const barra = document.getElementById("filtros").offsetHeight;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - barra - 16, behavior: "smooth" });
  }

  /* ---------------- Filtros ---------------- */
  d3.select("#f-prioridad").selectAll("button").data(["A", "B", "C"]).join("button")
    .attr("type", "button").attr("class", "chip")
    .html(p => `<span class="punto" style="background:${A.COLOR_PRIORIDAD[p]}"></span>${p}`)
    .attr("title", p => A.NOMBRE_PRIORIDAD[p])
    .on("click", (ev, p) => { estado.prioridades.has(p) ? estado.prioridades.delete(p) : estado.prioridades.add(p); A.avisar(); });

  d3.select("#f-dimension").selectAll("button").data(A.DIMENSIONES).join("button")
    .attr("type", "button").attr("class", "chip").text(d => d[1])
    .on("click", (ev, d) => {
      const todas = estado.dimensiones.size === A.DIMENSIONES.length;
      // Primer clic con todas activas: deja solo esa. Después alterna.
      if (todas) estado.dimensiones = new Set([d[0]]);
      else if (estado.dimensiones.has(d[0])) { estado.dimensiones.delete(d[0]); if (!estado.dimensiones.size) estado.dimensiones = new Set(A.DIMENSIONES.map(x => x[0])); }
      else estado.dimensiones.add(d[0]);
      A.avisar();
    });

  const selBp = d3.select("#f-bp");
  selBp.selectAll("option").data([["", "Todos"], ...A.ORDEN_BP.map(c => [c, `${c} · ${A.CORTO_BP[c]}`])]).join("option")
    .attr("value", d => d[0]).text(d => d[1]);
  selBp.on("change", function () { estado.bp = this.value; estado.linea = ""; A.avisar(); });

  const selLinea = d3.select("#f-linea");
  selLinea.on("change", function () { estado.linea = this.value; A.avisar(); });
  function opcionesLinea() {
    const bps = estado.bp ? [estado.bp] : A.ORDEN_BP;
    selLinea.selectAll("*").remove();
    selLinea.append("option").attr("value", "").text("Todas");
    bps.forEach(bp => {
      const og = selLinea.append("optgroup").attr("label", `${bp} · ${A.CORTO_BP[bp]}`);
      D.lineas.filter(l => l.proyecto_bp === bp).forEach(l => og.append("option").attr("value", l.codigo).text(`${l.codigo} · ${l.linea}`));
    });
    selLinea.property("value", estado.linea);
  }

  let espera;
  d3.select("#f-q").on("input", function () { clearTimeout(espera); const v = this.value; espera = setTimeout(() => { estado.q = v.trim(); A.avisar(); }, 180); });
  d3.select("#f-limpiar").on("click", () => {
    estado.prioridades = new Set(["A", "B"]);
    estado.dimensiones = new Set(A.DIMENSIONES.map(d => d[0]));
    estado.bp = ""; estado.linea = ""; estado.q = "";
    d3.select("#f-q").property("value", "");
    A.avisar();
  });

  const filtros = d3.select("#filtros");
  const plegar = d3.select("#f-plegar");
  if (window.matchMedia("(max-width: 720px)").matches) filtros.classed("plegados", true);
  plegar.on("click", () => {
    const plegado = !filtros.classed("plegados");
    filtros.classed("plegados", plegado);
    plegar.attr("aria-expanded", String(!plegado)).text(plegado ? "Filtros ▾" : "Filtros ▴");
  });

  function sincronizarFiltros() {
    d3.selectAll("#f-prioridad .chip").attr("aria-pressed", p => String(estado.prioridades.has(p)));
    d3.selectAll("#f-dimension .chip").attr("aria-pressed", d => String(estado.dimensiones.has(d[0])));
    selBp.property("value", estado.bp);
    opcionesLinea();
    const n = A.filtrados().length;
    const activos = (estado.bp ? 1 : 0) + (estado.linea ? 1 : 0) + (estado.q ? 1 : 0)
      + (estado.dimensiones.size < A.DIMENSIONES.length ? 1 : 0);
    d3.select("#f-contador").text(`${n} de ${D.hitos.length} hitos${activos ? ` · ${activos} filtro${activos > 1 ? "s" : ""}` : ""}`);
  }

  /* ---------------- Ficha ---------------- */
  const ficha = d3.select("#ficha");
  const contenido = d3.select("#ficha-contenido");
  let foco = null;

  function abrirPanel() {
    if (!ficha.classed("abierta")) foco = document.activeElement;
    ficha.classed("abierta", true).attr("aria-hidden", "false");
    ficha.node().scrollTop = 0;
    ficha.node().focus({ preventScroll: true });
  }
  function cerrarFicha() {
    ficha.classed("abierta", false).attr("aria-hidden", "true");
    const habia = estado.seleccion;
    estado.seleccion = null;
    history.replaceState(null, "", location.pathname + location.search);
    if (habia) V.calendario();
    if (foco && document.contains(foco)) foco.focus({ preventScroll: true });
  }
  d3.select("#ficha-cerrar").on("click", cerrarFicha);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && ficha.classed("abierta")) cerrarFicha(); });

  A.abrirFicha = function (id) {
    const h = A.hitoPorId.get(id);
    if (!h) return;
    estado.seleccion = id;
    history.replaceState(null, "", `#${id}`);
    const piezas = A.inicioPiezas(h);
    const festivo = A.festivoPorFecha.get(h.fecha);
    const lineas = h.lineas.map(c => A.lineaPorCodigo.get(c)).filter(Boolean);
    const esGestion = h.ambito === "gestion";
    contenido.html(`
      <p class="f-fecha">${A.rango(h)} · ${h.dia_semana}${festivo ? ` · festivo (${esc(festivo)})` : ""}</p>
      <h3 id="ficha-titulo">${esc(h.nombre)}</h3>
      <div class="f-insignias">
        <span class="prio prio-${h.prioridad}" title="${A.NOMBRE_PRIORIDAD[h.prioridad]}">${h.prioridad}</span>
        <span class="etiqueta">${A.NOMBRE_DIMENSION[h.dimension] || h.dimension}</span>
        <span class="etiqueta">${A.NOMBRE_AMBITO[h.ambito] || h.ambito}</span>
        ${h.sensible ? '<span class="etiqueta sensible">fecha sensible</span>' : ""}
        <span class="conf conf-${h.confianza}">confianza ${h.confianza}</span>
      </div>
      ${esGestion ? `<p class="suave">Hito de gestión: aplica a todas las líneas.${h.franja ? " En el calendario se ve como franja de contexto." : ""}</p>` : `
      <div class="comunicacion">
        <h4>Mensaje clave <span class="borrador">borrador</span></h4>
        <p class="mensaje">${h.mensaje_clave ? esc(h.mensaje_clave) : "Sin mensaje todavía."}</p>
        <div class="f-seccion">
          <h4>Piezas desde</h4>
          <p>${piezas ? `${A.fechaLarga(piezas)} <span class="suave">(${h.antelacion_semanas} semana${h.antelacion_semanas > 1 ? "s" : ""} antes)</span>` : "—"}</p>
        </div>
        <div class="f-seccion">
          <h4>Canales sugeridos</h4>
          <div class="chips-canales">${h.canales.map(c => `<span class="etiqueta">${A.NOMBRE_CANAL[c] || c}</span>`).join("")}</div>
        </div>
      </div>`}
      ${h.justificacion ? `<div class="f-seccion"><h4>Por qué importa</h4><p>${esc(h.justificacion)}</p></div>` : ""}
      ${h.nota ? `<div class="f-seccion"><h4>Nota</h4><p class="suave">${esc(h.nota)}</p></div>` : ""}
      ${lineas.length ? `<div class="f-seccion"><h4>Líneas estratégicas (${lineas.length})</h4><ul class="f-lineas">${lineas.map(l =>
        `<li><code>${l.codigo}</code><span>${esc(l.linea)}<br><small>${l.proyecto_bp} · ${esc(A.CORTO_BP[l.proyecto_bp])}</small></span></li>`).join("")}</ul></div>` : ""}
      <div class="f-seccion"><h4>Fuente</h4><p class="suave">${esc(h.fuente_norma)}</p>
        ${h.fuente_url ? `<p><a href="${esc(h.fuente_url)}" target="_blank" rel="noopener noreferrer">Ver fuente ↗</a></p>` : ""}</div>`);
    abrirPanel();
    V.calendario();
  };

  A.abrirLista = function (titulo, hitos, contexto) {
    if (estado.seleccion) { estado.seleccion = null; V.calendario(); }
    contenido.html(`
      <p class="f-fecha">${hitos.length} hito${hitos.length === 1 ? "" : "s"}</p>
      <h3 id="ficha-titulo">${esc(titulo)}</h3>
      ${(contexto || []).map(c => `<p class="suave">${esc(c)}</p>`).join("")}
      <ul class="f-lista-dia f-seccion"></ul>`);
    contenido.select(".f-lista-dia").selectAll("li").data(hitos).join("li")
      .append("button").attr("type", "button")
      .html(h => `<span class="prio prio-${h.prioridad}">${h.prioridad}</span><span><span class="suave" style="font-family:var(--mono);font-size:12px">${A.rango(h)}</span><br>${esc(h.nombre)}</span>`)
      .on("click", (ev, h) => A.abrirFicha(h.id));
    abrirPanel();
  };

  /* ---------------- Ciclo ---------------- */
  function dibujar() {
    sincronizarFiltros();
    V.calendario();
    V.proyectos();
    V.red();
    V.matriz();
    V.tabla();
  }
  A.alCambiar(dibujar);

  V.patrones();
  V.leyendaCalendario();
  V.leyendaMatriz();
  d3.select("#pie-fuente-bp").text(`${D.meta.fuente_proyectos} (solo la estructura del Plan de Desarrollo y los productos MGA, sin cifras)`);
  d3.select("#pie-generado").text(`Datos generados el ${A.fechaLarga(D.meta.generado)} de ${D.meta.generado.slice(0, 4)}.`);
  dibujar();

  let ancho = window.innerWidth;
  let rz;
  window.addEventListener("resize", () => {
    if (window.innerWidth === ancho) return; // el celular cambia el alto al hacer scroll
    ancho = window.innerWidth;
    clearTimeout(rz); rz = setTimeout(() => { V.red(); V.matriz(); }, 150);
  });

  const inicial = location.hash.slice(1);
  if (A.hitoPorId.has(inicial)) A.abrirFicha(inicial);
})();
