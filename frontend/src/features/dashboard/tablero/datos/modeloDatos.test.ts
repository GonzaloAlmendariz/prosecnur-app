import { describe, expect, it } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { FuenteDelTablero, Resultado, VariableDeFuente } from "../modelo/tipos";
import { ejemplosDelMinimo, escalasConExtremos, filtrosCandidatos, opcionesOcultas, preguntasPorSeccion } from "./modeloDatos";

const escala = [1, 2, 3, 4, 5].map((n) => ({ codigo: String(n), etiqueta: ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"][n - 1] }));

const variable = (v: Partial<VariableDeFuente> & { variable: string }): VariableDeFuente => ({
  etiqueta: v.variable, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null,
  seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1, ...v,
});

const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], casos: { cuentan: 1283, con_peso: 1283 }, ponderado: false, avisos: [],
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
    expect(grupos.map((g) => [g.seccion, g.preguntas.length])).toEqual([["Datos Generales", 2], ["Actitudes", 2], ["Sin sección", 1]]);
    expect(preguntasPorSeccion(fuente, { rotulos: {} }, "actitudes")[0].preguntas.map((v) => v.variable)).toEqual(["A7", "A8"]);
  });

  it("solo las que R acepta pueden ser filtro", () => {
    expect(filtrosCandidatos(fuente).map((v) => v.variable)).toEqual(["sexo", "edu"]);
  });

  it("los extremos solo se ofrecen en escalas declaradas, una vez por lista", () => {
    const e = escalasConExtremos(fuente);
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
    expect(escalasConExtremos(f)).toEqual([]);
  });

  it("las opciones ocultas son las suprimidas del total", () => {
    const r = { celdas: [{ codigo: "1", estado: "publicable", segmento_codigo: null }, { codigo: "98", estado: "suprimida", segmento_codigo: null }] } as unknown as Resultado;
    expect(opcionesOcultas(r)).toEqual(["98"]);
    expect(opcionesOcultas(null)).toEqual([]);
  });

  it("una pregunta con una sola categoría con casos no sirve de ejemplo", () => {
    const consentimiento = variable({ variable: "C0", etiqueta: "¿Acepta?", sirve_como_corte: true, categorias: [{ codigo: "1", etiqueta: "Sí", n: 1283, menos_del_minimo: false }] });
    const t = { ...tableroVacio() };
    const e = ejemplosDelMinimo({ ...fuente, variables: [consentimiento] }, t, { suprimir: 5, insuficiente: 30 });
    expect(e.grande).toBeNull();
  });

  it("los ejemplos del mínimo salen de categorías reales de los filtros", () => {
    const t = { ...tableroVacio(), cortes: { variables: ["sexo"], cruzar_dos: false, formas: {} } };
    const e = ejemplosDelMinimo(fuente, t, { suprimir: 5, insuficiente: 30 });
    expect(e.chica).toEqual({ pregunta: "¿Cuál es su sexo?", categoria: "Otros", casos: null });
    expect(e.media).toEqual({ pregunta: "Nivel educativo", categoria: "Primaria o menos", casos: 22 });
    expect(e.grande).toEqual({ pregunta: "¿Cuál es su sexo?", categoria: "Hombre", casos: 640 });
  });
});
