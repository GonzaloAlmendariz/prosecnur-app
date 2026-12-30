// La maqueta conceptual: cifras del motor tal cual, letra de 13 px o más, hasta seis filas y nada fuera de su ranura.
import { avisoDeDisposicion, avisoSinCifras, lineaDelGrafico, subtituloDeLamina } from "./textosMaqueta";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { normalizarCifrasMaqueta, normalizarDibujo, type DibujoEscala, type DibujoMaqueta } from "../../../../../api/graficosMaqueta";
import type { Slide } from "../../../../../api/graficos";
import { ConceptoRanura } from "./ConceptoRanura";
import { clavesDeCifras, laminaConSlots, slotsConGrafico } from "./cacheCifras";
import { repartirFilas, rotulosDistintivos } from "./dibujosBarras";
import { medirTexto } from "./medirTexto";
import { escenaConcepto, leyendaComun, tieneDibujo, type EntradaConcepto } from "./escenaConcepto";
import { LETRA_MINIMA, mayores, type Pieza } from "./piezas";
import { unidadesDeHoja } from "./useAnchoHoja";

const colores = ["#F4B183", "#FFD965", "#ADD493", "#70AD47"];
const categorias = ["Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"].map((rotulo, i) => ({ rotulo, color: colores[i], leyenda: true }));
const filaEscala = (rotulo: string, caja: string | null = "79%", tema: string | null = null) => ({ rotulo, tema, total: false, n: 172, u: [0.04, 0.17, 0.47, 0.32], cifras: ["4%", "17%", "47%", "32%"], caja, caja2: null });
const barras = (n: number, orientacion = "barras") => ({ forma: "barras", orientacion, tope: 1, encabezado: null, filas: Array.from({ length: n }, (_, i) => ({ rotulo: `Opción número ${i + 1} con un rótulo largo que ocupa dos renglones`, v: 0.4 - i * 0.03, cifra: `${40 - i * 3}%`, color: null, destacada: false })) });

/** Un ejemplo de cada forma, como la devuelve el motor. */
const CRUDOS: Record<string, unknown> = {
  escala: { forma: "escala", categorias, caja: "Top Two Box", caja2: null, filas: Array.from({ length: 8 }, (_, i) => filaEscala(`Afirmación ${i + 1} sobre la gestión de la Unidad`)) },
  escalaUna: { forma: "escala", categorias, caja: "Top Two Box", filas: [filaEscala("¿Qué tan satisfecho está?")] },
  escalaTemas: { forma: "escala", categorias, caja: "Top Two Box", filas: ["Tributación", "Auditoría", "Finanzas"].flatMap((t) => ["Docentes", "Estudiantes", "Egresados"].map((p) => filaEscala(p, "79%", t))) },
  escalaSinCaja: { forma: "escala", categorias, caja: null, filas: [filaEscala("Biblioteca", null), filaEscala("Tutoría", null)] },
  divergente: { forma: "divergente", categorias: categorias.map((c, i) => ({ ...c, lado: i < 2 ? "neg" : "pos" })), orden_neg: [2, 1], orden_pos: [3, 4], filas: [{ rotulo: "Las autoridades informan a tiempo", u: [0.04, 0.17, 0.47, 0.32], neg: "21%", pos: "79%" }, { rotulo: "Espacios", u: [0.2, 0.3, 0.3, 0.2], neg: "50%", pos: "50%" }] },
  barras: barras(9), columnas: barras(5, "columnas"),
  torta: { forma: "torta", hueco: false, partes: [{ rotulo: "Mujer", v: 0.52, cifra: "52%", color: "#081F5C" }, { rotulo: "Hombre", v: 0.45, cifra: "45%", color: "#9DC3E6" }, { rotulo: "Prefiero no responder", v: 0.03, cifra: "3%", color: "#BFBFBF" }] },
  dona: { forma: "torta", hueco: true, partes: [{ rotulo: "Sí", v: 0.59, cifra: "59%", color: "#081F5C" }, { rotulo: "No", v: 0.41, cifra: "41%", color: "#9DC3E6" }] },
  calor: { forma: "calor", columnas: ["Muy insatisfecho", "Insatisfecho", "Satisfecho"], caja: "Top Two Box", filas: Array.from({ length: 10 }, (_, i) => ({ rotulo: `Ciclo ${i} (22)`, cifras: ["6%", "19%", "53%"], colores: ["#E0E7F1", "#C5D0E4", "#4D6898"], textos: ["#081F5C", "#081F5C", "#FFFFFF"], caja: "72%" })) },
  cuadrantes: { forma: "cuadrantes", puntos: Array.from({ length: 9 }, (_, i) => ({ rotulo: `Aspecto ${i + 1}`, x: 55 + i * 3, y: 60 + (i % 3) * 8, cuadrante: "arriba_der" })), cx: 68, cy: 72, lim_x: [50, 90], lim_y: [50, 90], eje_x: "Estudiantes", eje_y: "Docentes", corte_x: "68%", corte_y: "72%", linea: "promedio", destacado: "arriba_izq", nombres: { arriba_izq: "Alto en docentes", arriba_der: "Altos en ambos", abajo_izq: "Bajos en ambos", abajo_der: "Alto en estudiantes" } },
  brecha: { forma: "brecha", grupos: [{ rotulo: "Docentes (52)", color: "#0B4F8C" }, { rotulo: "Estudiantes (172)", color: "#2A9D8F" }], eje: [60, 100], encabezado: "Diferencia", filas: [{ rotulo: "Tributación", v: [90.4, 72.7], cifras: ["90%", "73%"], diferencia: "+17" }, { rotulo: "Finanzas", v: [80, null], cifras: ["80%", ""], diferencia: null }] },
  serie: { forma: "serie", periodos: ["2021", "2026"], eje: [50, 80], series: [{ rotulo: "Tutoría", color: "#081F5C", v: [63.9, 63.4], cifras: ["64%", "63%"], diferencia: "-1 pts" }] },
  serieLarga: { forma: "serie", periodos: ["2021", "2022", "2023", "2024"], eje: [0, 100], series: [{ rotulo: "Tutoría", color: "#081F5C", v: [40, 50, null, 60], cifras: ["40%", "50%", "", "60%"] }, { rotulo: "Biblioteca", color: "#C24A45", v: [41, 70, 72, 75], cifras: ["41%", "70%", "72%", "75%"] }] },
  radar: { forma: "radar", ejes: ["Estados financieros", "Tributación", "Auditoría", "Finanzas", "Visión empresarial"], lo: 0.7, hi: 0.95, grupos: [{ rotulo: "Docentes", color: "#0B4F8C", v: [0.86, 0.9, 0.77, 0.8, 0.82], cifras: ["86%", "90%", "77%", "80%", "82%"] }, { rotulo: "Estudiantes", color: "#2A9D8F", v: [0.86, 0.73, 0.74, 0.77, 0.77], cifras: ["86%", "73%", "74%", "77%", "77%"] }] },
  grupos: { forma: "grupos", tope: 1, series: [{ rotulo: "Docentes", color: "#0B4F8C" }, { rotulo: "Estudiantes", color: "#2A9D8F" }], filas: Array.from({ length: 7 }, (_, i) => ({ rotulo: `Mejora ${i + 1}`, v: [0.4, 0.3], cifras: ["40%", "30%"] })) },
  histograma: { forma: "histograma", rotulos: ["0-1", "2-3", "4-6"], grupos: [{ rotulo: "Hombre", color: "#9DC3E6" }, { rotulo: "Mujer", color: "#081F5C" }], nota: "", filas: [{ v: [0.1, 0.1], cifra: "28" }, { v: [0.2, 0.2], cifra: "57" }, { v: [0.1, 0], cifra: "12" }] },
  tabla: { forma: "tabla", encabezado: "Indicador", columnas: ["Estudiantes", "Docentes"], filas: Array.from({ length: 11 }, (_, i) => ({ rotulo: `Indicador ${i + 1}`, cifras: ["87%", "90%"] })) },
  nube: { forma: "nube", palabras: ["laboral", "mercado", "cursos", "malla", "proyectos", "electivos"].map((rotulo, i) => ({ rotulo, n: 48 - i * 6, color: "#294076" })), ranking: [{ rotulo: "laboral", n: 48 }, { rotulo: "mercado", n: 42 }] },
  mapa: { forma: "mapa", caja: [1000, 900], areas: [{ d: "M0 0L10 0L10 10Z", color: "#6BAED6" }], titulo: "Distritos con más encuestados", filas: [{ rotulo: "Lima", v: 0.2, cifra: "19%", color: "#08519C" }], cifra: null },
  rango: { forma: "rango", eje: [0, 30], filas: [{ rotulo: "Hombre", lo: 2, hi: 28, q1: 8, q3: 20, centro: 14, cifra: "14" }] },
  barrasPunto: { ...barras(6), punto: true },
  paneles: { forma: "paneles", columnas: ["Estudiantes", "Docentes", "Egresados"], filas: Array.from({ length: 9 }, (_, i) => ({ rotulo: `La formación desarrolla la competencia ${i + 1}`, v: [0.87, 0.9, null], cifras: ["87%", "90%", ""] })) },
  anios: { forma: "anios", mediciones: ["2022", "2023", "2024", "2025", "2026"], color: "#081F5C", color_anterior: "#B5BCCE", paneles: ["Estudiantes", "Docentes", "Egresados", "Administrativos"].map((rotulo) => ({ rotulo, casos: "N = 210", v: [0.6, null, 0.7, 1, 0.8], cifras: ["60%", "No se compara", "70%", "100%", "80%"], actual: [false, false, false, false, true] })) },
  pendiente: { forma: "pendiente", mediciones: ["2021", "2026"], color: "#081F5C", filas: [{ rotulo: "Trato del personal administrativo", v: [0.5, 0.62], cifras: ["50%", "62%"] }, { rotulo: "Claridad de la información", v: [0.5, 0.61], cifras: ["50%", "61%"] }, { rotulo: "Tiempo de atención", v: [null, 0.4], cifras: ["", "40%"] }] },
  puntos: { forma: "puntos", eje: [30, 100], referencia: 60, encabezado: "Mediana", encabezado_detalle: "Bajo 60%", filas: ["Estudiantes", "Docentes"].map((rotulo) => ({ rotulo, color: "#2A9D8F", v: Array.from({ length: 21 }, (_, i) => 55 + (i * 7) % 30), centro: 70, cifra: "70%", detalle: "3 de 21" })) },
  lineasNivel: { forma: "partes", apiladas: true, partes: [{ titulo: "Total", dibujo: { forma: "escala", categorias, caja: "De acuerdo", filas: [filaEscala("")] } }, { titulo: "Según ciclo", dibujo: { forma: "serie", periodos: ["Quinto", "Sexto", "Séptimo"], eje: [0, 90], eje_fijo: true, series: [{ rotulo: "De acuerdo", color: "#081F5C", v: [81, 78, 74], cifras: ["81%", "78%", "74%"] }] } }] },
  cifra: { forma: "cifra", valor: "17.8 horas", rotulo: "Horas de estudio a la semana", detalle: "" },
  partes: { forma: "partes", apiladas: true, partes: [{ titulo: "Gestión", dibujo: { forma: "escala", categorias, caja: "Top Two Box", filas: [filaEscala("Autoridades"), filaEscala("Procesos")] } }, { titulo: "Atención", dibujo: { forma: "escala", categorias, caja: "Top Two Box", filas: [filaEscala("Trato"), filaEscala("Tiempo")] } }] },
};
const RANURAS = [[731, 267], [350, 267], [350, 133], [227, 100], [227, 267], [731, 69], [489, 270], [213, 270]] as const;
const entrada = (dibujo: DibujoMaqueta | null, w = 731, h = 267): EntradaConcepto => ({ dibujo, titulo: "¿Qué podría mejorar la carrera?", nota: null, filas: 6, circular: false, w, h, familia: "Arial" });
const textos = (p: readonly Pieza[]) => p.flatMap((x) => (x.tipo === "texto" ? [x] : []));
const dichos = (p: readonly Pieza[]) => textos(p).map((x) => x.texto);

describe("temas de una escala", () => {
  const largo = "Las autoridades informan a tiempo las decisiones que afectan a la Unidad.";
  const d = normalizarDibujo({ forma: "escala", categorias, caja: "Top Two Box", filas: [largo, "Los procesos son ágiles."].flatMap((t) => ["Docentes", "Estudiantes", "Egresados"].map((p) => filaEscala(p, "79%", t))) });
  const filetes = (p: readonly Pieza[]) => p.filter((x) => x.tipo === "marco" && x.h === 1).length;
  it("el enunciado usa los renglones que da su grupo de barras y sale completo", () => {
    expect(dichos(escenaConcepto(entrada(d, 731, 320))).join(" ")).toContain("afectan a la Unidad.");
  });
  it("la línea entre temas sale solo si el gráfico la pide", () => {
    expect(filetes(escenaConcepto(entrada(d)))).toBe(0);
    expect(filetes(escenaConcepto({ ...entrada(d), filete: true }))).toBe(1);
  });
});

describe("escena conceptual", () => {
  for (const [nombre, crudo] of Object.entries(CRUDOS)) {
    it(`${nombre}: en toda ranura, letra de ${LETRA_MINIMA} px o más, medidas finitas y nada fuera`, () => {
      const d = normalizarDibujo(crudo);
      expect(tieneDibujo(d)).toBe(true);
      for (const [w, h] of RANURAS) {
        const piezas = escenaConcepto(entrada(d, w, h));
        expect(piezas.length).toBeGreaterThan(1);
        expect(JSON.stringify(piezas)).not.toMatch(/NaN|Infinity|:null/);
        for (const t of textos(piezas)) {
          expect(t.z).toBeGreaterThanOrEqual(LETRA_MINIMA);
          expect(t.y, `${t.texto} en ${w}x${h}`).toBeLessThanOrEqual(h + 4);
          expect(t.x).toBeGreaterThanOrEqual(-1);
          expect(t.x).toBeLessThanOrEqual(w + 1);
        }
        for (const p of piezas) for (const r of p.tipo === "datos" ? p.rects : p.tipo === "marco" ? [p] : []) {
          expect(r.x, `${nombre} ${w}x${h}`).toBeGreaterThanOrEqual(-1);
          expect(r.x + r.w, `${nombre} ${w}x${h}`).toBeLessThanOrEqual(w + 1);
          expect(r.y + r.h, `${nombre} ${w}x${h}`).toBeLessThanOrEqual(h + 2);
        }
      }
    });
  }

  it("en columnas, cada grupo lleva su franja, sus casos y su cifra dentro de la barra", () => {
    const d = normalizarDibujo({ forma: "paneles", columnas: ["Mujer", "Hombre"], colores: ["#081F5C", "#8E9BBE"], casos: ["N = 384", "N = 236"], dentro: true, aviso: "Sale en columnas: 2 grupos y 9 respuestas no entran juntos",
      filas: [{ rotulo: "Farmacia", v: [0.64, 0.6], cifras: ["64%", "60%"] }, { rotulo: "Emergencia", v: [0.3, 0], cifras: ["30%", "0%"], tenue: true }] });
    const p = escenaConcepto(entrada(d)), t = textos(p);
    expect(t.map((x) => x.texto)).toEqual(expect.arrayContaining(["N = 384", "N = 236", "0%"]));
    const [blanca, azul] = ["64%", "60%"].map((c) => t.find((x) => x.texto === c));
    expect(blanca?.ancla).toBe("end"); expect(azul?.ancla).toBe("end");
    expect(blanca?.color).not.toBe(azul?.color);   // sobre el azul grisáceo la blanca no se lee
    expect(avisoDeDisposicion(d).join()).toContain("no entran juntos");
  });

  it("una lista única a toda la lámina muestra las diez respuestas, como el PPT, y cuenta las que no entran en una baja", () => {
    const d = normalizarDibujo({ forma: "paneles", columnas: ["Mujer", "Hombre"], colores: ["#081F5C", "#8E9BBE"], casos: ["N = 384", "N = 236"], dentro: true,
      filas: Array.from({ length: 10 }, (_, i) => ({ rotulo: `Servicio ${i + 1}`, v: [0.6, 0.4], cifras: ["60%", "40%"] })) });
    const t = dichos(escenaConcepto(entrada(d)));
    expect(t).toContain("Servicio 10"); expect(t.join()).not.toContain("más");
    expect(dichos(escenaConcepto(entrada(d, 731, 150))).join()).toMatch(/y \d opciones más/);
  });

  it("los casos bajan de línea cuando no entran junto al nombre", () => {
    const d = normalizarDibujo({ forma: "paneles", columnas: ["18 a 29 años", "30 a 44 años", "45 a 59 años", "60 años o más"], colores, casos: ["N = 113", "N = 173", "N = 171", "N = 163"], dentro: true,
      filas: [{ rotulo: "Farmacia", v: [0.6, 0.6, 0.6, 0.6], cifras: ["60%", "60%", "60%", "60%"] }] });
    const t = textos(escenaConcepto(entrada(d, 480, 267))), y = (s: string) => t.find((x) => x.texto === s)?.y ?? 0;
    expect(y("N = 113")).toBeGreaterThan(y("18 a 29 años") + 10);
  });

  it("las barras empiezan en el inicio común aunque sus rótulos sean cortos", () => {
    const corto = { forma: "barras", orientacion: "barras", tope: 1, inicio: 0.36, filas: ["Sí", "No"].map((rotulo) => ({ rotulo, v: 0.5, cifra: "50%", color: null })) };
    const x = escenaConcepto(entrada(normalizarDibujo(corto))).flatMap((p) => (p.tipo === "datos" ? p.rects.map((r) => r.x) : []));
    expect(Math.min(...x)).toBeCloseTo(731 * 0.36, 0);
  });

  it("con todos los rótulos cortos empiezan en el inicio corto; uno largo las devuelve al común", () => {
    const x = (rotulos: string[]) => Math.min(...escenaConcepto(entrada(normalizarDibujo({ forma: "barras", orientacion: "barras", tope: 1, inicio: 0.36, inicio_corto: 0.24,
      filas: rotulos.map((rotulo) => ({ rotulo, v: 0.5, cifra: "50%", color: null })) }))).flatMap((p) => (p.tipo === "datos" ? p.rects.map((r) => r.x) : [])));
    expect(x(["Agua", "Grupos de WhatsApp"])).toBeCloseTo(731 * 0.24, 0);
    expect(x(["Agua", "Página web del establecimiento de salud"])).toBeCloseTo(731 * 0.36, 0);
  });

  it("con grupos, el inicio corto pide que entren el nombre del grupo y el rótulo", () => {
    const x = (tema: string, rotulos: string[]) => Math.min(...escenaConcepto(entrada(normalizarDibujo({ ...(CRUDOS.escala as object), inicio: 0.36, inicio_corto: 0.24, caja: "", suma: "",
      filas: rotulos.map((rotulo) => ({ rotulo, tema, u: [1, 1, 1], cifras: ["33%", "33%", "33%"], caja: "" })) }))).flatMap((p) => (p.tipo === "datos" ? p.rects.map((r) => r.x) : [])));
    expect(x("Docentes", ["Mujer", "Hombre"])).toBeCloseTo(731 * 0.24, 0);
    expect(x("Correo electrónico", ["Instagram del campus", "Boletín semanal"])).toBeCloseTo(731 * 0.36, 0);
  });

  it("las cifras salen con el texto del motor y las filas que no caben se cuentan", () => {
    const p = dichos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.barras))));
    expect(p).toEqual(expect.arrayContaining(["40%", "37%", "34%", "31%", "28%", "25%", "y 3 opciones más"]));
    expect(p).not.toContain("22%");
    expect(dichos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.escala))))).toContain("y 2 filas más");
  });

  it("los casos de cada medición van bajo su columna cuando el gráfico los pide", () => {
    const crudo = { forma: "anios", color: "#081F5C", color_anterior: "#B5BCCE", paneles: [{ rotulo: "Docentes", casos: "", v: [0.6, 0.7], cifras: ["60%", "70%"], actual: [false, true], casos_medicion: ["N = 290", "N = 96"] }], mediciones: ["2025", "2026"] };
    expect(dichos(escenaConcepto(entrada(normalizarDibujo(crudo))))).toEqual(expect.arrayContaining(["N = 290", "N = 96"]));
  });
  it("la columna con pocos casos toma el gris del motor solo si el gráfico la marca", () => {
    const crudo = (gris: string[]) => ({ forma: "anios", color: "#081F5C", color_anterior: "#B5BCCE", mediciones: ["2025", "2026"], paneles: [{ rotulo: "Docentes", casos: "", v: [0.6, 0.7], cifras: ["60%", "70%"], actual: [false, true], gris, casos_medicion: [] }] });
    const colores = (gris: string[]) => escenaConcepto(entrada(normalizarDibujo(crudo(gris)))).flatMap((x) => (x.tipo === "datos" ? x.rects.map((r) => r.color) : []));
    expect(colores(["", "#8A93A8"])).toEqual(["#B5BCCE", "#8A93A8"]);
    expect(colores(["", ""])).toEqual(["#B5BCCE", "#081F5C"]);
  });
  it("el resultado por año muestra todas las mediciones de cada público y solo la actual en el color principal", () => {
    const e = escenaConcepto(entrada(normalizarDibujo(CRUDOS.anios)));
    const p = textos(e);
    for (const a of ["2022", "2023", "2024", "2025", "2026"]) expect(p.filter((x) => x.texto === a), a).toHaveLength(4);
    const colores = e.flatMap((x) => (x.tipo === "datos" ? x.rects.map((r) => r.color) : []));
    expect(colores.filter((k) => k === "#081F5C")).toHaveLength(4);
    expect(colores.filter((k) => k === "#B5BCCE")).toHaveLength(12);
  });

  it("una barra que no llega al 100 % escribe sus cifras y su total, y el resto no va en la leyenda", () => {
    const crudo = { forma: "escala", parcial: true, caja: "Lo mencionan", caja2: null, categorias: [{ rotulo: "Grave", color: "#081F5C", leyenda: true }, { rotulo: "", color: "#E1E6EF", leyenda: false }],
      filas: [{ rotulo: "Ruido", u: [0.4, 0.6], cifras: ["40%", ""], caja: "41%" }, { rotulo: "Agua", u: [0.3, 0.7], cifras: ["30%", ""], caja: "31%" }] };
    expect(dichos(escenaConcepto(entrada(normalizarDibujo(crudo))))).toEqual(expect.arrayContaining(["40%", "41%", "30%", "31%", "Grave"]));
    expect(dichos(escenaConcepto(entrada(normalizarDibujo({ ...crudo, parcial: false }))))).not.toContain("40%");
  });

  it("las filas sin tema van al final sin pisar las del último tema", () => {
    const fila = (rotulo: string, tema: string | null) => ({ rotulo, tema, u: [0.5, 0.5], cifras: ["", ""], caja: "50%" });
    const crudo = { forma: "escala", parcial: true, categorias: [{ rotulo: "", color: "#081F5C", leyenda: false }, { rotulo: "", color: "#E1E6EF", leyenda: false }],
      filas: [fila("Uno", "Tema A"), fila("Dos", "Tema A"), fila("Tres", "Tema B"), fila("Cuatro", "Tema B"), fila("Cinco", ""), fila("Seis", "")] };
    const y = textos(escenaConcepto(entrada(normalizarDibujo(crudo)))).filter((t) => /^(Uno|Dos|Tres|Cuatro|Cinco|Seis)$/.test(t.texto)).map((t) => t.y);
    expect(y).toHaveLength(6);
    for (let i = 1; i < y.length; i++) expect(y[i] - y[i - 1]).toBeGreaterThan(14);
  });

  it("la pendiente escribe una vez la cifra que comparten dos preguntas y no pisa sus rótulos", () => {
    const p = textos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.pendiente))));
    expect(p.filter((x) => x.texto === "50%")).toHaveLength(1);
    const [a, b] = ["62%", "61%"].map((c) => p.find((x) => x.texto === c)?.y ?? 0);
    expect(b - a).toBeGreaterThanOrEqual(LETRA_MINIMA);
  });

  it("cada pregunta del panorama tiene su punto y dos iguales no se tapan", () => {
    const p = escenaConcepto(entrada(normalizarDibujo(CRUDOS.puntos))).flatMap((x) => (x.tipo === "punto" ? [`${x.x.toFixed(2)},${x.y.toFixed(2)}`] : []));
    expect(p).toHaveLength(42);
    expect(new Set(p).size).toBe(42);
  });

  it("con Top Two Box hay una cifra por fila; sin él, las de cada respuesta", () => {
    const con = dichos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.escala))));
    expect(con.filter((t) => t === "79%")).toHaveLength(6);
    expect(con).not.toContain("47%");
    expect(dichos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.escalaSinCaja))))).toEqual(expect.arrayContaining(["17%", "47%", "32%"]));
  });

  it("los temas no se parten: salen los dos que caben enteros y el resto se cuenta", () => {
    const p = dichos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.escalaTemas))));
    expect(p).toEqual(expect.arrayContaining(["Tributación", "Auditoría", "y 3 filas más"]));
    expect(p).not.toContain("Finanzas");
  });

  it("en un panel chico el empate no elige una respuesta", () => {
    const filas = [{ rotulo: "Octavo", v: 0.2035, cifra: "20%" }, { rotulo: "Noveno", v: 0.203, cifra: "20%" }, { rotulo: "Décimo", v: 0.1, cifra: "10%" }];
    expect(mayores(filas).rotulo).toBe("Octavo y Noveno");
    expect(mayores(filas.slice(1)).rotulo).toBe("Noveno");
  });

  it("mientras llegan las cifras hay pistas y ningún número", () => {
    const p = escenaConcepto({ ...entrada(null), titulo: "¿Sabe dónde consultar la misión?" });
    expect(dichos(p).join(" ")).not.toMatch(/\d/);
    expect(p.some((x) => x.tipo === "datos")).toBe(false);
    expect(p.filter((x) => x.tipo === "marco")).toHaveLength(12);
  });

  it("la nota de aviso se dice en su renglón", () => {
    const p = textos(escenaConcepto({ ...entrada(normalizarDibujo(CRUDOS.barras)), nota: { texto: "Sale en 2 láminas", aviso: true } }));
    expect(p.at(-1)).toMatchObject({ texto: "Sale en 2 láminas", peso: 700 });
  });

  it("dos bloques con la misma escala comparten una leyenda", () => {
    expect(dichos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.partes)))).filter((t) => t === "De acuerdo")).toHaveLength(1);
  });

  it("dos bloques con una escala y otro con otra: una leyenda por escala, al pie de su tramo, y ninguna fila callada", () => {
    const bloque = (titulo: string, nombres: readonly string[]) => ({ titulo, dibujo: { forma: "escala", categorias: nombres.map((rotulo, i) => ({ rotulo, color: colores[i], leyenda: true })), caja: "Top Two Box", filas: [filaEscala(`${titulo} uno`), filaEscala(`${titulo} dos`)] } });
    const acuerdo = categorias.map((c) => c.rotulo), satis = ["Muy insatisfecho", "Insatisfecho", "Satisfecho", "Muy satisfecho"];
    const p = dichos(escenaConcepto(entrada(normalizarDibujo({ forma: "partes", apiladas: true, partes: [bloque("Gestión", acuerdo), bloque("Formación", acuerdo), bloque("Atención", satis)] }))));
    expect(p.filter((t) => t === "De acuerdo")).toHaveLength(1);
    expect(p.filter((t) => t === "Satisfecho")).toHaveLength(1);
    expect(p.indexOf("De acuerdo")).toBeGreaterThan(p.indexOf("Formación dos"));
    expect(p.some((t) => /más$/.test(t))).toBe(false);
  });

  it("una escala de cinco puntos sirve de leyenda a la de cuatro; un color con dos nombres, no", () => {
    const esc = (r: readonly string[], c: readonly string[]) => normalizarDibujo({ forma: "escala", caja: null, categorias: r.map((rotulo, i) => ({ rotulo, color: c[i], leyenda: true })), filas: [{ rotulo: "a", u: r.map(() => 1 / r.length), cifras: r.map(() => "20%") }] }) as DibujoEscala;
    const cinco = esc(["Mal", "Regular", "Bien"], ["#111111", "#999999", "#222222"]), cuatro = esc(["Mal", "Bien"], ["#111111", "#222222"]);
    expect(leyendaComun([cuatro, cinco]).map((k) => k.rotulo)).toEqual(["Mal", "Regular", "Bien"]);
    expect(leyendaComun([cuatro, esc(["No", "Sí"], ["#111111", "#222222"])])).toEqual([]);
  });

  it("el radar lleva su tabla al costado, con todos los empates en negrita, y no la lleva si la lámina la apaga", () => {
    const con = textos(escenaConcepto(entrada(normalizarDibujo({ ...(CRUDOS.radar as object), tabla: true }))));
    expect(con.filter((t) => t.texto === "86%").map((t) => t.peso)).toEqual([700, 700]);
    expect(con.find((t) => t.texto === "73%")?.peso).toBe(400);
    expect(dichos(escenaConcepto(entrada(normalizarDibujo({ ...(CRUDOS.radar as object), tabla: false })))).filter((t) => t.includes("%"))).toEqual(["Eje: 70 a 95%"]);
  });

  it("las palabras de la nube no se pisan", () => {
    const palabras = Array.from({ length: 28 }, (_, i) => ({ rotulo: `palabra${"x".repeat(i % 7)}${i}`, n: 60 - i * 2, color: "#294076" }));
    const c = textos(escenaConcepto(entrada(normalizarDibujo({ forma: "nube", palabras, ranking: [] })))).filter((t) => t.texto.startsWith("palabra"))
      .map((t) => { const w = medirTexto(t.texto, t.z, 700, "Arial") / 2; return { x0: t.x - w, x1: t.x + w, y0: t.y - t.z * 0.8, y1: t.y + t.z * 0.1 }; });
    expect(c.length).toBeGreaterThan(12);
    c.forEach((a, i) => c.slice(i + 1).forEach((b) => expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1).toBe(false)));
  });

  it("al centro de la dona va la respuesta que destaca la lámina, no la mayor", () => {
    const p = dichos(escenaConcepto(entrada(normalizarDibujo({ ...(CRUDOS.dona as object), centro: { cifra: "41%", rotulo: "No" } }), 350, 133)));
    expect(p).toContain("41%");
  });
});

describe("rotulosDistintivos", () => {
  const r = ["La formación desarrolla la competencia: Tributación.", "La formación desarrolla la competencia: Auditoría.", "Los espacios son suficientes."];
  it("si no caben, muestra lo que distingue a los que empiezan igual", () => {
    expect(rotulosDistintivos(r, (s) => s.length < 40)).toEqual(["…Tributación.", "…Auditoría.", r[2]]);
  });
  it("si caben, quedan enteros", () => expect(rotulosDistintivos(r, () => true)).toEqual(r));
  it("dos rótulos iguales no se vacían", () => expect(rotulosDistintivos(["a b c d e", "a b c d e"], () => false)).toEqual(["…e", "…e"]));
});

describe("repartirFilas", () => {
  it("nunca más de seis ni menos de una, y lo que falta cuadra", () => {
    expect(repartirFilas(6, 240)).toEqual({ filas: 6, alto: 240, resto: 0 });
    expect(repartirFilas(9, 240)).toMatchObject({ filas: 6, resto: 3 });
    expect(repartirFilas(9, 20)).toMatchObject({ filas: 1, resto: 8 });
  });
});

describe("normalizador", () => {
  it("lo desconocido o vacío no se dibuja", () => {
    expect(normalizarDibujo({ forma: "holograma" })).toEqual({ forma: "sin_dibujo" });
    expect(normalizarDibujo(null)).toEqual({ forma: "sin_dibujo" });
    expect(normalizarDibujo({ forma: "barras", filas: [] })).toEqual({ forma: "sin_datos" });
    expect(normalizarDibujo({ forma: "error", ref: "x" })).toEqual({ forma: "error" });
    expect(normalizarDibujo({ forma: "partes", partes: [{ titulo: "a", dibujo: { forma: "x" } }] })).toEqual({ forma: "sin_dibujo" });
    for (const f of ["sin_dibujo", "sin_datos", "error"] as const) expect(tieneDibujo({ forma: f })).toBe(false);
  });
  it("una sola fila que llega sin arreglo se lee igual", () => {
    expect(normalizarCifrasMaqueta({ graficos: { grafico: { forma: "barras", tope: 1, filas: { rotulo: "Sí", v: 0.5, cifra: "50%" } } } }).grafico).toMatchObject({ forma: "barras", filas: [{ rotulo: "Sí", cifra: "50%" }] });
  });
});

describe("memoria de cifras", () => {
  const slide = (extra: Record<string, unknown> = {}): Slide => ({ id: "a", tipo: "p_slide_2_graficos", payload: { titulo: "Uno", izquierda: { graficador: "p_pie", args: { var: "p1" } }, derecha: { graficador: "p_donut", args: { var: "p2" } }, ...extra } } as unknown as Slide);
  it("escribir un texto no recalcula; cambiar un gráfico recalcula sólo ése; un filtro, los dos", () => {
    const a = clavesDeCifras(slide(), "ctx");
    expect(slotsConGrafico(slide()).sort()).toEqual(["derecha", "izquierda"]);
    expect(clavesDeCifras(slide({ titulo: "Dos", base: "Base: 10", meta: { antetitulo: "Sección" } }), "ctx").get("izquierda")).toBe(clavesDeCifras(slide({ meta: {} }), "ctx").get("izquierda"));
    const b = clavesDeCifras(slide({ derecha: { graficador: "p_donut", args: { var: "p9" } } }), "ctx");
    expect(b.get("izquierda")).toBe(a.get("izquierda"));
    expect(b.get("derecha")).not.toBe(a.get("derecha"));
    expect(clavesDeCifras(slide({ filtros: { sede: "1" } }), "ctx").get("izquierda")).not.toBe(a.get("izquierda"));
    expect(clavesDeCifras(slide(), "otra paleta").get("izquierda")).not.toBe(a.get("izquierda"));
  });
  it("pide sólo las ranuras que faltan y conserva lo demás de la lámina", () => {
    const s = laminaConSlots(slide({ filtros: { sede: "1" } }), ["derecha"]).payload as Record<string, unknown>;
    expect(Object.keys(s).sort()).toEqual(["derecha", "filtros", "titulo"]);
  });
  it("con dependencia, la lámina va entera y cambiar el gráfico que habilita recalcula al dependiente", () => {
    const meta = { dependencia: { de: "izquierda", habilita: ["Sí"] } }, con = slide({ meta });
    const p = laminaConSlots(con, ["derecha"]).payload as Record<string, unknown>;
    expect(p.izquierda).toBeTruthy(); expect(p.meta).toEqual(meta);
    const otro = slide({ meta, izquierda: { graficador: "p_pie", args: { var: "otra" } } });
    expect(clavesDeCifras(otro, "ctx").get("derecha")).not.toBe(clavesDeCifras(con, "ctx").get("derecha"));
  });
});

describe("pintura", () => {
  const pintar = (d: DibujoMaqueta | null, recalculando = false) => renderToStaticMarkup(<ConceptoRanura clave="s|g" recalculando={recalculando} {...entrada(d)} />);
  it("la entrada sólo con cifras, y lo anterior atenuado al recalcular", () => {
    expect(pintar(null)).not.toContain("is-entrada");
    expect(pintar(normalizarDibujo(CRUDOS.barras))).toContain("is-entrada");
    expect(pintar(normalizarDibujo(CRUDOS.barras), true)).toContain("is-recalculando");
  });
});

it("a menos de 780 px la letra no se achica: la hoja se dibuja en sus propios píxeles", () => {
  expect(unidadesDeHoja(1140)).toBe(780);
  expect(unidadesDeHoja(487)).toBe(480);
  expect(unidadesDeHoja(0)).toBe(780);
});

describe("textos de la maqueta", () => {
  it("el subtítulo vacío que llega como {} no se escribe", () => {
    expect(subtituloDeLamina({ subtitulo: {} })).toBeNull();
    expect(subtituloDeLamina({ subtitulo: "  " })).toBeNull();
    expect(subtituloDeLamina({ subtitulo: "¿Qué tan de acuerdo está?" })).toBe("¿Qué tan de acuerdo está?");
  });
  it("dice por qué no hay cifras, salvo cuando ya se pide la pregunta", () => {
    expect(avisoSinCifras({ forma: "sin_datos" }, false)).toEqual(["Sin respuestas para graficar"]);
    expect(avisoSinCifras({ forma: "sin_datos" }, false, "Falta X.")).toEqual(["Falta X."]);
    expect(avisoSinCifras({ forma: "error" }, false)).toEqual(["No se pudieron calcular las cifras"]);
    expect(avisoSinCifras({ forma: "sin_datos" }, true)).toEqual([]);
    expect(avisoSinCifras({ forma: "sin_dibujo" }, false)).toEqual([]);
    expect(avisoSinCifras(null, false)).toEqual([]);
  });
});

describe("la maqueta dice lo que dirá la lámina", () => {
  it("la única afirmación encabeza su barra, y no se repite si ya está escrita arriba", () => {
    const d = normalizarDibujo({ ...(CRUDOS.escalaUna as object), filas: [filaEscala("La biblioteca cuenta con el material que necesito.")] });
    expect(dichos(escenaConcepto(entrada(d))).join(" ")).toContain("La biblioteca cuenta con el material que necesito.");
    const repetida = dichos(escenaConcepto({ ...entrada(d), titulo: "La biblioteca cuenta con el material que necesito" })).join(" ");
    expect(repetida.match(/biblioteca/g)).toHaveLength(1);
  });

  it("el radar con el eje ajustado a los datos lo dice; de 0 a 100 no hace falta", () => {
    expect(dichos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.radar))))).toContain("Eje: 70 a 95%");
    expect(dichos(escenaConcepto(entrada(normalizarDibujo({ ...(CRUDOS.radar as object), lo: 0, hi: 1 }))))).not.toContain("Eje: 0 a 100%");
  });

  it("un público sin una de las preguntas corta su línea: ni va al centro ni se rellena", () => {
    const r = CRUDOS.radar as { grupos: { v: (number | null)[]; cifras: string[] }[] };
    const d = normalizarDibujo({ ...r, tabla: true, grupos: [r.grupos[0], { ...r.grupos[1], v: [0.86, 0.73, null, 0.77, 0.77], cifras: ["86%", "73%", "—", "77%", "77%"] }] });
    const piezas = escenaConcepto(entrada(d)), trazos = piezas.flatMap((x) => (x.tipo === "trazo" && x.dato ? [x] : []));
    expect(trazos.map((x) => !!x.relleno)).toEqual([true, false]);
    expect(trazos[1].d.match(/M/g)).toHaveLength(3);
    expect(piezas.filter((x) => x.tipo === "punto")).toHaveLength(4);
    expect(dichos(piezas)).toContain("—");
  });

  it("láminas, base y pregunta del motor llegan sólo si dicen algo", () => {
    expect(normalizarDibujo({ ...(CRUDOS.torta as object), laminas: 3, base: "Base: 172 estudiantes", con_pregunta: true })).toMatchObject({ laminas: 3, base: "Base: 172 estudiantes", conPregunta: true });
    const callado = normalizarDibujo({ ...(CRUDOS.torta as object), laminas: 1, base: "", subtitulo: {} });
    for (const k of ["laminas", "base", "subtitulo", "conPregunta"]) expect(callado).not.toHaveProperty(k);
  });

  it("la pregunta va sobre el gráfico sólo cuando la lámina la escribe", () => {
    const torta = normalizarDibujo(CRUDOS.torta), p = { subtitulo: null, dibujo: torta, pregunta: "Sexo", conTitulo: true };
    expect(lineaDelGrafico(p)).toBeNull();
    expect(lineaDelGrafico({ ...p, subtitulo: "Perfil" })).toBe("Perfil");
    expect(lineaDelGrafico({ ...p, conTitulo: false })).toBe("Sexo");
    expect(lineaDelGrafico({ ...p, dibujo: { ...torta, conPregunta: true } })).toBe("Sexo");
    expect(lineaDelGrafico({ ...p, dibujo: { ...torta, subtitulo: "Acuerdo por competencia" } })).toBe("Acuerdo por competencia");
  });
});

describe("el Top Two Box no pesa más que las demás cifras", () => {
  it("con una afirmación mide lo que las cifras de la barra; con varias, lo que el rótulo de su fila", () => {
    const una = textos(escenaConcepto(entrada(normalizarDibujo(CRUDOS.escalaUna))));
    expect(una.find((t) => t.texto === "79%")?.z).toBe(una.find((t) => t.texto === "47%")?.z);
    const varias = textos(escenaConcepto(entrada(normalizarDibujo({ ...(CRUDOS.escala as object), filas: [filaEscala("Biblioteca"), filaEscala("Tutoría")] }))));
    const caja = varias.filter((t) => t.texto === "79%");
    expect(caja.map((t) => t.z)).toEqual([14, 14]);
    expect(varias.find((t) => t.texto === "Biblioteca")?.z).toBe(14);
    expect(caja[1].y - caja[0].y).toBeLessThanOrEqual(78);
  });
});

describe("la llave de la pregunta con filtro", () => {
  it("abraza las barras que habilitan, deja el resto tenue y no toca las cifras", () => {
    const d = normalizarDibujo({ forma: "barras", orientacion: "barras", tope: 1, encabezado: null, filas: ["Dependiente", "Independiente", "Busca empleo"].map((rotulo) => ({ rotulo, v: 0.3, cifra: "30%", color: "#081F5C", destacada: false })) });
    const piezas = escenaConcepto({ ...entrada(d, 350, 267), llave: { k: 2, x: 380, y: 9 } });
    const llave = piezas.find((x) => x.tipo === "trazo") as Extract<Pieza, { tipo: "trazo" }>;
    const [, a, x, b] = /^M[\d.]+ ([\d.]+)H([\d.]+)V([\d.]+)/.exec(llave.d)!.map(Number);
    const barras = piezas.flatMap((p) => (p.tipo === "datos" ? p.rects : []));
    expect(a).toBeCloseTo(barras[0].y); expect(b).toBeCloseTo(barras[1].y + barras[1].h);
    expect(barras[2].color).not.toBe(barras[0].color);
    const cifras = textos(piezas).filter((t) => t.texto === "30%");
    for (const t of cifras) expect(t.x).toBeLessThan(x - 7);
  });

  it("quiénes responden va bajo la pregunta", () => {
    const t = textos(escenaConcepto({ ...entrada(normalizarDibujo(barras(3)), 350, 267), quienes: "Sólo quienes trabajan" }));
    expect(t.find((x) => x.texto === "Sólo quienes trabajan")!.y).toBeLessThan(60);
  });
});

describe("las tablas con casos y leyenda, y la segunda columna de cifras", () => {
  const leer = (d: unknown) => textos(escenaConcepto(entrada(normalizarDibujo(d), 900, 340))).map((t) => t.texto);
  const fila = (i: number) => ({ rotulo: `Zona ${i}`, n: `${100 + i}`, cifras: ["+3", "-12"], colores: ["#DCE6F3", "#F3B796"], textos: ["#081F5C", "#081F5C"] });
  it("la tabla lleva su columna N, sus doce filas y los cortes de la escala", () => {
    const t = leer({ forma: "calor", columnas: ["A", "B"], casos: "N", leyenda: { titulo: "Diferencia", escala: true, colores: ["#E98A5B", "#5B84B8"], rotulos: ["-10", "0", "+10"] }, filas: Array.from({ length: 12 }, (_, i) => fila(i)) });
    for (const x of ["N", "100", "111", "Diferencia", "-10", "+10"]) expect(t).toContain(x);
  });
  it("la suma de respuestas va en su columna, además del total", () => {
    const t = leer({ ...(CRUDOS.escala as object), suma: "Satisfechos", filas: [{ ...filaEscala("Biblioteca"), suma: "31%" }, { ...filaEscala("Tutoría"), suma: "12%" }] });
    for (const x of ["79%", "31%", "12%"]) expect(t).toContain(x);
  });
});

describe("los títulos de columna completos", () => {
  it("una palabra que no entra se parte por sílabas y ninguna se recorta", async () => {
    const { partirPalabras } = await import("./medirTexto");
    expect(partirPalabras("Laboratorio", 62, 13, 700)).toBe("Labora- torio");
    expect(partirPalabras("Ecografía", 50, 13, 700)).toBe("Eco- grafía");
    expect(partirPalabras("Agua", 60, 13, 700)).toBe("Agua");
    const columnas = ["Consulta externa", "Farmacia", "Laboratorio", "Vacunación", "Emergencia", "Rayos X y ecografía", "Odontología", "Psicología", "Terapia física", "Control prenatal"];
    const fila = { rotulo: "Centro de salud Oeste", n: "62", cifras: columnas.map(() => "+3"), colores: [], textos: [] };
    const t = textos(escenaConcepto(entrada(normalizarDibujo({ forma: "calor", columnas, casos: "N", filas: Array.from({ length: 11 }, () => fila) }), 900, 340))).map((x) => x.texto);
    expect(t.filter((x) => x.endsWith("…"))).toEqual([]);
  });
});

describe("la comparación de muchos públicos", () => {
  const NOMBRES = ["Docentes", "Administrativos", "Estudiantes de pregrado", "Estudiantes de posgrado", "Egresados de pregrado", "Egresados de posgrado"];
  const brecha = (extra: object, n = 6) => normalizarDibujo({ forma: "brecha", eje: [40, 100], encabezado: "Diferencia", grupos: NOMBRES.slice(0, n).map((rotulo, i) => ({ rotulo, color: `#00000${i}` })),
    filas: [{ rotulo: "Tema", v: [60, 70, 60, 65, 80, 75].slice(0, n), cifras: ["60", "70", "60", "65", "80", "75"].slice(0, n), diferencia: "20" }], ...extra });
  const escena = (d: DibujoMaqueta) => escenaConcepto(entrada(d, 731, 320));
  it("las barras de diferencia dibujan la marca y los casos, y las columnas por público, su Top Two Box y los extremos", () => {
    const fila = (rotulo: string, diferencia: string, marca: string) => ({ rotulo, v: [60, 40], cifras: ["60", "40"], diferencia, marca });
    const barras = textos(escena(normalizarDibujo({ forma: "brecha", eje: [-40, 40], encabezado: "Diferencia", barras: true, con_cifras: true, casos: ["N = 120", "N = 100"],
      grupos: [{ rotulo: "Norte", color: "#111111" }, { rotulo: "Sur", color: "#222222" }], filas: [fila("Limpieza", "+20", "grande"), fila("Transporte", "+3", "menor")] })));
    expect(barras.map((t) => t.texto)).toEqual(expect.arrayContaining(["N = 120", "N = 100", "20", "3"]));
    const columnas = textos(escena(normalizarDibujo({ forma: "paneles", vertical: true, columnas: ["Norte", "Sur"], resumen: ["Top Two Box 75%", "Top Two Box 40%"], color_resumen: "#3B7A2A", extremos: "1 es nada y 7 es mucho.",
      filas: [{ rotulo: "7", v: [0.4, 0.2], cifras: ["40%", "20%"] }] }))).map((t) => t.texto);
    expect(columnas).toEqual(expect.arrayContaining(["Top Two Box 75%", "Top Two Box 40%", "1 es nada y 7 es mucho."]));
  });
  it("ningún nombre se corta: la leyenda pasa a otro renglón y las columnas del mapa bajan la letra", () => {
    const leyenda = textos(escena(brecha({}))).map((t) => t.texto);
    for (const n of NOMBRES) expect(leyenda).toContain(n);
    const columnas = [...NOMBRES, "Egresados de la escuela"];
    const calor = normalizarDibujo({ forma: "calor", columnas, caja: null, filas: [{ rotulo: "Tema", cifras: columnas.map(() => "50%"), colores: columnas.map(() => "#fff"), textos: columnas.map(() => "#000"), caja: null }] });
    expect(textos(escena(calor)).map((t) => t.texto).filter((t) => t.endsWith("…"))).toEqual([]);
  });
  it("dos públicos con la misma cifra se ven los dos", () => {
    const puntos = escena(brecha({})).filter((p): p is Extract<Pieza, { tipo: "punto" }> => p.tipo === "punto").slice(6);
    expect(new Set(puntos.map((p) => `${p.x.toFixed(1)}|${p.y.toFixed(1)}`)).size).toBe(6);
  });
  it("con el más alto y el más bajo, solo esos llevan nombre y color; en barras van las cifras de los dos", () => {
    const ext = textos(escena(brecha({ extremos: true }, 5))).map((t) => t.texto);
    expect(ext).toContain("Egresados de pregrado"); expect(ext).not.toContain("Administrativos");
    const bar = textos(escena(brecha({ barras: true, con_cifras: true, lados: ["Izquierda", "Derecha"] }, 2))).map((t) => t.texto);
    expect(bar).toEqual(expect.arrayContaining(["60", "70", "Izquierda", "Derecha"]));
  });
});
