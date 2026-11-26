// I11 del rediseño (2026-10-14), corregido tras el verificador de la fase (2026-10-15). El orden esperado sale de
// recorrer a mano `.word_documento` (api/R/reporte_word_documento.R ~l.101–175) con este plan. Mata: numerar capítulos
// con los números de la app, numerar gráficos desde 1 cuando «Cómo leer» ya gastó figuras, contar las cifras destacadas
// como figuras, o dejar fuera la «Introducción» que abre un texto antes de la primera sección.
import { describe, expect, it } from "vitest";
import { ENTRADAS_POR_PAGINA, contarFiguras, oracion, paginasWord, type ElementoWord, type PaginaWord } from "./paginasWord";

const g = (graficador: string, pregunta: string): ElementoWord => ({ clase: "grafico", graficador, pregunta, base: null });
const plan: ElementoWord[] = [
  { clase: "texto", titulo: "Objetivo" },
  { clase: "seccion", nivel: 1, titulo: "1. PERFIL DE LOS PÚBLICOS" },
  g("p_barras_categoricas", "Ciclo"), g("p_pie", "Sexo"),
  { clase: "cifras" },
  g("p_histograma", "Edad"),
  { clase: "seccion", nivel: 2, titulo: "Servicios" },
  g("p_barras_multiapiladas", "Tutoría"),
];
const capitulos = (ps: PaginaWord[]): unknown[] => ps.flatMap((p): unknown[] => (p.clase === "capitulo" ? [[p.titulos, p.figuras.map((f) => f.numero)]] : p.clase === "como-leer" ? [[`como-leer ${p.numero}`, p.figuras]] : []));

describe("páginas de la vista Word, con la numeración del motor", () => {
  it("Introducción, «Cómo leer» con sus figuras y los capítulos renumerados; las cifras no son figura", () => {
    const ps = paginasWord(plan, { tituloInforme: "Acreditación", hayEscalas: true, hayBottom: true });
    expect(capitulos(ps)).toEqual([
      [["1. Introducción", "1.1. Objetivo"], []],
      ["como-leer 2", [1, 2, 3]],
      [["3. Perfil de los públicos"], [4, 5]],   // la apertura ocupa un tercio de la página: debajo caben dos figuras
      [[], [6]],                                 // tres por página en las demás: calibrado con el Word real (63 páginas)
      [["3.1. Servicios"], [7]],
    ]);
    const indice = ps[1];
    expect(indice.clase === "indice" && indice.entradas.map((e) => `${e.numero} ${e.titulo}`)).toEqual([
      "1. Introducción", "1.1. Objetivo", "2. Cómo leer este informe", "3. Perfil de los públicos", "3.1. Servicios",
    ]);
    expect(contarFiguras(ps)).toBe(7);
  });

  it("sin escalas no hay «Cómo leer»; un gráfico sin capítulo abre «Resultados»", () => {
    const ps = paginasWord([g("p_pie", "Sexo")], { tituloInforme: "X", hayEscalas: false, hayBottom: false });
    expect(capitulos(ps)).toEqual([[["1. Resultados"], [1]]]);
  });

  it("sin Bottom Two Box, «Cómo leer» gasta dos figuras", () => {
    const ps = paginasWord([{ clase: "seccion", nivel: 1, titulo: "Escalas" }, g("p_barras_apiladas", "A")], { tituloInforme: "X", hayEscalas: true, hayBottom: false });
    expect(capitulos(ps)).toEqual([["como-leer 1", [1, 2]], [["2. Escalas"], [3]]]);
  });

  it("tipo oración como `.word_oracion`: sólo los títulos en mayúsculas", () => {
    expect(oracion("PERFIL DE LOS PÚBLICOS")).toBe("Perfil de los públicos");
    expect(oracion("Perfil de los Públicos")).toBe("Perfil de los Públicos");
    expect(oracion("TTB")).toBe("TTB");
  });

  it("un «Contenido» largo sigue en otra página y los folios siguientes corren", () => {
    const muchas: ElementoWord[] = Array.from({ length: ENTRADAS_POR_PAGINA + 3 }, (_, i) => ({ clase: "seccion", nivel: 1, titulo: `Capítulo ${i + 1}` }));
    const ps = paginasWord(muchas, { tituloInforme: "X", hayEscalas: false, hayBottom: false });
    const indices = ps.filter((p) => p.clase === "indice");
    expect(indices.map((p) => p.clase === "indice" && [p.entradas.length, p.folio, p.indices.length])).toEqual([[ENTRADAS_POR_PAGINA, 2, 0], [3, 3, 1]]);
    const primera = ps.find((p) => p.clase === "capitulo");
    expect(primera && "folio" in primera && primera.folio).toBe(4);
  });

  it("modo automático: usa las secciones dadas, solo gasta figuras de las que van, y vacío omite el capítulo", () => {
    const plan: ElementoWord[] = [{ clase: "seccion", nivel: 1, titulo: "Escalas" }, g("p_barras_apiladas", "A")];
    const base = { tituloInforme: "X", hayEscalas: true, hayBottom: true };
    const a = paginasWord(plan, { ...base, comoLeerAuto: ["redondeo", "misma_escala", "bases_chicas"] });
    const cl = a.find((p) => p.clase === "como-leer");
    expect(cl && cl.clase === "como-leer" && cl.secciones).toEqual(["Redondeo de las cifras", "Una misma escala, muchas redacciones", "Bases chicas e información faltante"]);
    expect(cl && cl.clase === "como-leer" && cl.figuras).toEqual([]);
    expect(paginasWord(plan, { ...base, comoLeerAuto: [] }).some((p) => p.clase === "como-leer")).toBe(false);
    // el valor explícito manda sobre el automático
    expect(paginasWord(plan, { ...base, comoLeer: true, comoLeerAuto: [] }).some((p) => p.clase === "como-leer")).toBe(true);
  });
  // Formato Original (reporte_word_formato.R). Mata: unas pautas que sigan saliendo como capítulo, que no esperen al
  // cierre de la metodología o que corran la numeración de los capítulos de resultados.
  it("formato Original: las pautas son el último apartado de la metodología del plan y no suman capítulo", () => {
    const conMetodologia: ElementoWord[] = [
      { clase: "texto", titulo: "Objetivo" },
      { clase: "seccion", nivel: 1, titulo: "DISEÑO METODOLÓGICO" },
      { clase: "seccion", nivel: 2, titulo: "Tipo y técnica" },
      { clase: "seccion", nivel: 1, titulo: "PERFIL" },
      g("p_barras_multiapiladas", "Tutoría"),
    ];
    const ps = paginasWord(conMetodologia, { tituloInforme: "Acreditación", hayEscalas: true, hayBottom: false, formato: "original" });
    const indice = ps.flatMap((p) => (p.clase === "indice" ? p.entradas.map((e) => `${e.numero} ${e.titulo}`) : []));
    expect(indice).toEqual(["1. Introducción", "1.1. Objetivo", "2. Diseño metodológico", "2.1. Tipo y técnica",
      "2.2. Pautas para la lectura del informe", "3. Perfil"]);
    const pautas = ps.find((p) => p.clase === "como-leer");
    expect(pautas).toMatchObject({ numero: 2, apartado: "2.2" });
    expect(pautas && "capitulo" in pautas).toBe(false);
    expect(ps.findIndex((p) => p.clase === "como-leer")).toBeLessThan(ps.findIndex((p) => p.clase === "capitulo" && p.titulos[0] === "3. Perfil"));
  });

  it("formato Original sin capítulo de metodología en el plan: el Word lo abre para las pautas, antes de los resultados", () => {
    const ps = paginasWord(plan, { tituloInforme: "Acreditación", hayEscalas: true, hayBottom: false, formato: "original" });
    const indice = ps.flatMap((p) => (p.clase === "indice" ? p.entradas.filter((e) => e.nivel === 1).map((e) => `${e.numero} ${e.titulo}`) : []));
    expect(indice).toEqual(["1. Introducción", "2. Metodología", "3. Perfil de los públicos"]);
    expect(ps.find((p) => p.clase === "como-leer")).toMatchObject({ numero: 2, apartado: "2.1", capitulo: "2. Metodología" });
    // Sin pautas no se abre una metodología vacía.
    const sin = paginasWord(plan, { tituloInforme: "Acreditación", hayEscalas: true, hayBottom: false, comoLeer: false, formato: "original" });
    expect(sin.some((p) => p.clase === "como-leer")).toBe(false);
    expect(sin.flatMap((p) => (p.clase === "indice" ? p.entradas : [])).some((e) => e.titulo === "Metodología")).toBe(false);
  });
});
