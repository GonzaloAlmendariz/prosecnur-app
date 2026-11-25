// @vitest-environment happy-dom
/**
 * El pie del mapa explica su base con los casos que publica el motor (`territorio.cuentas`, 2026-11-25): cuántos están
 * en el mapa y por qué quedan fuera los demás. Antes escribía "Suman" con la base de la pregunta. Sin calcular nada.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { contextoDelArnes, piezaDelArnes } from "../arnes/datosDelArnes";
import type { CuentasDelTerritorio } from "../modelo/tipos";
import { notasDeCasosDelMapa, quedanFueraDelMapa, sumanEnElMapa } from "./casosDelMapa";
import { componenteDe } from "./registro";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => {
  document.body.innerHTML = "";
});

const BASE: CuentasDelTerritorio = { opciones: 6, opciones_en_mapa: 6, opciones_fuera: 0, areas_territorio: 6, areas_dibujadas: 6, areas_con_casos: 6, areas_con_cifra: 6, areas_base_pequena: 0 };
const motivos = (a: number | null, b: number | null = 0, c: number | null = 0, estados: ("publicable" | "suprimida")[] = ["publicable", "publicable", "publicable"]): CuentasDelTerritorio["casos_fuera_por_motivo"] => [
  { motivo: "sin_respuesta", casos: a, estado: estados[0] },
  { motivo: "sin_ubigeo", casos: b, estado: estados[1] },
  { motivo: "sin_poligono", casos: c, estado: estados[2] },
];
/** El ejemplo real del motor (`acnur_acg`). */
const REAL: CuentasDelTerritorio = { ...BASE, casos_total: 1283, casos_en_mapa: 1262, casos_fuera: 21, casos_fuera_por_motivo: motivos(21) };

describe("las frases", () => {
  it("escribe los casos del mapa sobre los de su base y la causa de los que quedan fuera, con su número", () => {
    expect(notasDeCasosDelMapa(REAL, "distrito", true)).toEqual(["Suman 1,262 de 1,283 casos", "Quedan fuera del mapa 21, sin respuesta en la pregunta de distrito"]);
  });
  it("un mapa de resultado no dice cuántos suman: dice los que quedan fuera y sobre qué base", () => {
    expect(notasDeCasosDelMapa(REAL, "departamento", false)).toEqual(["Quedan fuera del mapa 21 de 1,283 casos, sin respuesta en la pregunta de departamento"]);
  });
  it("si todos están en el mapa no hay nada fuera que decir", () => {
    expect(notasDeCasosDelMapa({ ...BASE, casos_total: 400, casos_en_mapa: 400, casos_fuera: 0, casos_fuera_por_motivo: motivos(0) }, "distrito", true)).toEqual(["Suman 400 casos"]);
  });
  it("cada causa lleva su frase, y con varias el total es el que publica el motor", () => {
    const c = { ...BASE, casos_total: 500, casos_en_mapa: 460, casos_fuera: 40, casos_fuera_por_motivo: motivos(21, 15, 4) };
    expect(quedanFueraDelMapa(c, "distrito", false)).toBe("Quedan fuera del mapa 40: 21 sin respuesta en la pregunta de distrito, 15 en una opción sin área en el mapa y 4 en un área sin contorno");
    expect(quedanFueraDelMapa({ ...c, casos_fuera_por_motivo: motivos(0, 15, 0) }, "distrito", false)).toBe("Quedan fuera del mapa 15, en una opción sin área en el mapa");
    expect(quedanFueraDelMapa({ ...c, casos_fuera_por_motivo: motivos(0, 0, 4) }, "distrito", false)).toBe("Quedan fuera del mapa 4, en un área sin contorno");
  });
  it("sin el número de los casos del mapa no escribe \"Suman N de M\"", () => {
    const c = { ...BASE, casos_total: 1283, casos_en_mapa: null, casos_fuera: null, casos_fuera_por_motivo: motivos(null, 0, 0, ["suprimida", "publicable", "publicable"]) };
    expect(sumanEnElMapa(c)).toBeNull();
    // Una causa suprimida se nombra sin su número.
    expect(notasDeCasosDelMapa(c, "distrito", true)).toEqual(["Quedan fuera del mapa casos sin respuesta en la pregunta de distrito"]);
  });
  it("con una causa suprimida entre varias, las demás conservan su número y el total no se arma en el navegador", () => {
    const c = { ...BASE, casos_total: 500, casos_en_mapa: null, casos_fuera: null, casos_fuera_por_motivo: motivos(null, 15, 0, ["suprimida", "publicable", "publicable"]) };
    expect(quedanFueraDelMapa(c, "distrito", false)).toBe("Quedan fuera del mapa casos sin respuesta en la pregunta de distrito y 15 en una opción sin área en el mapa");
  });
  it("sin el total de la base no nombra causas: el motor las marca suprimidas aunque no haya ningún caso fuera", () => {
    const c = { ...BASE, casos_total: null, casos_en_mapa: null, casos_fuera: null, casos_fuera_por_motivo: motivos(null, null, null, ["suprimida", "suprimida", "suprimida"]) };
    expect(quedanFueraDelMapa(c, "distrito", false)).toBeNull();
    expect(quedanFueraDelMapa(c, "distrito", true)).toBeNull();
    expect(notasDeCasosDelMapa(c, "distrito", true)).toEqual([]);
  });
  it("con un motor o un paquete anterior (campos ausentes) no dice nada: el mapa escribe lo de siempre", () => {
    expect(notasDeCasosDelMapa(BASE, "distrito", true)).toBeNull();
    expect(notasDeCasosDelMapa(undefined, "distrito", true)).toBeNull();
  });
  it("ningún número escrito es una suma o una resta hecha aquí", () => {
    // 1,262 y 21 llegan del motor; con otros números en `casos_en_mapa` y `casos_fuera`, se escriben esos.
    const raro = { ...REAL, casos_en_mapa: 1000, casos_fuera: 7, casos_fuera_por_motivo: motivos(5) };
    expect(notasDeCasosDelMapa(raro, "distrito", true)).toEqual(["Suman 1,000 de 1,283 casos", "Quedan fuera del mapa 5, sin respuesta en la pregunta de distrito"]);
  });
});

describe("en el pie del bloque", () => {
  function pie(tipo: "mapa_cobertura" | "mapa_resultado" | "areas"): string {
    const pieza = piezaDelArnes({ tipo, categorias: 5, largo: "corto", series: 2, geo: "metropoli" });
    const C = componenteDe(pieza.bloque.tipo);
    const host = document.createElement("div");
    document.body.append(host);
    act(() => createRoot(host).render(<C bloque={{ ...pieza.bloque, posicion: { col: 0, fila: 0, ancho: 12, alto: 12 } }} carga={{ estado: "listo", resultado: pieza.resultado }} contexto={contextoDelArnes("lector", pieza.contexto)} resaltado={null} />));
    return host.querySelector(".tb-bloque-pie")?.textContent ?? "";
  }
  it("el mapa de cobertura de Lima dice 379 de 400 y los 21 que quedan fuera", () => {
    expect(pie("mapa_cobertura")).toContain("Suman 379 de 400 casos. Quedan fuera del mapa 21, sin respuesta en la pregunta de distrito");
  });
  it("las áreas ordenadas dicen lo mismo", () => {
    expect(pie("areas")).toContain("Suman 379 de 400 casos. Quedan fuera del mapa 21, sin respuesta en la pregunta de distrito");
  });
  it("el mapa de resultado dice los que quedan fuera con su base, y no \"Suman\"", () => {
    const texto = pie("mapa_resultado");
    expect(texto).toContain("Quedan fuera del mapa 21 de 400 casos, sin respuesta en la pregunta de distrito");
    expect(texto).not.toContain("Suman");
  });
});
