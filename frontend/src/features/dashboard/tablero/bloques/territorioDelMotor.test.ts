/**
 * Lo que el motor entrega desde la enmienda P20 (`dashboard_tablero_geo_areas.R`): áreas que reúnen varias opciones,
 * su orden, el umbral de la base pequeña y las cuentas del territorio. Y los rótulos contra contornos reales.
 */
import { describe, expect, it } from "vitest";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { normalizarResultado } from "../modelo/normalizar";
import type { TerritorioDelResultado } from "../modelo/tipos";
import { ordenDeLaLista } from "./mapaClases";
import {
  areaTieneCodigo,
  cajaDentroDeForma,
  cajaPisaForma,
  codigosDelArea,
  cuentasDelTerritorio,
  puestoDelArea,
  puntoEnAnillos,
  textoDelArea,
  ubicarRotulos,
  type AnclaDeRotulo,
} from "./territorio";

const MINIMO = { suprimir: 5, insuficiente: 30 };

/** El resultado de un mapa tal como lo escribe R, con la forma del ejemplo del motor. */
function crudo(conClavesNuevas: boolean) {
  const area = (codigo: string, etiqueta: string, ubigeo: string, valor: number, base: number, orden: number, opciones?: [string, string][]) => ({
    codigo,
    etiqueta,
    ubigeo,
    valor,
    n: null,
    base,
    estado: "publicable",
    base_pequena: base < 215,
    centro: [-76.9, -12.0],
    ...(conClavesNuevas ? { orden, opciones: (opciones ?? [[codigo, etiqueta]]).map(([c, e]) => ({ codigo: c, etiqueta: e })) } : {}),
  });
  return {
    medida: "cruce",
    variables: ["P1"],
    cruce: "DIST",
    corte: [],
    ponderado: false,
    escala: "proporcion",
    orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null,
    base: 1283,
    avisos: [],
    celdas: [],
    territorio: {
      variable: "DIST",
      nivel: "distrito",
      cifra: { tipo: "codigo", codigo: "1" },
      areas: [
        area("chorrillos", "Chorrillos y Ate (Vitarte)", "150103", 0.1854, 426, 1, [["chorrillos", "Chorrillos"], ["ate", "Ate (Vitarte)"]]),
        area("sjm", "San Juan de Miraflores", "150133", 0.1371, 224, 2),
        area("olivos", "Los Olivos", "150117", 0.3126, 204, 3),
        area("sjl", "San Juan de Lurigancho", "150132", 0.2412, 207, 4),
      ],
      sin_area: [{ codigo: "smp", etiqueta: "San Martín de Porres", ubigeo: null, motivo: "sin_ubigeo" }],
      ...(conClavesNuevas
        ? {
            umbral: 215,
            cuentas: { opciones: 6, opciones_en_mapa: 5, opciones_fuera: 1, areas_territorio: 4, areas_dibujadas: 4, areas_con_casos: 4, areas_con_cifra: 4, areas_base_pequena: 2 },
          }
        : {}),
    },
  };
}

function territorio(conClavesNuevas: boolean): TerritorioDelResultado {
  const t = normalizarResultado(crudo(conClavesNuevas))?.territorio;
  if (!t) throw new Error("sin territorio");
  return t;
}

describe("claves nuevas del territorio", () => {
  it("se leen: opciones, orden, umbral y cuentas", () => {
    const t = territorio(true);
    expect(t.umbral).toBe(215);
    expect(t.cuentas?.areas_dibujadas).toBe(4);
    expect(t.cuentas?.opciones_fuera).toBe(1);
    expect(t.areas[0].opciones).toEqual([
      { codigo: "chorrillos", etiqueta: "Chorrillos" },
      { codigo: "ate", etiqueta: "Ate (Vitarte)" },
    ]);
    expect(t.areas.map((a) => a.orden)).toEqual([1, 2, 3, 4]);
  });

  it("un resultado anterior, sin esas claves, se sigue leyendo y se cuenta con lo que llega", () => {
    const t = territorio(false);
    expect(t.umbral).toBeUndefined();
    expect(t.cuentas).toBeUndefined();
    expect(t.areas[0].opciones).toBeUndefined();
    expect(cuentasDelTerritorio(t)).toMatchObject({ areas_dibujadas: 4, opciones_fuera: 1, areas_base_pequena: 2 });
    expect(codigosDelArea(t.areas[0])).toEqual(["chorrillos"]);
  });

  it("el orden y el puesto son los del motor, aunque la cifra diga otro", () => {
    const t = territorio(true);
    // Los Olivos tiene la cifra más alta, pero su base es pequeña: el motor la pone después.
    expect(ordenDeLaLista(t.areas, "cifra", t, 30).map((a) => a.codigo)).toEqual(["chorrillos", "sjm", "olivos", "sjl"]);
    expect(t.areas.map((a, i) => puestoDelArea(a, i + 10))).toEqual([1, 2, 3, 4]);
    expect(puestoDelArea({ ...t.areas[0], orden: undefined }, 6)).toBe(7);
  });

  it("un área que reúne dos opciones se marca y se resalta por cualquiera de ellas", () => {
    const [juntas, sola] = territorio(true).areas;
    expect(codigosDelArea(juntas)).toEqual(["chorrillos", "ate"]);
    expect(areaTieneCodigo(juntas, "ate")).toBe(true);
    expect(areaTieneCodigo(sola, "ate")).toBe(false);
    expect(areaTieneCodigo(juntas, null)).toBe(false);
  });

  it("un cero de casos o de la cobertura se dice Sin casos", () => {
    const t = territorio(true);
    const cobertura: TerritorioDelResultado = { ...t, cifra: { tipo: "cobertura" } };
    const cero = { ...t.areas[1], valor: 0, n: 0 };
    expect(textoDelArea(cero, "cifra", cobertura, MINIMO)).toBe("Sin casos");
    expect(textoDelArea(cero, "casos", cobertura, MINIMO)).toBe("Sin casos");
    // En un resultado, un 0 % es una cifra: se escribe.
    expect(textoDelArea(cero, "cifra", t, MINIMO)).toBe(`0.0${E}%`);
  });
});

describe("rótulos contra contornos reales", () => {
  // Una costa angosta y una sierra en forma de C que la abraza: la caja de la sierra cubre todo lo que hay a la derecha
  // de la costa, pero su contorno deja libre el hueco de la C.
  const costa = [[100, 20, 160, 20, 160, 300, 100, 300]];
  const sierra = [[160, 100, 400, 100, 400, 320, 160, 320, 160, 290, 370, 290, 370, 130, 160, 130]];
  const formas = new Map([
    ["costa", costa],
    ["sierra", sierra],
  ]);

  it("punto en el contorno y caja que lo pisa o queda dentro", () => {
    expect(puntoEnAnillos(130, 200, costa)).toBe(true);
    expect(puntoEnAnillos(300, 250, costa)).toBe(false);
    expect(cajaPisaForma({ x0: 150, y0: 150, x1: 170, y1: 170 }, costa)).toBe(true);
    expect(cajaPisaForma({ x0: 200, y0: 200, x1: 260, y1: 260 }, sierra)).toBe(false);
    expect(cajaDentroDeForma({ x0: 110, y0: 150, x1: 150, y1: 170 }, costa)).toBe(true);
    expect(cajaDentroDeForma({ x0: 110, y0: 150, x1: 170, y1: 170 }, costa)).toBe(false);
  });

  it("con las cajas no se rotula; con los contornos, el rótulo va al hueco de la C sin pisar la otra área", () => {
    const anclas: AnclaDeRotulo[] = [
      { clave: "costa", numero: 1, centro: { x: 130, y: 160 }, caja: { x0: 100, y0: 20, x1: 160, y1: 300 }, nombre: "Lima Metropolitana", texto: "62.0 %" },
      { clave: "sierra", numero: 2, centro: { x: 385, y: 210 }, caja: { x0: 160, y0: 100, x1: 400, y1: 320 }, nombre: "Junín", texto: "4.0 %" },
    ];
    // Sin contornos, el rótulo de la costa no tiene lugar: a la derecha pisa la caja de la sierra y a los otros lados
    // sale del lienzo de 420 por 320.
    expect(ubicarRotulos(anclas, 420, 420, 320).get("costa")?.numero).toBe(1);
    const costaUbicada = ubicarRotulos(anclas, 420, 420, 320, [], false, formas).get("costa");
    if (!costaUbicada) throw new Error("sin ubicar");
    expect(costaUbicada.numero).toBeNull();
    expect(puntoEnAnillos(costaUbicada.x, costaUbicada.y, sierra)).toBe(false);
    expect(puntoEnAnillos(costaUbicada.x, costaUbicada.y, costa)).toBe(false);
  });
});
