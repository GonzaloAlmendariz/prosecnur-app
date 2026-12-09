import { describe, expect, it } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { FuenteDelTablero, Resultado, VariableDeFuente } from "../modelo/tipos";
import {
  avisoDeCategoriasChicas,
  categoriaElegible,
  ejemploDeBasePequena,
  ejemplosDelMinimo,
  escalasConExtremos,
  filtrosCandidatos,
  filtrosConBasePequena,
  listasDeEscala,
  opcionesConPocosCasos,
  opcionesOcultas,
  preguntasPorSeccion,
  propuestasDeEscala,
} from "./modeloDatos";

const escala = [1, 2, 3, 4, 5].map((n) => ({ codigo: String(n), etiqueta: ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"][n - 1] }));

const variable = (v: Partial<VariableDeFuente> & { variable: string }): VariableDeFuente => ({
  etiqueta: v.variable, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null,
  seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1, ...v,
});

const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 1283, con_peso: 1283 }, ponderado: false, avisos: [],
  variables: [
    variable({
      variable: "sexo", etiqueta: "¿Cuál es su sexo?", sirve_como_corte: true, seccion_raiz: { id: "g1", etiqueta: "Datos Generales" },
      categorias: [
        { codigo: "1", etiqueta: "Hombre", n: 640, menos_del_minimo: false },
        { codigo: "3", etiqueta: "Otros", n: 2, menos_del_minimo: true },
      ],
    }),
    variable({
      variable: "edu", etiqueta: "Nivel educativo", sirve_como_corte: true, seccion_raiz: { id: "g1", etiqueta: "Datos Generales" },
      categorias: [{ codigo: "1", etiqueta: "Primaria o menos", n: 22, menos_del_minimo: false }, { codigo: "2", etiqueta: "Secundaria", n: 597, menos_del_minimo: false }],
    }),
    variable({ variable: "A7", etiqueta: "Huyen por violencia", tipo: "escala", ordinal: true, lista: "acuerdo", opciones: escala, seccion_raiz: { id: "g2", etiqueta: "Actitudes" } }),
    variable({ variable: "A8", etiqueta: "Vienen por economía", tipo: "escala", ordinal: true, lista: "acuerdo", opciones: escala, seccion_raiz: { id: "g2", etiqueta: "Actitudes" } }),
    variable({ variable: "M4", etiqueta: "Situación laboral", opciones: escala, ordinal: null }),
  ],
};

describe("lecturas de la sección Datos", () => {
  it("las preguntas van por sección y la búsqueda mira enunciado, rótulo y sección sin tildes", () => {
    const grupos = preguntasPorSeccion(fuente, { rotulos: { A7: "Huyen" } }, "");
    expect(grupos.map((g) => [g.seccion, g.preguntas.length])).toEqual([["Datos Generales", 2], ["Actitudes", 2], ["Preguntas sin sección", 1]]);
    expect(preguntasPorSeccion(fuente, { rotulos: {} }, "actitudes")[0].preguntas.map((v) => v.variable)).toEqual(["A7", "A8"]);
  });

  it("solo las que R acepta pueden ser filtro", () => {
    expect(filtrosCandidatos(fuente).map((v) => v.variable)).toEqual(["sexo", "edu"]);
  });

  it("los extremos solo se ofrecen en listas que el analista confirmó como escala, una vez por lista", () => {
    expect(escalasConExtremos(fuente, { escalas: { confirmadas: [], descartadas: [] } })).toEqual([]);
    const e = escalasConExtremos(fuente, { escalas: { confirmadas: ["acuerdo"], descartadas: [] } });
    expect(e).toHaveLength(1);
    expect(e[0].preguntas.map((v) => v.variable)).toEqual(["A7", "A8"]);
    expect(e[0].extremos.favorable.codigos).toEqual(["4", "5"]);
  });

  it("una pregunta marcada como escala que no tiene de 3 a 7 puntos sustantivos seguidos no se lista", () => {
    const numerada = Array.from({ length: 13 }, (_, i) => ({ codigo: String(i + 1), etiqueta: `Motivo ${i + 1}` }));
    const conNoSabe = [{ codigo: "1", etiqueta: "Sí" }, { codigo: "2", etiqueta: "No" }, { codigo: "3", etiqueta: "No sabe" }];
    const f: FuenteDelTablero = {
      ...fuente,
      variables: [
        variable({ variable: "R1", tipo: "escala", ordinal: true, lista: "motivos", opciones: numerada }),
        variable({ variable: "R2", tipo: "escala", ordinal: true, lista: "sino", opciones: conNoSabe }),
      ],
    };
    expect(escalasConExtremos(f, { escalas: { confirmadas: ["motivos", "sino"], descartadas: [] } })).toEqual([]);
  });

  it("las propuestas de escala salen de la detección, una por lista, con las preguntas que la comparten", () => {
    const f: FuenteDelTablero = {
      ...fuente,
      variables: [
        variable({ variable: "A7", lista: "acuerdo", escala_detectada: true, opciones: escala }),
        variable({ variable: "A8", lista: "acuerdo", escala_detectada: true, opciones: escala }),
        variable({ variable: "M4", lista: "empleo", escala_detectada: false, opciones: escala }),
      ],
    };
    expect(propuestasDeEscala(f)).toEqual(new Map([["acuerdo", ["A7", "A8"]]]));
  });

  it("las opciones ocultas son las suprimidas del total", () => {
    const r = { celdas: [{ codigo: "1", estado: "publicable", segmento_codigo: null }, { codigo: "98", estado: "suprimida", segmento_codigo: null }] } as unknown as Resultado;
    expect(opcionesOcultas(r)).toEqual(["98"]);
    expect(opcionesOcultas(null)).toEqual([]);
  });

  it("una pregunta con una sola categoría con casos no sirve de ejemplo", () => {
    const consentimiento = variable({ variable: "C0", etiqueta: "¿Acepta?", sirve_como_corte: true, categorias: [{ codigo: "1", etiqueta: "Sí", n: 1283, menos_del_minimo: false }] });
    const t = { rotulos: {}, cortes: tableroVacio().cortes };
    const e = ejemplosDelMinimo({ ...fuente, variables: [consentimiento] }, t, { suprimir: 5, insuficiente: 30 });
    expect(e.grande).toBeNull();
  });

  it("los ejemplos del mínimo salen de categorías reales de los filtros", () => {
    const t = { rotulos: {}, cortes: { variables: ["sexo"], cruzar_dos: false, formas: {} } };
    const e = ejemplosDelMinimo(fuente, t, { suprimir: 5, insuficiente: 30 });
    expect(e.chica).toEqual({ pregunta: "¿Cuál es su sexo?", categoria: "Otros", casos: null });
    expect(e.media).toEqual({ pregunta: "Nivel educativo", categoria: "Primaria o menos", casos: 22 });
    expect(e.grande).toEqual({ pregunta: "¿Cuál es su sexo?", categoria: "Hombre", casos: 640 });
  });

  it("con la regla de partida una categoría chica se puede elegir; en modo estricto, no", () => {
    const chica = { codigo: "3", etiqueta: "Otros", n: 2, menos_del_minimo: true };
    expect(categoriaElegible(chica, "aviso")).toBe(true);
    expect(categoriaElegible(chica, "estricta")).toBe(false);
    expect(categoriaElegible({ ...chica, menos_del_minimo: false }, "estricta")).toBe(true);
  });

  it("el aviso de categorías chicas dice la nota de base pequeña con el umbral de 30", () => {
    const minimo = { suprimir: 5, insuficiente: 30 };
    expect(avisoDeCategoriasChicas(2, "aviso", minimo)).toEqual({ titulo: "2 categorías con menos de 30 casos", detalle: "se muestran con la nota de base pequeña" });
    expect(avisoDeCategoriasChicas(1, "estricta", minimo)).toEqual({ titulo: "1 categoría con menos de 5 casos", detalle: "el lector no la puede elegir" });
  });

  it("Otros se propone para las opciones con menos de 30 casos, también sin n por celda", () => {
    const r = {
      base: 200,
      celdas: [
        { codigo: "1", estado: "publicable", valor: 0.8, n: null, segmento_codigo: null },
        { codigo: "2", estado: "publicable", valor: 0.12, n: null, segmento_codigo: null },
        { codigo: "3", estado: "publicable", valor: 0.08, n: 16, segmento_codigo: null },
        { codigo: "4", estado: "publicable", valor: 0, n: 0, segmento_codigo: null },
      ],
    } as unknown as Resultado;
    expect(opcionesConPocosCasos(r, "aviso", 30)).toEqual(["2", "3"]);
    // Una sola opción chica, o un grupo que dejaría menos de dos opciones fuera, no se propone.
    expect(opcionesConPocosCasos(r, "aviso", 20)).toEqual([]);
    expect(opcionesConPocosCasos({ ...r, celdas: r.celdas.slice(1) } as Resultado, "aviso", 30)).toEqual([]);
    const estricto = { base: 200, celdas: [{ codigo: "98", estado: "suprimida", valor: null, n: null, segmento_codigo: null }] } as unknown as Resultado;
    expect(opcionesConPocosCasos(estricto, "estricta", 30)).toEqual(["98"]);
    expect(opcionesConPocosCasos(null, "aviso", 30)).toEqual([]);
  });

  it("una opción no sustantiva nunca entra en la unión que se sugiere", () => {
    // "SIN INF" (99) tiene pocos casos, como dos puntos de la escala: la sugerencia une solo los puntos.
    const celda = (codigo: string, n: number) => ({ codigo, estado: "publicable", valor: n / 200, n, segmento_codigo: null });
    const r = { base: 200, celdas: [celda("1", 6), celda("2", 9), celda("3", 80), celda("4", 100), celda("99", 5)] } as unknown as Resultado;
    expect(opcionesConPocosCasos(r, "aviso", 30)).toEqual(["1", "2", "99"]);
    expect(opcionesConPocosCasos(r, "aviso", 30, new Set(["99"]))).toEqual(["1", "2"]);
    // Si sin ella queda una sola opción chica, no hay nada que unir.
    const una = { base: 200, celdas: [celda("1", 6), celda("3", 89), celda("4", 100), celda("99", 5)] } as unknown as Resultado;
    expect(opcionesConPocosCasos(una, "aviso", 30, new Set(["99"]))).toEqual([]);
    // En modo estricto, igual: de las ocultas, solo las sustantivas.
    const oculta = (codigo: string) => ({ codigo, estado: "suprimida", valor: null, n: null, segmento_codigo: null });
    const estricto = { base: 200, celdas: [oculta("1"), oculta("2"), oculta("99")] } as unknown as Resultado;
    expect(opcionesConPocosCasos(estricto, "estricta", 30, new Set(["99"]))).toEqual(["1", "2"]);
  });

  it("el ejemplo de base pequeña sale de una categoría real de un filtro", () => {
    const t = { rotulos: {}, cortes: { variables: ["edu"], cruzar_dos: false, formas: {} } };
    expect(ejemploDeBasePequena(fuente, t, 30)).toEqual({ pregunta: "Nivel educativo", categoria: "Primaria o menos", casos: 22 });
    expect(ejemploDeBasePequena(fuente, t, 2)).toBeNull();
  });
});

describe("listas de escala y categorías de base pequeña", () => {
  it("una lista propuesta se decide una vez para todas sus preguntas", () => {
    const conPropuesta: FuenteDelTablero = { ...fuente, variables: fuente.variables.map((v) => (v.lista === "acuerdo" ? { ...v, escala_detectada: true } : v)) };
    const sin = listasDeEscala(conPropuesta, { escalas: { confirmadas: [], descartadas: [] } });
    expect(sin.map((l) => [l.lista, l.preguntas.map((v) => v.variable), l.confirmada])).toEqual([["acuerdo", ["A7", "A8"], false]]);
    expect(sin[0].opciones[0]).toBe("Totalmente en desacuerdo");
    expect(listasDeEscala(conPropuesta, { escalas: { confirmadas: ["acuerdo"], descartadas: [] } })[0].confirmada).toBe(true);
  });

  it("una opción fuera de la escala no es su punto más alto: va aparte", () => {
    const conSinInf: FuenteDelTablero = {
      ...fuente,
      variables: fuente.variables.map((v) =>
        v.lista === "acuerdo"
          ? { ...v, escala_detectada: true, opciones: [...v.opciones.map((o) => ({ ...o, no_sustantiva: false })), { codigo: "99", etiqueta: "SIN INF", no_sustantiva: true }] }
          : v,
      ),
    };
    const [l] = listasDeEscala(conSinInf, { escalas: { confirmadas: [], descartadas: [] } });
    expect(l.opciones).not.toContain("SIN INF");
    expect(l.fuera).toEqual(["SIN INF"]);
  });

  it("las categorías de base pequeña son las que R marca, con los filtros de la barra primero", () => {
    const t = { ...tableroVacio(), rotulos: {} };
    const r = filtrosConBasePequena(fuente, { rotulos: {}, cortes: { ...t.cortes, variables: ["sexo"] } });
    expect(r.map((x) => [x.variable, x.enLaBarra, x.categorias.map((c) => [c.etiqueta, c.n])])).toEqual([["sexo", true, [["Otros", 2]]]]);
    // "Primaria o menos" tiene 22 casos pero R no la marca: no se recalcula aquí.
    expect(r.some((x) => x.variable === "edu")).toBe(false);
  });
});
