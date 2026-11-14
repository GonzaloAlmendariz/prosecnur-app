import { describe, expect, test } from "vitest";
import type { Grupo, RespuestaUnica } from "../../../api/codificacion";
import { avanceDeRangos, coberturaDeRangos, gruposParaGuardar, leerNumero, migrarRegla, moverRango, siguienteCodigoDeRango, valoresDeLaRegla } from "./rangosNumericos";

const valor = (n: string, frecuencia: number): RespuestaUnica => ({ texto_normalizado: n, texto: n, variantes: 1, frecuencia, uuids: [] });
const EDADES = [valor("18", 2), valor("25", 3), valor("40", 1), valor("70", 4), valor("NS", 1)];
const rango = (id: string, regla: Grupo["regla"]): Grupo => ({ id, codigo: id, etiqueta: "", respuestas: [], regla, origen: "nuevo" });

describe("rangos de una pregunta numérica", () => {
  test("un rango incompleto no cubre nada y un texto no numérico no cae en ninguno", () => {
    expect(valoresDeLaRegla({ tipo: "between", min: 18, max: null }, EDADES).size).toBe(0);
    expect([...valoresDeLaRegla({ tipo: "gte", value: 0 }, EDADES)]).toEqual(["18", "25", "40", "70"]);
  });

  test("la cobertura cuenta valores y casos, y los valores en dos rangos", () => {
    const grupos = [rango("1", { tipo: "lte", value: 30 }), rango("2", { tipo: "between", min: 25, max: 50 })];
    const c = coberturaDeRangos(grupos, EDADES);
    expect(c).toMatchObject({ valores: 5, casos: 11, valoresCubiertos: 3, casosCubiertos: 6, enVarios: 1 });
    expect(c.sinRango.map((r) => r.texto)).toEqual(["70", "NS"]);
  });

  test("el avance usa la definición de la sección: casos y valores con código", () => {
    expect(avanceDeRangos([rango("1", { tipo: "gte", value: 40 })], EDADES)).toEqual({ casosConCodigo: 5, casos: 11, textosConCodigo: 2, textos: 5 });
  });

  test("al guardar cada rango lleva los valores que cubre", () => {
    expect(gruposParaGuardar([rango("1", { tipo: "lte", value: 25 })], EDADES)[0].respuestas).toEqual(["18", "25"]);
  });

  test("los grupos viejos pasan a las formas de hoy", () => {
    const viejo = { id: "", codigo: "3", etiqueta: "", respuestas: [], regla: { tipo: "range", min: 10, max: null } } as unknown as Grupo;
    expect(migrarRegla(viejo, 2)).toMatchObject({ id: "legacy_2_3", regla: { tipo: "gte", value: 10 } });
  });

  test("mover, numerar y leer", () => {
    const grupos = [rango("1", undefined), rango("7", undefined)];
    expect(moverRango(grupos, "7", "arriba").map((g) => g.id)).toEqual(["7", "1"]);
    expect(moverRango(grupos, "1", "arriba").map((g) => g.id)).toEqual(["1", "7"]);
    expect(siguienteCodigoDeRango(grupos)).toBe("8");
    expect(leerNumero(" ")).toBeNull();
    expect(leerNumero("0")).toBe(0);
    expect(leerNumero("12.5")).toBe(12.5);
  });
});
