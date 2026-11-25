/**
 * Notas de los gráficos comparados, revisión metodológica del 2026-11-24:
 * - M3: una batería, un radar, una tabla o un mapa de calor de varias preguntas dice siempre qué respuesta compara
 *   (`Porcentaje de "Favorable".`), también cuando el bloque no la declara, y nombra la pregunta que no la trae;
 * - M13: si los grupos no suman el Total solo porque hay casos sin respuesta en la pregunta de comparar, lo dice;
 * - la sustitución del cruce dice de qué es el porcentaje, como el mapa de calor girado.
 */
import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../pruebaDeBloques";
import type { Aviso, Celda, ParteDeResultado, Resultado } from "../../modelo/tipos";
import { armarBateria } from "./bateria";
import { casosSinRespuestaDeComparar, notaDeSinRespuesta, type DatosComparados } from "./comparado";
import { textoDeLaSustitucion } from "./porPartes";

const celda = (c: Partial<Celda>): Celda => ({ codigo: null, etiqueta: "", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null, ...c });
const res = (r: Partial<Resultado>): Resultado => ({ medida: "frecuencia", variables: [], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 600, avisos: [], celdas: [], partes: [], grupos: [], total: null, codigos: [], ...r });

/** Una pregunta partida por Sexo, con su agrupación "Favorable" (o sin ella). */
const parte = (clave: string, conFavorable: boolean): ParteDeResultado => ({
  clave,
  resultado: res({
    medida: "cruce",
    variables: [clave],
    cruce: "SEXO",
    celdas: ["1", "2"].flatMap((s) => [
      celda({ codigo: "1", etiqueta: "De acuerdo", segmento_codigo: s, segmento_etiqueta: s === "1" ? "Hombre" : "Mujer", valor: 0.5, denominador: 300 }),
      celda({ codigo: "2", etiqueta: "En desacuerdo", segmento_codigo: s, segmento_etiqueta: s === "1" ? "Hombre" : "Mujer", valor: 0.5, denominador: 300 }),
    ]),
    grupos: conFavorable ? ["1", "2"].map((s) => celda({ codigo: "favorable", etiqueta: "Favorable", segmento_codigo: s, segmento_etiqueta: s === "1" ? "Hombre" : "Mujer", valor: 0.6, denominador: 300 })) : [],
  }),
});

describe("M3: qué se compara en una batería de varias preguntas", () => {
  const bateria = bloqueDePrueba("escala", { variables: ["P1", "P2"], cruce: "SEXO" }, { enunciados: { P1: "Confianza en la policía", P2: "Confianza en el municipio" } });
  const cruce = res({ medida: "cruce", partes: [parte("P1", true), parte("P2", true)] });

  it("sin opción declarada, dice la agrupación que tomó del motor", () => {
    const b = armarBateria(cruce, null, bateria, { insuficiente: 30 }, {});
    expect(b?.notas).toEqual(['Porcentaje de "Favorable".']);
  });

  it("con la opción declarada, también la dice", () => {
    const b = armarBateria(cruce, null, { ...bateria, aspecto: { ...bateria.aspecto, codigo: "1" } }, { insuficiente: 30 }, {});
    expect(b?.notas).toEqual(['Porcentaje de "De acuerdo".']);
  });

  it("si una pregunta no trae esa respuesta, la nombra", () => {
    const b = armarBateria(res({ medida: "cruce", partes: [parte("P1", true), parte("P2", false)] }), null, bateria, { insuficiente: 30 }, {});
    expect(b?.notas).toEqual(['Porcentaje de "Favorable".', 'Sin "Favorable" en Confianza en el municipio.']);
  });
});

const datos = (grupos: { base: number | null; baseHasta?: number | null }[], total: number | null, fuera = 0): Pick<DatosComparados, "grupos" | "total" | "fuera" | "escala"> => ({
  grupos: grupos.map((g, i) => ({ codigo: String(i), etiqueta: `G${i}`, chica: false, ...g })),
  total: total === null ? null : { rotulo: "Total del estudio", base: total },
  fuera,
});
const aviso = (a: Partial<Aviso>): Aviso => ({ codigo: "", mensaje: "", etiquetas: [], codigos: [], casos: null, ...a });

describe("M13: casos sin respuesta en la pregunta de comparar", () => {
  it("se deduce de las bases que el gráfico muestra: 1,283 en el Total y 640 y 641 en los grupos", () => {
    expect(casosSinRespuestaDeComparar(datos([{ base: 640 }, { base: 641 }], 1283), [])).toBe(2);
    expect(notaDeSinRespuesta(2, "Sexo")).toBe("2 casos no respondieron Sexo.");
    expect(notaDeSinRespuesta(1, "Sexo")).toBe("1 caso no respondió Sexo.");
  });

  it("con el aviso de dos bases, el número del aviso", () => {
    const dos = aviso({ codigo: "grupos_sobre_otra_base", base_total: 1283, base_grupos: 1071, sin_respuesta: 2 });
    expect(casosSinRespuestaDeComparar(datos([{ base: 538 }, { base: 533 }], 1283), [dos])).toBe(2);
    expect(casosSinRespuestaDeComparar(datos([{ base: 538 }, { base: 533 }], 1283), [{ ...dos, sin_respuesta: 0 }])).toBeNull();
  });

  it("no lo dice si los grupos suman el Total, si faltan grupos o bases, o si el motor avisa otra causa", () => {
    expect(casosSinRespuestaDeComparar(datos([{ base: 640 }, { base: 643 }], 1283), [])).toBeNull();
    expect(casosSinRespuestaDeComparar(datos([{ base: 640 }, { base: 600 }], 1283, 1), [])).toBeNull();
    expect(casosSinRespuestaDeComparar(datos([{ base: 640 }, { base: null }], 1283), [])).toBeNull();
    expect(casosSinRespuestaDeComparar(datos([{ base: 600, baseHasta: 640 }, { base: 600 }], 1283), [])).toBeNull();
    expect(casosSinRespuestaDeComparar(datos([{ base: 640 }, { base: 600 }], 1283), [aviso({ codigo: "segmento_sin_columna" })])).toBeNull();
    expect(casosSinRespuestaDeComparar({ ...datos([{ base: 640 }, { base: 600 }], 1283), escala: { tipo: "promedio", min: 1, max: 5 } }, [])).toBeNull();
  });
});

describe("la sustitución del cruce dice de qué es el porcentaje", () => {
  const rotulo = (v: string) => ({ ZONA: "Zona", EDU: "Nivel educativo" })[v] ?? v;
  it("con porcentajes", () => {
    expect(textoDeLaSustitucion({ antes: "EDU", ahora: "ZONA" }, rotulo)).toBe("Partido por Zona en lugar de Nivel educativo. Porcentaje de cada grupo.");
  });
  it("con un promedio, solo la sustitución", () => {
    expect(textoDeLaSustitucion({ antes: "EDU", ahora: "ZONA" }, rotulo, false)).toBe("Partido por Zona en lugar de Nivel educativo.");
  });
});
