/* Vistas en D3: calendario, red, matriz y tabla. */
(function () {
  "use strict";
  const A = window.AG;
  const { D, estado, esc } = A;

  const CORTO_BP = {
    "BP-26005440": "Participación y mediación",
    "BP-26005441": "Prevención y promoción de DDHH",
    "BP-26005442": "Reincorporación y reintegración",
    "BP-26005444": "Cali Pazcífica",
    "BP-26005452": "Casas de las Memorias y la Reconciliación",
    "BP-26005453": "Observatorio (OPDC)",
    "BP-26005454": "Tejedores de Paz",
  };
  // Orden fijo; solo quedan los proyectos que vienen en los datos exportados.
  const ORDEN_BP = ["BP-26005444", "BP-26005440", "BP-26005441", "BP-26005442", "BP-26005452", "BP-26005454", "BP-26005453"]
    .filter(c => A.proyectoPorCodigo.has(c));
  A.CORTO_BP = CORTO_BP;
  A.ORDEN_BP = ORDEN_BP;
  const lineasOrdenadas = () => ORDEN_BP.flatMap(bp => D.lineas.filter(l => l.proyecto_bp === bp));

  const truncar = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
  const listaTip = hs => `<ul>${hs.slice(0, 8).map(h =>
    `<li><span class="p" style="color:${h.prioridad === "A" ? "#9a7400" : h.prioridad === "B" ? "#1d6fa0" : "#56658a"}">${h.prioridad}</span>${esc(truncar(h.nombre, 70))}</li>`).join("")}${hs.length > 8 ? `<li>… y ${hs.length - 8} más</li>` : ""}</ul>`;
  A.listaTip = listaTip;

  /* ---------------- Patrones compartidos ---------------- */
  function patrones() {
    if (document.getElementById("defs-agenda")) return;
    const svg = d3.select("body").append("svg").attr("id", "defs-agenda").attr("width", 0).attr("height", 0)
      .style("position", "absolute").attr("aria-hidden", "true");
    const defs = svg.append("defs");
    defs.append("pattern").attr("id", "trama-escolar").attr("width", 6).attr("height", 6)
      .attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)")
      .append("rect").attr("width", 2).attr("height", 6).attr("fill", "rgba(255,255,255,0.16)");
  }

  /* ---------------- Leyenda del calendario ---------------- */
  function leyendaCalendario() {
    const items = [
      ["A", `<svg width="16" height="16"><circle cx="8" cy="8" r="6" fill="${A.COLOR_PRIORIDAD.A}"/></svg>`, "Prioridad A"],
      ["B", `<svg width="16" height="16"><circle cx="8" cy="8" r="4.5" fill="${A.COLOR_PRIORIDAD.B}"/></svg>`, "Prioridad B"],
      ["C", `<svg width="16" height="16"><circle cx="8" cy="8" r="3.2" fill="${A.COLOR_PRIORIDAD.C}"/></svg>`, "Prioridad C"],
      ["", `<svg width="16" height="16"><circle cx="8" cy="8" r="4.5" fill="${A.COLOR_PRIORIDAD.B}" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 1.5"/></svg>`, "Fecha estimada"],
      ["", `<svg width="26" height="10"><rect y="3" width="26" height="4" rx="2" fill="${A.COLOR_PRIORIDAD.A}"/></svg>`, "Hito de varios días"],
      ["", `<svg width="18" height="18"><circle cx="9" cy="9" r="7.5" fill="none" stroke="rgba(255,255,255,.55)"/></svg>`, "Festivo"],
      ["", `<svg width="18" height="18"><rect width="18" height="18" rx="3" fill="url(#trama-escolar)"/><rect width="18" height="18" rx="3" fill="none" stroke="rgba(255,255,255,.2)"/></svg>`, "Receso escolar"],
      ["", `<svg width="26" height="10"><rect y="3" width="26" height="3" rx="1.5" fill="#ff8a70"/></svg>`, "Ley de Garantías"],
      ["", `<svg width="26" height="10"><rect y="3" width="26" height="3" rx="1.5" fill="#b9c9e8"/></svg>`, "Empalme"],
      ["", `<svg width="18" height="18"><rect x="1" y="1" width="16" height="16" rx="3" fill="none" stroke="#fcc710" stroke-width="1.5" stroke-dasharray="3 2"/></svg>`, "Preparación de piezas del hito elegido"],
    ];
    d3.select("#leyenda-cal").html(items.map(i => `<span class="it">${i[1]}${i[2]}</span>`).join(""));
  }

  /* ---------------- Calendario ---------------- */
  const CS = 38, GAP = 3, CAB = 16;
  function franjasDe(dia) { return D.franjas.filter(f => f.inicio <= dia && dia <= f.fin); }

  function calendario() {
    const hitos = A.filtrados();
    const cont0 = d3.select("#calendario");
    const angosto = cont0.node().clientWidth < 560;
    d3.select("#leyenda-cal").style("display", angosto ? "none" : null);
    if (angosto) return agenda(hitos);
    cont0.classed("modo-agenda", false).selectAll(".agenda-mes").remove();
    const sel = estado.seleccion ? A.hitoPorId.get(estado.seleccion) : null;
    const prepIni = sel ? A.inicioPiezas(sel) : null;
    const meses = d3.range(12).map(m => {
      const dias = [];
      const n = new Date(2027, m + 1, 0).getDate();
      const desfase = (new Date(2027, m, 1).getDay() + 6) % 7;
      for (let d = 1; d <= n; d++) {
        const f = new Date(2027, m, d);
        const s = A.aTexto(f);
        const i = desfase + d - 1;
        dias.push({ s, d, col: i % 7, fila: Math.floor(i / 7), hitos: hitos.filter(h => A.cubre(h, s)).sort(A.ordenPrioridad),
          festivo: A.festivoPorFecha.get(s), franjas: franjasDe(s) });
      }
      const filas = Math.ceil((desfase + n) / 7);
      const enMes = hitos.filter(h => !h.franja && h.fecha.slice(5, 7) <= String(m + 1).padStart(2, "0")
        && (h.fecha_fin || h.fecha).slice(5, 7) >= String(m + 1).padStart(2, "0"));
      return { m, dias, filas, total: enMes.length };
    });

    const cont = d3.select("#calendario");
    const mes = cont.selectAll(".mes").data(meses, d => d.m).join(enter => {
      const div = enter.append("div").attr("class", "mes");
      div.append("h3");
      const svg = div.append("svg").attr("role", "img");
      svg.append("g").attr("class", "cab").selectAll("text").data(["L", "M", "M", "J", "V", "S", "D"]).join("text")
        .attr("class", "dia-semana").attr("x", (d, i) => i * (CS + GAP) + CS / 2).attr("y", 10).text(d => d);
      svg.append("g").attr("class", "dias").attr("transform", `translate(0,${CAB})`);
      return div;
    });
    mes.select("h3").html(d => `${A.MESES[d.m]} <b>${d.total || ""}</b>`);
    mes.select("svg")
      .attr("viewBox", d => `0 0 ${7 * CS + 6 * GAP} ${CAB + d.filas * (CS + GAP)}`)
      .attr("aria-label", d => `${A.MESES[d.m]}: ${d.total} hitos con los filtros activos`);

    mes.select("g.dias").each(function (dm) {
      const g = d3.select(this).selectAll("g.dia").data(dm.dias, d => d.s).join(enter => {
        const e = enter.append("g").attr("class", "dia");
        e.append("rect").attr("class", "fondo-dia").attr("width", CS).attr("height", CS).attr("rx", 5);
        e.append("rect").attr("class", "trama").attr("width", CS).attr("height", CS).attr("rx", 5).attr("fill", "url(#trama-escolar)");
        e.append("rect").attr("class", "barra-franja").attr("x", 3).attr("y", 1).attr("width", CS - 6).attr("height", 3).attr("rx", 1.5);
        e.append("circle").attr("class", "anillo-festivo").attr("cx", 10).attr("cy", 13).attr("r", 7.5);
        e.append("text").attr("class", "num").attr("x", 10).attr("y", 17).attr("text-anchor", "middle");
        e.append("g").attr("class", "marcas");
        e.append("rect").attr("class", "preparacion").attr("x", 1).attr("y", 1).attr("width", CS - 2).attr("height", CS - 2).attr("rx", 5);
        e.append("rect").attr("class", "seleccion").attr("x", 1).attr("y", 1).attr("width", CS - 2).attr("height", CS - 2).attr("rx", 5);
        return e;
      });
      g.attr("transform", d => `translate(${d.col * (CS + GAP)},${d.fila * (CS + GAP)})`)
        .classed("festivo", d => !!d.festivo)
        .attr("tabindex", d => d.hitos.length ? 0 : null)
        .attr("role", d => d.hitos.length ? "button" : null)
        .attr("aria-label", d => `${A.fechaLarga(d.s)}${d.festivo ? ", festivo" : ""}: ${d.hitos.length} hitos`);
      g.select("text.num").text(d => d.d);
      g.select("circle.anillo-festivo").attr("display", d => d.festivo ? null : "none");
      g.select("rect.trama").attr("display", d => d.franjas.some(f => f.tipo === "escolar") ? null : "none");
      g.select("rect.barra-franja")
        .attr("display", d => d.franjas.some(f => f.tipo !== "escolar") ? null : "none")
        .attr("fill", d => d.franjas.some(f => f.tipo === "electoral") ? "#ff8a70" : "#b9c9e8");
      g.select("rect.preparacion").attr("display", d => sel && prepIni && prepIni <= d.s && d.s < sel.fecha ? null : "none");
      g.select("rect.seleccion").attr("display", d => sel && A.cubre(sel, d.s) ? null : "none");

      g.select("g.marcas").each(function (d) {
        const puntuales = d.hitos.filter(h => !h.fecha_fin);
        const rangos = d.hitos.filter(h => h.fecha_fin);
        const vis = puntuales.slice(0, 3);
        const m = d3.select(this);
        m.selectAll("circle").data(vis, h => h.id).join("circle")
          .attr("cx", (h, i) => 8 + i * 11).attr("cy", CS - 12)
          .attr("r", h => A.RADIO_PRIORIDAD[h.prioridad])
          .attr("fill", h => A.COLOR_PRIORIDAD[h.prioridad])
          .attr("stroke", h => h.confianza === "baja" ? "#fff" : "var(--fondo)")
          .attr("stroke-width", h => h.confianza === "baja" ? 1.2 : 1.5)
          .attr("stroke-dasharray", h => h.confianza === "baja" ? "2 1.5" : null);
        m.selectAll("text.mas").data(puntuales.length > 3 ? [puntuales.length - 3] : []).join("text")
          .attr("class", "mas").attr("x", CS - 3).attr("y", 14).attr("text-anchor", "end")
          .attr("font-family", "var(--mono)").attr("font-size", 9).attr("fill", "var(--amarillo-suave)").text(n => `+${n}`);
        m.selectAll("rect.rango").data(rangos.slice(0, 2), h => h.id).join("rect")
          .attr("class", "rango").attr("x", 0).attr("width", CS).attr("height", 4).attr("rx", 2)
          .attr("y", (h, i) => CS - 4 - i * 5)
          .attr("fill", h => A.COLOR_PRIORIDAD[h.prioridad])
          .attr("opacity", h => h.confianza === "baja" ? 0.65 : 1);
      });

      g.on("mouseenter", (ev, d) => { if (!A.esTactil()) A.mostrarTip(ev, tipDia(d)); })
        .on("mousemove", (ev, d) => { if (!A.esTactil()) A.mostrarTip(ev, tipDia(d)); })
        .on("mouseleave", A.ocultarTip)
        .on("click", (ev, d) => { A.ocultarTip(); abrirDia(d); })
        .on("keydown", (ev, d) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrirDia(d); } });
    });
  }

  /* ---------------- Agenda en lista (celular) ---------------- */
  const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  function agenda(hitos) {
    const cont = d3.select("#calendario").classed("modo-agenda", true);
    cont.selectAll(".mes").remove();
    const meses = d3.range(12).map(m => {
      const mm = String(m + 1).padStart(2, "0");
      const ini = `2027-${mm}-01`, fin = `2027-${mm}-31`;
      return {
        m,
        hitos: hitos.filter(h => !h.franja && h.fecha.slice(5, 7) === mm),
        contexto: D.franjas.filter(f => f.tipo !== "escolar" || f.id).filter(f => f.inicio <= fin && f.fin >= ini)
          .map(f => `${f.tipo === "electoral" ? "Ley de Garantías" : f.tipo === "empalme" ? "Empalme" : "Receso escolar"}: ${A.fechaCorta(f.inicio)} a ${A.fechaCorta(f.fin)}`),
      };
    });
    const mes = cont.selectAll(".agenda-mes").data(meses, d => d.m).join(enter => {
      const e = enter.append("section").attr("class", "agenda-mes");
      e.append("h3");
      e.append("p").attr("class", "agenda-contexto");
      e.append("ul");
      return e;
    });
    mes.select("h3").html(d => `${A.MESES[d.m]} <b>${d.hitos.length || ""}</b>`);
    mes.select(".agenda-contexto").style("display", d => d.contexto.length ? null : "none").text(d => d.contexto.join(" · "));
    mes.select("ul").each(function (d) {
      const ul = d3.select(this);
      ul.selectAll("li.vacio-mes").data(d.hitos.length ? [] : [0]).join("li").attr("class", "vacio-mes").text("Sin hitos con los filtros activos");
      ul.selectAll("li.ag").data(d.hitos, h => h.id).join(enter => {
        const li = enter.append("li").attr("class", "ag");
        li.append("button").attr("type", "button").attr("class", "agenda-item");
        return li;
      }).select("button")
        .classed("activo", h => h.id === estado.seleccion)
        .html(h => {
          const f = A.aFecha(h.fecha);
          const finTxt = h.fecha_fin ? `<small>al ${A.fechaCorta(h.fecha_fin)}</small>` : `<small>${DIAS_CORTOS[f.getDay()]}</small>`;
          return `<span class="ag-fecha">${f.getDate()}${finTxt}</span><span class="prio prio-${h.prioridad}">${h.prioridad}</span>` +
            `<span class="ag-nombre${h.confianza === "baja" ? " estimada" : ""}">${esc(h.nombre)}<small>${h.lineas.join(" ")}${h.confianza === "baja" ? " · fecha estimada" : ""}</small></span>`;
        })
        .on("click", (ev, h) => A.abrirFicha(h.id));
    });
  }

  function tipDia(d) {
    const extra = [d.festivo ? `Festivo: ${esc(d.festivo)}` : "", ...d.franjas.map(f => esc(f.nombre))].filter(Boolean);
    return `<b>${A.fechaLarga(d.s)}</b>${extra.map(e => `<div>${e}</div>`).join("")}${d.hitos.length ? listaTip(d.hitos) : (extra.length ? "" : "<div>Sin hitos con los filtros activos</div>")}`;
  }

  function abrirDia(d) {
    if (d.hitos.length === 1) return A.abrirFicha(d.hitos[0].id);
    if (!d.hitos.length && !d.festivo && !d.franjas.length) return;
    const contexto = [d.festivo ? `Festivo: ${d.festivo}` : "", ...d.franjas.map(f => f.nombre)].filter(Boolean);
    A.abrirLista(A.fechaLarga(d.s), d.hitos, contexto);
  }

  /* ---------------- Red BP → línea → hito ---------------- */
  function red() {
    const cont = d3.select("#red");
    const W = Math.max(300, cont.node().clientWidth);
    const movil = W < 720;
    if (movil) return acordeon(cont);
    cont.selectAll(".acordeon").remove();
    const lineas = lineasOrdenadas();
    const hitos = movil ? [] : A.filtrados().filter(h => h.lineas.length);
    const rowH = hitos.length > 70 ? 13 : 17;
    const top = 26, BLOQUE_MIN = 52, SEP = 8, FILA_L = movil ? 30 : 26;
    // Altura de cada bloque BP: sus líneas o un mínimo para que el nombre quepa.
    const bloques = ORDEN_BP.map(c => {
      const ls = lineas.filter(l => l.proyecto_bp === c);
      return { codigo: c, ls, h: Math.max(ls.length * FILA_L, BLOQUE_MIN) };
    });
    const altoBloques = d3.sum(bloques, b => b.h) + SEP * (bloques.length - 1);
    const H = top + Math.max(altoBloques, hitos.length * rowH) + 4;
    const escala = (H - top - 4 - SEP * (bloques.length - 1)) / d3.sum(bloques, b => b.h);
    const wB = movil ? Math.round(W * 0.38) : 220;
    const wL = movil ? Math.round(W * 0.5) : 250;
    const wH = movil ? 0 : Math.min(330, Math.round(W * 0.27));
    const gap = movil ? W - wB - wL : (W - wB - wL - wH) / 2;
    const xL = wB + gap, xH = xL + wL + gap;
    const yL = new Map();
    let cursor = top;
    const bps = bloques.map(b => {
      const h = b.h * escala;
      const paso = h / b.ls.length;
      b.ls.forEach((l, i) => yL.set(l.codigo, cursor + paso * i + paso / 2));
      const nodo = { codigo: b.codigo, y0: cursor, y1: cursor + h, lineas: b.ls.map(l => l.codigo) };
      cursor += h + SEP;
      return nodo;
    });
    const rowL = d3.min(bps, b => (b.y1 - b.y0) / b.lineas.length);
    const rowHH = hitos.length ? (H - top) / hitos.length : 0;
    const yH = new Map(hitos.map((h, i) => [h.id, top + i * rowHH + rowHH / 2]));

    const enlaces = [
      ...lineas.map(l => ({ tipo: "bl", bp: l.proyecto_bp, linea: l.codigo, id: `bl-${l.codigo}` })),
      ...hitos.flatMap(h => h.lineas.filter(c => yL.has(c)).map(c => ({ tipo: "lh", linea: c, hito: h.id, bp: A.lineaPorCodigo.get(c).proyecto_bp, id: `lh-${c}-${h.id}`, prioridad: h.prioridad }))),
    ];
    const curva = (x0, y0, x1, y1) => { const m = (x0 + x1) / 2; return `M${x0},${y0}C${m},${y0} ${m},${y1} ${x1},${y1}`; };

    const svg = cont.selectAll("svg").data([0]).join("svg");
    svg.attr("width", W).attr("height", H).attr("viewBox", `0 0 ${W} ${H}`)
      .attr("role", "img").attr("aria-label", `Red de ${bps.length} proyectos, ${lineas.length} líneas y ${hitos.length} hitos`);
    svg.selectAll("text.col-titulo").data(movil ? ["Proyecto BP", "Línea estratégica"] : ["Proyecto BP", "Línea estratégica", "Hito"]).join("text")
      .attr("class", "col-titulo").attr("x", (d, i) => [0, xL, xH][i]).attr("y", 12).text(d => d);

    const gE = svg.selectAll("g.enlaces").data([0]).join("g").attr("class", "enlaces");
    gE.selectAll("path").data(enlaces, d => d.id).join("path")
      .attr("class", "enlace")
      .attr("d", d => d.tipo === "bl"
        ? curva(wB, (bps.find(b => b.codigo === d.bp).y0 + bps.find(b => b.codigo === d.bp).y1) / 2, xL, yL.get(d.linea))
        : curva(xL + wL, yL.get(d.linea), xH - 2, yH.get(d.hito)))
      .attr("stroke-width", d => d.tipo === "bl" ? 1.5 : 1);

    const gB = svg.selectAll("g.bps").data([0]).join("g").attr("class", "bps");
    const nb = gB.selectAll("g.nodo").data(bps, d => d.codigo).join(enter => {
      const e = enter.append("g").attr("class", "nodo bp").style("cursor", "pointer");
      e.append("rect").attr("rx", 8);
      e.append("text").attr("class", "c").attr("font-family", "var(--mono)").attr("font-size", 11).attr("fill", "var(--amarillo)");
      e.append("text").attr("class", "n").attr("font-size", 13).attr("font-weight", 700);
      return e;
    });
    nb.attr("transform", d => `translate(0,${d.y0})`);
    nb.select("rect").attr("width", wB).attr("height", d => d.y1 - d.y0)
      .attr("fill", d => estado.bp === d.codigo ? "rgba(252,199,16,.14)" : "rgba(27,66,145,.45)")
      .attr("stroke", d => estado.bp === d.codigo ? "#fcc710" : "rgba(255,255,255,.16)");
    nb.select("text.c").attr("x", 10).attr("y", 16).text(d => d.codigo);
    // Nombre corto en hasta dos renglones
    const porRenglon = Math.floor((wB - 20) / 7.2);
    nb.select("text.n").attr("x", 10).attr("y", 32).each(function (d) {
      const palabras = CORTO_BP[d.codigo].split(" ");
      const renglones = [""];
      palabras.forEach(p => {
        const r = renglones.length - 1;
        if ((renglones[r] + " " + p).trim().length > porRenglon && renglones[r]) renglones.push(p);
        else renglones[r] = (renglones[r] + " " + p).trim();
      });
      const caben = d.y1 - d.y0 >= 52 ? 2 : 1;
      const vis = renglones.slice(0, caben);
      if (renglones.length > caben) vis[caben - 1] = truncar(vis[caben - 1] + " " + renglones.slice(caben).join(" "), porRenglon);
      d3.select(this).selectAll("tspan").data(vis).join("tspan").attr("x", 10).attr("dy", (t, i) => i ? 15 : 0).text(t => t);
    });

    const gL = svg.selectAll("g.lins").data([0]).join("g").attr("class", "lins");
    const nl = gL.selectAll("g.nodo").data(lineas, d => d.codigo).join(enter => {
      const e = enter.append("g").attr("class", "nodo linea").style("cursor", "pointer");
      e.append("rect").attr("rx", 6);
      e.append("text").attr("class", "c").attr("font-family", "var(--mono)").attr("font-size", 10).attr("fill", "var(--amarillo-suave)");
      e.append("text").attr("class", "n");
      return e;
    });
    const hL = Math.min(rowL - 4, 24);
    nl.attr("transform", d => `translate(${xL},${yL.get(d.codigo) - hL / 2})`);
    nl.select("rect").attr("width", wL).attr("height", hL)
      .attr("fill", d => estado.linea === d.codigo ? "rgba(252,199,16,.16)" : "rgba(255,255,255,.05)")
      .attr("stroke", d => estado.linea === d.codigo ? "#fcc710" : "rgba(255,255,255,.12)");
    nl.select("text.c").attr("x", 8).attr("y", hL / 2 + 4).text(d => d.codigo);
    nl.select("text.n").attr("x", 40).attr("y", hL / 2 + 4).attr("font-size", movil ? 11 : 12)
      .text(d => truncar(d.linea, Math.floor((wL - 48) / (movil ? 6.6 : 6.6))));

    const gH = svg.selectAll("g.hits").data([0]).join("g").attr("class", "hits");
    const nh = gH.selectAll("g.nodo").data(hitos, d => d.id).join(enter => {
      const e = enter.append("g").attr("class", "nodo hito").style("cursor", "pointer");
      e.append("circle");
      e.append("text").attr("font-size", rowH > 14 ? 12 : 10.5);
      return e;
    });
    nh.attr("transform", d => `translate(${xH},${yH.get(d.id)})`);
    nh.select("circle").attr("r", d => Math.min(A.RADIO_PRIORIDAD[d.prioridad], rowHH / 2 - 0.5)).attr("cx", 4)
      .attr("fill", d => A.COLOR_PRIORIDAD[d.prioridad]);
    nh.select("text").attr("x", 14).attr("y", 4).attr("font-size", rowH > 14 ? 12 : 10.5)
      .text(d => truncar(`${A.fechaCorta(d.fecha)} · ${d.nombre}`, Math.floor((wH - 14) / (rowH > 14 ? 6.4 : 5.6))));

    // Interacción: resaltar el recorrido
    function resaltar(bpSet, linSet, hitSet) {
      nb.classed("atenuado", d => !bpSet.has(d.codigo));
      nl.classed("atenuado", d => !linSet.has(d.codigo));
      nh.classed("atenuado", d => !hitSet.has(d.id));
      gE.selectAll("path")
        .classed("resaltado", d => d.tipo === "bl" ? bpSet.has(d.bp) && linSet.has(d.linea) : linSet.has(d.linea) && hitSet.has(d.hito))
        .classed("atenuado", d => !(d.tipo === "bl" ? bpSet.has(d.bp) && linSet.has(d.linea) : linSet.has(d.linea) && hitSet.has(d.hito)));
    }
    function limpiar() { nb.classed("atenuado", false); nl.classed("atenuado", false); nh.classed("atenuado", false); gE.selectAll("path").classed("resaltado", false).classed("atenuado", false); A.ocultarTip(); }
    function desdeBp(c) {
      const ls = new Set(lineas.filter(l => l.proyecto_bp === c).map(l => l.codigo));
      return [new Set([c]), ls, new Set(hitos.filter(h => h.lineas.some(x => ls.has(x))).map(h => h.id))];
    }
    function desdeLinea(c) {
      return [new Set([A.lineaPorCodigo.get(c).proyecto_bp]), new Set([c]), new Set(hitos.filter(h => h.lineas.includes(c)).map(h => h.id))];
    }
    function desdeHito(h) {
      const ls = new Set(h.lineas.filter(c => yL.has(c)));
      return [new Set([...ls].map(c => A.lineaPorCodigo.get(c).proyecto_bp)), ls, new Set([h.id])];
    }
    const tactil = A.esTactil();
    function tipProyecto(c) {
      const p = A.proyectoPorCodigo.get(c);
      return `<b>${p.codigo} · BPIN ${p.bpin}</b>${esc(p.nombre)}<div style="margin-top:4px;color:#56658a">${esc(p.programa)}</div><ul>${p.productos_mga.map(x => `<li>▸ ${esc(x.replace(/^\d+\s+/, ""))}</li>`).join("")}</ul>`;
    }
    nb.on("mouseenter", (ev, d) => { if (tactil) return; resaltar(...desdeBp(d.codigo)); A.mostrarTip(ev, tipProyecto(d.codigo)); })
      .on("mouseleave", limpiar)
      .on("click", (ev, d) => { estado.bp = estado.bp === d.codigo ? "" : d.codigo; estado.linea = ""; A.avisar(); });
    nl.on("mouseenter", (ev, d) => { if (tactil) return; resaltar(...desdeLinea(d.codigo)); A.mostrarTip(ev, `<b>${d.codigo} · ${d.proyecto_bp}</b>${esc(d.linea)}<div>${A.NOMBRE_DIMENSION[d.dimension] || d.dimension} · ${esc(d.tipo)}</div>`); })
      .on("mouseleave", limpiar)
      .on("click", (ev, d) => { estado.linea = estado.linea === d.codigo ? "" : d.codigo; A.avisar(); });
    nh.on("mouseenter", (ev, d) => { if (tactil) return; resaltar(...desdeHito(d)); A.mostrarTip(ev, `<b>${A.rango(d)}</b>${esc(d.nombre)}`); })
      .on("mouseleave", limpiar)
      .on("click", (ev, d) => { limpiar(); A.abrirFicha(d.id); });
    if (!hitos.length && !movil) {
      svg.selectAll("text.vacio-red").data([0]).join("text").attr("class", "vacio-red").attr("x", xH).attr("y", 40)
        .attr("fill", "var(--texto-suave)").attr("font-size", 13).text("Sin hitos con los filtros activos");
    } else svg.selectAll("text.vacio-red").remove();
  }

  /* ---------------- Acordeón proyecto › línea › hitos (celular) ---------------- */
  const abiertas = new Set();
  function acordeon(cont) {
    cont.selectAll("svg").remove();
    const hitos = A.filtrados();
    const raiz = cont.selectAll("div.acordeon").data([0]).join("div").attr("class", "acordeon");
    const bloques = ORDEN_BP.map(bp => ({
      bp, p: A.proyectoPorCodigo.get(bp),
      lineas: D.lineas.filter(l => l.proyecto_bp === bp).map(l => ({ l, hs: hitos.filter(h => h.lineas.includes(l.codigo)) })),
    }));
    const b = raiz.selectAll("section.ac-bp").data(bloques, d => d.bp).join(enter => {
      const e = enter.append("section").attr("class", "ac-bp");
      e.append("h3");
      e.append("p").attr("class", "ac-programa");
      e.append("div").attr("class", "ac-lineas");
      return e;
    });
    b.select("h3").html(d => `<span>${d.bp}</span>${esc(CORTO_BP[d.bp])}`);
    b.select(".ac-programa").text(d => `${d.p.programa} · ${d.p.productos_mga.map(x => x.replace(/^\d+\s+/, "")).join(" · ")}`);
    b.select(".ac-lineas").each(function (d) {
      const det = d3.select(this).selectAll("details").data(d.lineas, x => x.l.codigo).join(enter => {
        const e = enter.append("details");
        e.append("summary");
        e.append("ul");
        e.on("toggle", function (ev, x) { this.open ? abiertas.add(x.l.codigo) : abiertas.delete(x.l.codigo); });
        return e;
      });
      det.property("open", x => abiertas.has(x.l.codigo));
      det.select("summary").html(x => {
        const nA = x.hs.filter(h => h.prioridad === "A").length;
        return `<code>${x.l.codigo}</code><span class="ac-nombre">${esc(x.l.linea)}</span>` +
          `<span class="ac-cuenta">${x.hs.length}${nA ? ` <i class="prio prio-A">${nA} A</i>` : ""}</span>`;
      });
      det.select("ul").each(function (x) {
        const ul = d3.select(this);
        ul.selectAll("li.vacio-mes").data(x.hs.length ? [] : [0]).join("li").attr("class", "vacio-mes").text("Sin hitos con los filtros activos");
        ul.selectAll("li.ag").data(x.hs, h => h.id).join(enter => {
          const li = enter.append("li").attr("class", "ag");
          li.append("button").attr("type", "button").attr("class", "agenda-item");
          return li;
        }).select("button")
          .html(h => `<span class="ag-fecha">${A.fechaCorta(h.fecha)}</span><span class="prio prio-${h.prioridad}">${h.prioridad}</span><span class="ag-nombre">${esc(h.nombre)}</span>`)
          .on("click", (ev, h) => A.abrirFicha(h.id));
      });
    });
  }

  /* ---------------- Matriz línea × mes ---------------- */
  function leyendaMatriz() {
    const sw = (c, t) => `<span class="it"><svg width="16" height="16"><rect width="16" height="16" rx="3" fill="${c}"/></svg>${t}</span>`;
    d3.select("#leyenda-matriz").html(
      sw("rgba(255,255,255,.06)", "0") + A.RAMPA.map((c, i) => sw(c, i === 3 ? "4 o más" : String(i + 1))).join("") +
      `<span class="it"><svg width="16" height="16"><circle cx="8" cy="8" r="4" fill="#fcc710" stroke="#07142e" stroke-width="1.5"/></svg>Hay al menos un hito A</span>`);
  }

  function matriz() {
    const cont = d3.select("#matriz");
    const W = Math.max(300, cont.node().clientWidth);
    const movil = W < 720;
    const wLab = movil ? 128 : 310;
    const cw = Math.min(64, Math.floor((W - wLab) / 12));
    const ch = movil ? 22 : 24;
    const hitos = A.filtrados();
    const mesesDe = h => { const a = +h.fecha.slice(5, 7), b = +(h.fecha_fin || h.fecha).slice(5, 7); return d3.range(a, b + 1); };
    const filas = [];
    let y = 22;
    ORDEN_BP.forEach(bp => {
      filas.push({ tipo: "grupo", bp, y }); y += 20;
      D.lineas.filter(l => l.proyecto_bp === bp).forEach(l => {
        const celdas = d3.range(1, 13).map(m => {
          const hs = hitos.filter(h => h.lineas.includes(l.codigo) && mesesDe(h).includes(m)).sort(A.ordenPrioridad);
          return { m, hs, linea: l };
        });
        filas.push({ tipo: "linea", l, y, celdas }); y += ch + 2;
      });
      y += 6;
    });
    const H = y;
    const svg = cont.selectAll("svg").data([0]).join("svg").attr("width", W).attr("height", H).attr("viewBox", `0 0 ${W} ${H}`)
      .attr("role", "img").attr("aria-label", "Matriz de hitos por línea estratégica y mes");
    svg.selectAll("text.eje-mes").data(A.MESES_CORTOS).join("text").attr("class", "eje-mes")
      .attr("x", (d, i) => wLab + i * cw + cw / 2).attr("y", 12).text(d => movil ? d[0].toUpperCase() : d);

    svg.selectAll("text.etiqueta-grupo").data(filas.filter(f => f.tipo === "grupo"), d => d.bp).join("text")
      .attr("class", "etiqueta-grupo").attr("x", 0).attr("y", d => d.y + 13)
      .text(d => movil ? d.bp : `${d.bp} · ${A.CORTO_BP[d.bp]}`);

    const fl = svg.selectAll("g.fila").data(filas.filter(f => f.tipo === "linea"), d => d.l.codigo).join(enter => {
      const e = enter.append("g").attr("class", "fila");
      e.append("text").attr("class", "etiqueta-fila");
      return e;
    });
    fl.attr("transform", d => `translate(0,${d.y})`);
    fl.select("text.etiqueta-fila").attr("x", 0).attr("y", ch / 2 + 4)
      .text(d => truncar(`${d.l.codigo} ${d.l.linea}`, Math.floor((wLab - 8) / (movil ? 5.8 : 6.4))))
      .attr("fill", d => estado.linea === d.l.codigo ? "#fcc710" : null)
      .style("fill", d => estado.linea === d.l.codigo ? "#fcc710" : null);

    fl.each(function (f) {
      const c = d3.select(this).selectAll("g.celda").data(f.celdas, d => d.m).join(enter => {
        const e = enter.append("g").attr("class", "celda");
        e.append("rect").attr("class", "c").attr("rx", 4);
        e.append("text").attr("class", "valor-celda");
        e.append("circle").attr("class", "a").attr("r", 3.5).attr("stroke", "#07142e").attr("stroke-width", 1.5).attr("fill", "#fcc710");
        return e;
      });
      c.attr("transform", d => `translate(${wLab + (d.m - 1) * cw},0)`);
      c.select("rect.c").attr("width", cw).attr("height", ch)
        .attr("fill", d => d.hs.length ? A.RAMPA[Math.min(d.hs.length, 4) - 1] : "rgba(255,255,255,.06)");
      c.select("text.valor-celda").attr("x", cw / 2).attr("y", ch / 2 + 4)
        .attr("fill", d => d.hs.length >= 3 ? "#07142e" : "#f3f6fc")
        .style("fill", d => d.hs.length >= 3 ? "#07142e" : "#f3f6fc")
        .text(d => d.hs.length && !movil ? d.hs.length : "");
      c.select("circle.a").attr("cx", cw - 6).attr("cy", 6).attr("display", d => d.hs.some(h => h.prioridad === "A") ? null : "none");
      c.attr("tabindex", d => d.hs.length ? 0 : null).attr("role", d => d.hs.length ? "button" : null)
        .attr("aria-label", d => `${d.linea.linea}, ${A.MESES[d.m - 1]}: ${d.hs.length} hitos`)
        .on("mouseenter mousemove", (ev, d) => { if (!A.esTactil()) A.mostrarTip(ev, `<b>${d.linea.codigo} · ${A.MESES[d.m - 1]}</b>${esc(d.linea.linea)}${d.hs.length ? listaTip(d.hs) : "<div>Sin hitos</div>"}`); })
        .on("mouseleave", A.ocultarTip)
        .on("click", (ev, d) => {
          A.ocultarTip();
          if (d.hs.length) A.abrirLista(`${d.linea.codigo} · ${A.MESES[d.m - 1]}`, d.hs, [d.linea.linea]);
          else if (A.esTactil()) { A.mostrarTip(ev, `<b>${d.linea.codigo} · ${A.MESES[d.m - 1]}</b>Sin hitos`); setTimeout(A.ocultarTip, 1600); }
        })
        .on("keydown", (ev, d) => { if ((ev.key === "Enter" || ev.key === " ") && d.hs.length) { ev.preventDefault(); A.abrirLista(`${d.linea.codigo} · ${A.MESES[d.m - 1]}`, d.hs, [d.linea.linea]); } });
    });
  }

  /* ---------------- Tabla ---------------- */
  function tabla() {
    const hitos = A.filtrados();
    const tb = d3.select("#tabla tbody");
    if (!hitos.length) { tb.html(`<tr><td class="vacio" colspan="6">Ningún hito cumple los filtros.</td></tr>`); return; }
    tb.selectAll("tr.vacio-fila").remove();
    tb.selectAll("tr").filter(function () { return !this.__data__; }).remove();
    const tr = tb.selectAll("tr").data(hitos, d => d.id).join("tr").attr("tabindex", 0);
    tr.html(h => {
      const piezas = A.inicioPiezas(h);
      return `<td class="fecha" data-col="Fecha">${h.fecha_fin ? `${A.fechaCorta(h.fecha)} → ${A.fechaCorta(h.fecha_fin)}` : A.fechaCorta(h.fecha)}</td>
        <td data-col="Hito">${esc(h.nombre)} ${h.sensible ? '<span class="etiqueta sensible">sensible</span>' : ""}</td>
        <td data-col="Prioridad"><span class="prio prio-${h.prioridad}">${h.prioridad}</span></td>
        <td class="lineas-celda" data-col="Líneas">${h.lineas.join(" ")}</td>
        <td class="fecha" data-col="Piezas desde">${piezas ? A.fechaCorta(piezas) : "—"}</td>
        <td data-col="Confianza"><span class="conf conf-${h.confianza}">${h.confianza}</span></td>`;
    });
    tr.order();
    tr.on("click", (ev, d) => A.abrirFicha(d.id))
      .on("keydown", (ev, d) => { if (ev.key === "Enter") A.abrirFicha(d.id); });
  }

  A.vistas = { patrones, leyendaCalendario, leyendaMatriz, calendario, red, matriz, tabla };
})();
