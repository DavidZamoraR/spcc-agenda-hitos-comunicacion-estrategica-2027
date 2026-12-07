/* Arranque: filtros, ficha y enlace entre vistas. */
(function () {
  "use strict";
  const A = window.AG;
  const { D, estado, esc } = A;
  const V = A.vistas;

  d3.select("#n-lineas").text(D.lineas.length);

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
    escribirHash();
    if (habia) V.calendario();
    if (foco && document.contains(foco)) foco.focus({ preventScroll: true });
  }
  d3.select("#ficha-cerrar").on("click", cerrarFicha);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && ficha.classed("abierta")) cerrarFicha(); });

  A.abrirFicha = function (id) {
    const h = A.hitoPorId.get(id);
    if (!h) return;
    estado.seleccion = id;
    escribirHash();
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
        <h4>Mensaje clave${h.mensaje_clave ? ' <span class="borrador">borrador</span>' : ""}</h4>
        ${h.mensaje_clave ? `<p class="mensaje">${esc(h.mensaje_clave)}</p>` : '<p class="suave">Por definir con Comunicación Estratégica.</p>'}
        <div class="f-seccion">
          <h4>Piezas desde</h4>
          <p>${piezas ? `${A.fechaLarga(piezas)} <span class="suave">(${h.antelacion_semanas} semana${h.antelacion_semanas > 1 ? "s" : ""} antes)</span>` : "—"}</p>
        </div>
        <div class="f-seccion">
          <h4>Canales sugeridos <span class="borrador">borrador</span></h4>
          <div class="chips-canales">${h.canales.map(c => `<span class="etiqueta">${A.NOMBRE_CANAL[c] || c}</span>`).join("")}</div>
        </div>
      </div>`}
      ${h.justificacion ? `<div class="f-seccion"><h4>Por qué importa</h4><p>${esc(h.justificacion)}</p></div>` : ""}
      ${h.nota ? `<div class="f-seccion"><h4>Nota</h4><p class="suave">${esc(h.nota)}</p></div>` : ""}
      ${lineas.length ? `<div class="f-seccion"><h4>Líneas estratégicas (${lineas.length})</h4><ul class="f-lineas">${lineas.map(l =>
        `<li><code>${l.codigo}</code><span>${esc(l.linea)}<br><small>${l.proyecto_bp} · ${esc(A.CORTO_BP[l.proyecto_bp])}</small></span></li>`).join("")}</ul></div>` : ""}
      <div class="f-seccion"><h4>Fuente</h4><p class="suave">${esc(h.fuente_norma)}</p>
        ${h.fuente_url ? `<p><a href="${esc(h.fuente_url)}" target="_blank" rel="noopener noreferrer">Ver fuente ↗</a></p>` : ""}</div>
      <div class="f-seccion f-acciones">
        <button type="button" class="boton" id="f-compartir">${navigator.share ? "Compartir este hito" : "Copiar enlace a este hito"}</button>
        <span class="suave" id="f-compartir-ok" aria-live="polite"></span>
      </div>`);
    d3.select("#f-compartir").on("click", () => compartir(h));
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

  async function compartir(h) {
    const url = location.href;
    const aviso = d3.select("#f-compartir-ok");
    try {
      if (navigator.share) { await navigator.share({ title: h.nombre, text: `${A.rango(h)} · ${h.nombre}`, url }); return; }
      await navigator.clipboard.writeText(url);
      aviso.text("Enlace copiado");
    } catch (e) {
      if (e && e.name === "AbortError") return; // el usuario cerró el menú de compartir
      aviso.text(url); // sin portapapeles: queda visible para copiarlo a mano
    }
  }

  /* ---------------- Estado en la URL (para compartir vistas filtradas) ---------------- */
  const PRIORIDADES_INICIALES = "AB";
  function escribirHash() {
    const q = new URLSearchParams();
    if (estado.seleccion) q.set("h", estado.seleccion);
    const pr = [...estado.prioridades].sort().join("");
    if (pr !== PRIORIDADES_INICIALES) q.set("p", pr || "-");
    if (estado.dimensiones.size < A.DIMENSIONES.length) q.set("d", [...estado.dimensiones].join(","));
    if (estado.bp) q.set("bp", estado.bp);
    if (estado.linea) q.set("l", estado.linea);
    if (estado.q) q.set("q", estado.q);
    const texto = q.toString();
    history.replaceState(null, "", texto ? `#${texto}` : location.pathname + location.search);
  }
  function leerHash() {
    const crudo = decodeURIComponent(location.hash.slice(1));
    if (!crudo) return null;
    if (A.hitoPorId.has(crudo)) return crudo; // enlaces viejos: #INT-07
    const q = new URLSearchParams(location.hash.slice(1));
    if (q.has("p")) estado.prioridades = new Set(q.get("p").split("").filter(x => "ABC".includes(x)));
    if (q.has("d")) {
      const validas = new Set(A.DIMENSIONES.map(d => d[0]));
      const ds = q.get("d").split(",").filter(x => validas.has(x));
      if (ds.length) estado.dimensiones = new Set(ds);
    }
    if (q.has("bp") && A.proyectoPorCodigo.has(q.get("bp"))) estado.bp = q.get("bp");
    if (q.has("l") && A.lineaPorCodigo.has(q.get("l"))) estado.linea = q.get("l");
    if (q.has("q")) { estado.q = q.get("q"); d3.select("#f-q").property("value", estado.q); }
    return A.hitoPorId.has(q.get("h")) ? q.get("h") : null;
  }

  d3.select("#f-csv").on("click", descargarExcel);

  /* ---------------- Excel para comentar ---------------- */
  function descargarExcel() {
    const col = (titulo, ancho, revision) => ({ titulo, ancho, revision });
    const columnas = [
      col("ID", 9), col("Fecha", 11), col("Hasta", 11), col("Día", 10), col("Hito", 46), col("Prioridad", 9),
      col("Dimensión", 15), col("Líneas estratégicas", 44), col("Proyectos BP", 16), col("Piezas desde", 12),
      col("Antelación (semanas)", 11), col("Canales sugeridos", 30), col("Confianza de la fecha", 11), col("Fuente", 36),
      col("¿Se mantiene?", 12, true), col("Rol de la Secretaría", 14, true), col("Prioridad propuesta", 12, true), col("Mensaje clave propuesto", 40, true),
      col("Antelación propuesta (semanas)", 13, true), col("Canales propuestos", 28, true), col("Comentarios", 40, true),
    ];
    const filas = A.filtrados().map(h => [
      h.id, h.fecha, h.fecha_fin || "", h.dia_semana, h.nombre, h.prioridad, A.NOMBRE_DIMENSION[h.dimension] || h.dimension,
      h.lineas.map(c => `${c} ${A.lineaPorCodigo.get(c).linea}`).join("\n"),
      [...new Set(h.lineas.map(c => A.lineaPorCodigo.get(c).proyecto_bp))].join("\n"),
      A.inicioPiezas(h) || "", h.antelacion_semanas ?? "", h.canales.map(c => A.NOMBRE_CANAL[c] || c).join(", "),
      h.confianza, h.fuente_url || h.fuente_norma, "", "", "", "", "", "", "",
    ]);
    const instrucciones = [
      ["Hitos 2027 · Subsecretaría de DDHH y Construcción de Paz · revisión"],
      [""],
      ["1. En la hoja «Hitos» cada fila es una fecha. Las columnas en amarillo son para tus comentarios."],
      ["2. «¿Se mantiene?», «Rol de la Secretaría» y «Prioridad propuesta» tienen lista desplegable. Deja vacío lo que no cambies."],
      ["   Rol: Lidera = la Secretaría hace la campaña · Acompaña = otra entidad lidera y nos sumamos · No participa = solo queda de referencia."],
      ["3. Prioridades: A = fechas ancla (las grandes del año, con campaña propia) · B = fechas de línea · C = fechas de contexto."],
      ["4. «Piezas desde» es la fecha sugerida para empezar a publicar; sale de la antelación de cada prioridad."],
      ["5. Cuando termines, devuelve el archivo con tus comentarios."],
      [""],
      [`Descargado el ${new Date().toLocaleDateString("es-CO")} con ${filas.length} hitos${location.hash.length > 1 ? " (con filtros activos)" : ""}.`],
      [`Enlace: ${location.href}`],
    ];
    const blob = XLSXMin.libro([
      { nombre: "Hitos", columnas, filas, tabla: true,
        validaciones: [{ columna: 14, opciones: ["Sí", "No", "Con cambios"] }, { columna: 15, opciones: ["Lidera", "Acompaña", "No participa"] },
          { columna: 16, opciones: ["A", "B", "C"] }] },
      { nombre: "Cómo usar", columnas: [col("", 110)], filas: instrucciones, tabla: false },
    ]);
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: "hitos2027_subddhh_revision.xlsx" });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ---------------- Bienvenida ---------------- */
  const bienvenida = document.getElementById("bienvenida");
  const CLAVE_BV = "hitos2027-bienvenida";
  function abrirBienvenida() { if (bienvenida.showModal && !bienvenida.open) bienvenida.showModal(); }
  function cerrarBienvenida() {
    if (bienvenida.open) bienvenida.close();
    try { localStorage.setItem(CLAVE_BV, "1"); } catch (e) { /* sin almacenamiento: vuelve a salir la próxima vez */ }
  }
  d3.select("#cerrar-bienvenida").on("click", cerrarBienvenida);
  d3.select("#abrir-bienvenida").on("click", abrirBienvenida);
  bienvenida.addEventListener("click", ev => { if (ev.target === bienvenida) cerrarBienvenida(); }); // clic en el fondo
  bienvenida.addEventListener("cancel", () => { try { localStorage.setItem(CLAVE_BV, "1"); } catch (e) { } });
  let vista = false;
  try { vista = localStorage.getItem(CLAVE_BV) === "1"; } catch (e) { }

  /* ---------------- Volver arriba ---------------- */
  const arriba = d3.select("#arriba").on("click", () => {
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  const revisarArriba = () => arriba.classed("visible", window.scrollY > 700);
  window.addEventListener("scroll", revisarArriba, { passive: true });
  revisarArriba();

  /* ---------------- Ciclo ---------------- */
  function dibujar() {
    escribirHash();
    sincronizarFiltros();
    V.calendario();
    V.red();
    V.matriz();
    V.tabla();
  }
  A.alCambiar(dibujar);

  V.patrones();
  V.leyendaCalendario();
  V.leyendaMatriz();
  d3.select("#pie-fuente-bp").text(`${D.meta.fuente_proyectos.charAt(0).toLowerCase()}${D.meta.fuente_proyectos.slice(1)} (solo se usan la estructura del Plan de Desarrollo y los productos MGA, sin cifras)`);
  d3.select("#pie-generado").text(`Datos generados el ${A.fechaLarga(D.meta.generado)} de ${D.meta.generado.slice(0, 4)}.`);
  const inicial = leerHash();
  dibujar();
  if (inicial) A.abrirFicha(inicial);
  if (!vista) abrirBienvenida();

  let ancho = window.innerWidth;
  let rz;
  window.addEventListener("resize", () => {
    if (window.innerWidth === ancho) return; // el celular cambia el alto al hacer scroll
    ancho = window.innerWidth;
    clearTimeout(rz); rz = setTimeout(() => { V.calendario(); V.red(); V.matriz(); }, 150);
  });

})();
