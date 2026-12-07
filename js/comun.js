/* Estado compartido, filtros y utilidades del tablero. */
(function () {
  "use strict";

  const D = window.AGENDA;
  // En esta versión no se muestran los recesos escolares (decisión del 2026-12-07: generaban ruido).
  D.franjas = D.franjas.filter(f => f.tipo !== "escolar");

  const COLOR_PRIORIDAD = { A: "#fcc710", B: "#4fb3e6", C: "#8fa0c4" };
  const RADIO_PRIORIDAD = { A: 6, B: 4.5, C: 3.2 };
  const NOMBRE_PRIORIDAD = { A: "A · alta", B: "B · media", C: "C · contexto" };
  const RAMPA = ["#2c5ea3", "#3f88c9", "#6bb8ea", "#bfe6fb"]; // validada (ordinal, una tinta)
  const TODAS_DIMENSIONES = [
    ["PAZ", "Paz"], ["DDHH", "Derechos humanos"], ["CC", "Cultura ciudadana"],
    ["PREV", "Prevención"], ["CIUDAD", "Ciudad"], ["GESTION", "Gestión"],
  ];
  // Solo las dimensiones que aparecen en los datos exportados.
  const DIMENSIONES = TODAS_DIMENSIONES.filter(([k]) => D.hitos.some(h => h.dimension === k));
  const NOMBRE_DIMENSION = Object.fromEntries(TODAS_DIMENSIONES.concat([["TRANSVERSAL", "Transversal"]]));
  const NOMBRE_AMBITO = { internacional: "Internacional", nacional: "Nacional", distrital: "Distrital", gestion: "Gestión" };
  const NOMBRE_CANAL = {
    redes: "Redes sociales", prensa: "Prensa", web: "Web", colegios: "Colegios",
    evento_territorial: "Evento territorial", piezas_graficas: "Piezas gráficas", alianzas: "Alianzas", interno: "Interno",
  };
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  // Índices
  const lineaPorCodigo = new Map(D.lineas.map(l => [l.codigo, l]));
  const proyectoPorCodigo = new Map(D.proyectos.map(p => [p.codigo, p]));
  const hitoPorId = new Map(D.hitos.map(h => [h.id, h]));
  const festivoPorFecha = new Map(D.festivos.map(f => [f.fecha, f.nombre]));

  // Fechas (siempre en hora local, sin zonas: "2027-02-12" -> Date local)
  const aFecha = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
  const aTexto = f => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
  const sumarDias = (f, n) => { const g = new Date(f); g.setDate(g.getDate() + n); return g; };
  const fechaLarga = s => { const f = aFecha(s); return `${f.getDate()} de ${MESES[f.getMonth()]}`; };
  const fechaCorta = s => { const f = aFecha(s); return `${f.getDate()}-${MESES_CORTOS[f.getMonth()]}`; };
  const rango = h => h.fecha_fin ? `${fechaLarga(h.fecha)} al ${fechaLarga(h.fecha_fin)}` : fechaLarga(h.fecha);
  const inicioPiezas = h => h.antelacion_semanas ? aTexto(sumarDias(aFecha(h.fecha), -7 * h.antelacion_semanas)) : null;

  // Hitos que cubren un día (puntuales o con rango). Las franjas de gestión no cuentan como hitos del día.
  function cubre(h, dia) {
    if (h.franja) return false;
    return h.fecha_fin ? (h.fecha <= dia && dia <= h.fecha_fin) : h.fecha === dia;
  }

  // Estado
  const estado = {
    prioridades: new Set(["A", "B"]),
    dimensiones: new Set(DIMENSIONES.map(d => d[0])),
    bp: "",
    linea: "",
    q: "",
    seleccion: null, // id de hito
  };
  const oyentes = [];
  const alCambiar = fn => oyentes.push(fn);
  const avisar = () => oyentes.forEach(fn => fn());

  const sinTildes = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  function lineasDeBp(bp) { return D.lineas.filter(l => l.proyecto_bp === bp).map(l => l.codigo); }

  function pasa(h) {
    if (!estado.prioridades.has(h.prioridad)) return false;
    if (!estado.dimensiones.has(h.dimension)) return false;
    if (estado.linea && !h.lineas.includes(estado.linea)) return false;
    if (estado.bp) {
      const ls = lineasDeBp(estado.bp);
      if (!h.lineas.some(c => ls.includes(c))) return false;
    }
    if (estado.q) {
      const texto = sinTildes([h.nombre, h.justificacion, h.mensaje_clave, h.nota,
        ...h.lineas.map(c => (lineaPorCodigo.get(c) || {}).linea || "")].join(" "));
      if (!sinTildes(estado.q).split(/\s+/).filter(Boolean).every(p => texto.includes(p))) return false;
    }
    return true;
  }
  const filtrados = () => D.hitos.filter(pasa).sort((a, b) => d3.ascending(a.fecha, b.fecha) || d3.ascending(a.prioridad, b.prioridad));
  const ordenPrioridad = (a, b) => d3.ascending(a.prioridad, b.prioridad) || d3.ascending(a.fecha, b.fecha);

  // Tooltip
  const tip = d3.select("#tooltip");
  function mostrarTip(evento, html) {
    tip.html(html).style("opacity", 1);
    const r = tip.node().getBoundingClientRect();
    let x = evento.clientX + 14, y = evento.clientY + 14;
    if (x + r.width > window.innerWidth - 8) x = evento.clientX - r.width - 14;
    if (y + r.height > window.innerHeight - 8) y = evento.clientY - r.height - 14;
    tip.style("left", `${Math.max(8, x)}px`).style("top", `${Math.max(8, y)}px`);
  }
  const ocultarTip = () => tip.style("opacity", 0);
  const esTactil = () => window.matchMedia("(hover: none)").matches;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  window.AG = {
    D, COLOR_PRIORIDAD, RADIO_PRIORIDAD, NOMBRE_PRIORIDAD, RAMPA, DIMENSIONES, NOMBRE_DIMENSION, NOMBRE_AMBITO, NOMBRE_CANAL,
    MESES, MESES_CORTOS, lineaPorCodigo, proyectoPorCodigo, hitoPorId, festivoPorFecha,
    aFecha, aTexto, sumarDias, fechaLarga, fechaCorta, rango, inicioPiezas, cubre,
    estado, alCambiar, avisar, pasa, filtrados, ordenPrioridad, lineasDeBp,
    mostrarTip, ocultarTip, esTactil, esc,
  };
})();
