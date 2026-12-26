/**
 * Una batería comparada (`bateria.ts`) y la geometría de las donas por grupo (`donas.ts`): una fila por pregunta con la
 * cifra de lo que se compara de cada grupo y la del Total, elegida y nunca calculada; el indicador sale del bloque o
 * del primer extremo del motor, y sin ninguno no se adivina. Las donas: un arco por respuesta con su porcentaje.
 */
import { describe, expect, it } from "vitest";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Celda, Resultado } from "../../modelo/tipos";
import { bloqueDePrueba } from "../pruebaDeBloques";
import { armarBateria, indicadorDeBateria, opcionesDeLaBateria } from "./bateria";
import { arcosDelAnillo, disposicionDeDonas } from "./donas";

type Grupo = [codigo: string, etiqueta: string, base: number];
const SEXO: Grupo[] = [["1", "Mujer", 655], ["2", "Hombre", 628]];
const OPS: [string, string][] = [["1", "Nada"], ["2", "Poco"], ["3", "Bastante"]];

function cruce(clave: string, grupos: Grupo[], extremo = true): Resultado {
  const r = normalizarResultado({
    medida: "cruce", variables: [clave], cruce: "g", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 1283, avisos: [],
    celdas: grupos.flatMap(([sc, se, base], j) => OPS.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: 0.2 + i / 10 + j / 100, n: null, denominador: base, estado: "publicable" }))),
    grupos: extremo ? grupos.map(([sc, se, base], j) => ({ codigo: "alto", etiqueta: "Bastante", segmento_codigo: sc, segmento_etiqueta: se, valor: 0.4 + j / 100, n: null, denominador: base, estado: "publicable" })) : [],
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}
function total(clave: string, extremo = true): Resultado {
  const r = normalizarResultado({
    medida: "frecuencia", variables: [clave], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [],
    celdas: OPS.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: null, segmento_etiqueta: null, valor: 0.25 + i / 10, n: null, denominador: 1283, estado: "publicable" })),
    grupos: extremo ? [{ codigo: "alto", etiqueta: "Bastante", segmento_codigo: null, segmento_etiqueta: null, valor: 0.45, n: null, denominador: 1283, estado: "publicable" }] : [],
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}
const conPartes = (r: Resultado, claves: string[], de: (k: string) => Resultado): Resultado => ({ ...r, partes: claves.map((k) => ({ clave: k, resultado: de(k) })) });

const CLAVES = ["S1", "S2"];
const original = bloqueDePrueba("escala", { variables: CLAVES });

describe("batería comparada", () => {
  it("una fila por pregunta, con la cifra del extremo de cada grupo y la del Total", () => {
    const c = conPartes(cruce("S1", SEXO), CLAVES, (k) => cruce(k, SEXO));
    const t = conPartes(total("S1"), CLAVES, (k) => total(k));
    const b = armarBateria(c, t, original, { insuficiente: 30 }, { S1: "Limpieza", S2: "Alumbrado" });
    expect(b).not.toBeNull();
    if (!b) return;
    expect(b.que).toEqual({ tipo: "codigo", codigo: "alto" });
    expect(b.datos.filas.map((f) => f.etiqueta)).toEqual(["Limpieza", "Alumbrado"]);
    expect(b.datos.filas[0].total?.valor).toBe(0.45);
    expect(b.datos.grupos.map((g) => g.etiqueta)).toEqual(["Mujer", "Hombre"]);
    // La celda de cada grupo es la que publicó el motor para su pregunta, con la pregunta por código.
    const celda = (k: string, g: string): Celda | undefined => b.r.celdas.find((x) => x.codigo === k && x.segmento_codigo === g);
    expect(celda("S2", "2")?.valor).toBeCloseTo(0.41);
    expect(b.datos.total?.rotulo).toBe("Total del estudio");
    expect(opcionesDeLaBateria(b.partes).map((o) => o.etiqueta)).toEqual(["Nada", "Poco", "Bastante"]);
  });

  it("la respuesta del bloque manda sobre el extremo; sin ninguna, no se adivina", () => {
    const partes = [{ clave: "S1", resultado: cruce("S1", SEXO, false) }];
    expect(indicadorDeBateria(bloqueDePrueba("escala", { variables: CLAVES }, { codigo: "2" }), partes)).toEqual({ tipo: "codigo", codigo: "2" });
    expect(indicadorDeBateria(original, partes)).toBeNull();
    expect(indicadorDeBateria(bloqueDePrueba("radar", { medida: "promedio", variables: CLAVES }), partes)).toEqual({ tipo: "promedio" });
    const c = conPartes(cruce("S1", SEXO, false), CLAVES, (k) => cruce(k, SEXO, false));
    const b = armarBateria(c, null, original, { insuficiente: 30 }, {});
    expect(b?.que).toBeNull();
    expect(b?.r.celdas).toHaveLength(0);
  });

  it("sin respuesta elegida, una escala se compara por su Top Two Box, el mismo que muestra sin comparar", () => {
    const lista = { lista: "acuerdo", escala: true, opciones: ["1", "2", "3", "4"], noSustantivas: ["99"] };
    const cuatro = (seg: [string, string] | null): Resultado["celdas"] =>
      (["1", "2", "3", "4", "99"] as const).map((codigo, i) => ({ ...total("S1").celdas[0], codigo, etiqueta: `Opción ${codigo}`, segmento_codigo: seg?.[0] ?? null, segmento_etiqueta: seg?.[1] ?? null, valor: [0.1, 0.2, 0.3, 0.35, 0.05][i], estado: "publicable" }));
    const c = conPartes(cruce("S1", SEXO, false), CLAVES, (k) => ({ ...cruce(k, SEXO, false), celdas: [...cuatro(["1", "Mujer"]), ...cuatro(["2", "Hombre"])] }));
    const t = conPartes(total("S1", false), CLAVES, (k) => ({ ...total(k, false), celdas: cuatro(null) }));
    for (const tipo of ["radar", "escala"] as const) {
      const b = armarBateria(c, t, bloqueDePrueba(tipo, { variables: CLAVES }), { insuficiente: 30 }, {}, null, { S1: lista, S2: lista });
      expect(b?.que, tipo).toEqual({ tipo: "codigo", codigo: "favorable" });
      expect(b?.r.celdas.map((x) => [x.codigo, x.segmento_codigo, Number(x.valor?.toFixed(2))])).toEqual([["S1", "1", 0.65], ["S1", "2", 0.65], ["S2", "1", 0.65], ["S2", "2", 0.65]]);
      expect(b?.datos.filas[0].total?.valor).toBeCloseTo(0.65);
      // La suma de partida no se cuela como extremo del motor: la batería apilada conserva su columna.
      expect(b?.partesTotal.every((p) => p.resultado.grupos.length === 0)).toBe(true);
    }
  });

  it("las filas se nombran por lo que las distingue, sin el comienzo que comparten", () => {
    const c = conPartes(cruce("S1", SEXO), CLAVES, (k) => cruce(k, SEXO));
    const b = armarBateria(c, null, original, { insuficiente: 30 }, { S1: "La formación desarrolla la competencia: Finanzas.", S2: "La formación desarrolla la competencia: Auditoría." });
    expect(b?.datos.filas.map((f) => f.rotulo)).toEqual(["Finanzas", "Auditoría"]);
    expect(b?.datos.filas[0].etiqueta).toContain("La formación desarrolla la competencia: Finanzas");
  });

  it("un grupo con base pequeña lleva trama; uno sin casos se nombra aparte", () => {
    const grupos: Grupo[] = [["1", "Sí", 24], ["2", "No", 1259], ["3", "No sabe", 0]];
    const c = conPartes(cruce("S1", grupos), CLAVES, (k) => cruce(k, grupos));
    const b = armarBateria(c, null, original, { insuficiente: 30 }, {});
    expect(b?.datos.grupos.map((g) => [g.etiqueta, g.chica])).toEqual([["Sí", true], ["No", false]]);
    expect(b?.datos.sinCasos.map((g) => g.etiqueta)).toEqual(["No sabe"]);
  });

  it("sin partes en el cruce, no hay batería que dibujar", () => {
    expect(armarBateria(cruce("S1", SEXO), null, original, { insuficiente: 30 }, {})).toBeNull();
  });
});

describe("donas por grupo", () => {
  const celda = (valor: number | null, estado = "publicable"): Celda => ({ codigo: "x", etiqueta: "", segmento_codigo: null, segmento_etiqueta: null, valor, n: null, denominador: 100, estado: estado as Celda["estado"], estado_crudo: null, valor_total: null, diferencia: null });
  it("cada arco mide el porcentaje publicado y empieza donde termina el anterior; sin cifra o en cero, no hay arco", () => {
    const arcos = arcosDelAnillo([celda(0.548), celda(0), celda(0.318), celda(null, "suprimida"), celda(0.134)], ["1", "2", "3", "4", "5"]);
    expect(arcos.map((a) => [a.codigo, Number(a.desde.toFixed(1)), Number(a.largo.toFixed(1))])).toEqual([
      ["1", 0, 54.8],
      ["3", 54.8, 31.8],
      ["5", 86.6, 13.4],
    ]);
  });
  it("dos grupos en un lugar ancho, al centro; tres, en fila con el Total a la izquierda; en un lugar angosto, sin él", () => {
    expect(disposicionDeDonas(2, 1136)).toBe("centro");
    expect(disposicionDeDonas(3, 1136)).toBe("fila");
    expect(disposicionDeDonas(2, 548)).toBe("angosta");
  });
});
