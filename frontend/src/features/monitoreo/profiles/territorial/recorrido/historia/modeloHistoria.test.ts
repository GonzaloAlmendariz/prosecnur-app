import { describe, expect, it } from "vitest";
import type { CasoDeUmpConGps } from "../../../../../../api/monitoreoCasosUmp";
import type { HistoriaDeUmp } from "../../avance/historiaUmpModel";
import type { VariableDeCuota } from "../../avance/faltanteModel";
import { cuotaReconstruida } from "../reproduccion/cuotaReconstruida";
import { indiceDe } from "../reproduccion/useReproduccion";
import { gruposDeEdad } from "../modeloRecorrido";
import { construirHistoriaDelRecorrido, perfilDelCaso } from "./modeloHistoria";

function caso(id: string, orden: number, extra: Partial<CasoDeUmpConGps> = {}): CasoDeUmpConGps {
  return {
    id, orden, fechaIso: "2026-06-14", hora: "10:00", hora24: "10:00", momento: "", duracionSegundos: 900, lat: -12, lon: -77,
    gpsEstado: "", distanciaM: 10, idManzana: "m1", manzana: "0018", tipoManzana: "titular", aplicador: "P571, Ana", codigoPulso: "P571",
    sexo: "Mujer", edad: 40, consentimiento: true, motivos: [], anulado: false, estado: "cuenta",
    distanciaPropiaM: 20, manzanaCercanaId: "m1", distanciaCercanaM: 20, ...extra,
  };
}

const formulario = (id: string) => ({ id, dia: "2026-06-14", aplicador: "P571, Ana", idManzana: "m1", resultado: "cuenta" as const, contaba: true });

const HISTORIA: HistoriaDeUmp = {
  ump: "67",
  meta: 2,
  dias: [],
  capitulos: [{ numero: 1, tipo: "jornada", dia: "2026-06-14", fecha: "14/06", texto: "", formularios: ["a", "b", "c"].map(formulario), cuentan: 3 }],
  cuadra: false,
  cuentanHoy: 2,
};
const CASOS = new Map(["a", "b", "c"].map((id, i) => [id, caso(id, i + 1, { hora24: `1${i}:00` })]));
const CEDIDA = [{ dia: "2026-07-04", cantidad: 1, texto: "Una subsanación lleva 1 caso (mujer de 45 a 59 años) de esta UMP a la UMP 68." }];

describe("Historia de la UMP del recorrido", () => {
  it("las subsanaciones cedidas restan y la frase dice la cuenta completa", () => {
    const modelo = construirHistoriaDelRecorrido({ historia: HISTORIA, cedidas: CEDIDA, casos: CASOS, llegados: null, momento: "" });
    expect(modelo.casillas.map((casilla) => casilla.numero)).toEqual([1, 2, 3]);
    expect(modelo.subsanaciones.map((item) => item.delta)).toEqual([-1]);
    expect(modelo.neto).toBe(2);
    expect(modelo.cuadra).toBe(true);
    expect(modelo.frase).toBe("2 cuentan: 3 formularios que cuentan, menos 1 cedido por subsanación. La meta de 2 está cumplida.");
    expect(modelo.capitulos.map((capitulo) => [capitulo.tipo, capitulo.acumulado])).toEqual([["jornada", 3], ["cedida", 2]]);
  });

  it("en la reproducción sólo hay casillas de lo llegado y la subsanación todavía no", () => {
    const modelo = construirHistoriaDelRecorrido({ historia: HISTORIA, cedidas: CEDIDA, casos: CASOS, llegados: new Set(["a"]), momento: "14/06, 10:00" });
    expect(modelo.casillas.map((casilla) => casilla.id)).toEqual(["a"]);
    expect(modelo.subsanaciones).toEqual([]);
    expect(modelo.frase).toBe("Al 14/06, 10:00: 1 cuenta de 2.");
    expect(modelo.capitulos[0]).toMatchObject({ visto: true, actual: 1 });
    expect(modelo.capitulos[1]).toMatchObject({ visto: false });
  });

  it("la casilla no une sexo y edad con una coma: cada uno en su renglón y, juntos, en una frase", () => {
    const modelo = construirHistoriaDelRecorrido({ historia: HISTORIA, cedidas: [], casos: CASOS, llegados: null, momento: "" });
    expect(modelo.casillas[0]).toMatchObject({ sexo: "Mujer", edad: "40 años", perfil: "mujer de 40 años" });
    expect(JSON.stringify(modelo.casillas)).not.toContain("Mujer, 40");
    expect(perfilDelCaso("Hombre", 54)).toEqual({ sexo: "Hombre", edad: "54 años", perfil: "hombre de 54 años" });
    expect(perfilDelCaso("", 1)).toEqual({ sexo: "", edad: "1 año", perfil: "1 año, sexo sin dato" });
    expect(perfilDelCaso("Mujer", null)).toEqual({ sexo: "Mujer", edad: "", perfil: "mujer" });
  });

  it("lo que falta se dice con la meta", () => {
    const modelo = construirHistoriaDelRecorrido({ historia: { ...HISTORIA, meta: 8, cuentanHoy: 3 }, cedidas: [], casos: CASOS, llegados: null, momento: "" });
    expect(modelo.frase).toBe("3 cuentan: 3 formularios que cuentan. Faltan 5 para la meta de 8.");
  });
});

describe("cuota reconstruida en la reproducción", () => {
  const variables: VariableDeCuota[] = [
    { nombre: "Sexo", logrado: 5, meta: 4, falta: 0, celdas: [{ clave: "Hombre", rotulo: "Hombre", logrado: 2, meta: 2, delta: 0, falta: 0 }, { clave: "Mujer", rotulo: "Mujer", logrado: 3, meta: 2, delta: 0, falta: 0 }] },
    { nombre: "Edad", logrado: 5, meta: 4, falta: 0, celdas: [{ clave: "18-29", rotulo: "18-29", logrado: 1, meta: 2, delta: 0, falta: 1 }, { clave: "30-44", rotulo: "30-44", logrado: 4, meta: 2, delta: 0, falta: 0 }] },
  ];
  const grupos = gruposDeEdad(variables[1].celdas);

  it("cuenta sólo los llegados que cuentan y son de la manzana en uso", () => {
    const llegados = [
      caso("a", 1, { sexo: "Mujer", edad: 40 }),
      caso("b", 2, { sexo: "Hombre", edad: 20 }),
      caso("c", 3, { sexo: "Hombre", edad: 25, estado: "no_cuenta" }),
      caso("d", 4, { sexo: "Mujer", edad: 33, tipoManzana: "reemplazo" }),
    ];
    const [sexo, edad] = cuotaReconstruida(variables, llegados, grupos, false);
    expect(sexo.celdas.map((celda) => [celda.rotulo, celda.logrado, celda.falta])).toEqual([["Hombre", 1, 1], ["Mujer", 1, 1]]);
    expect(edad.celdas.map((celda) => [celda.rotulo, celda.logrado])).toEqual([["18-29", 1], ["30-44", 1]]);
    expect(sexo.logrado).toBe(2);
    expect(sexo.meta).toBe(4);
  });

  it("al empezar la reproducción no hay nada llegado", () => {
    expect(cuotaReconstruida(variables, [], grupos, false).every((variable) => variable.logrado === 0)).toBe(true);
  });
});

describe("paso de la reproducción", () => {
  it("t avanza de a un formulario y t = 1 es el corte entero", () => {
    expect(indiceDe(0, 11)).toBe(0);
    expect(indiceDe(3 / 11, 11)).toBe(3);
    expect(indiceDe(1, 11)).toBe(11);
  });
});
