/**
 * Alto mínimo de la forma que dibuja un bloque (`altoMinimoDeForma`, `capacidadDeTipos.ts`), medido en la revisión de la
 * guía del Dashboard (2026-12-08, arnés `arnes/barrido.html`): en la celda mínima de su tipo, las barras en columnas, el
 * cruce en barras agrupadas y las barras que comparan bases dejaban su contenido cortado. Su mínimo sube y el tirador
 * del editor se detiene en él.
 */
import { describe, expect, it } from "vitest";
import { cantidadesDelResumen, tiradorConLimites } from "../editor/limites/limitesDelTirador";
import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import { altoMinimoDeForma, CAPACIDAD, tamanoMinimoDelBloque, type BloqueConForma } from "./capacidadDeTipos";
import { tableroVacio } from "./normalizar";
import { conAltoDeSuForma } from "./operaciones";
import type { Bloque, Tablero } from "./tipos";

const forma = (tipo: Bloque["tipo"], aspecto: Bloque["aspecto"] = {}, compara = false): BloqueConForma => ({
  tipo,
  aspecto,
  consulta: compara ? { comparar_bases: [{ base_datos: "b1", variable: "P1" }, { base_datos: "b2", variable: "P1" }] } : null,
});

describe("alto mínimo de la forma del bloque", () => {
  it.each([
    ["barras en columnas", forma("barras", { variante: "columnas" }), 4],
    ["cruce en barras agrupadas", forma("cruce", { modo_cruce: "agrupadas" }), 5],
    ["barras que comparan bases", forma("barras", {}, true), 5],
  ] as const)("%s pide %i filas, más que su tipo", (_, b, filas) => {
    expect(altoMinimoDeForma(b)).toBe(filas);
    expect(filas).toBeGreaterThan(CAPACIDAD[b.tipo].minAlto);
    expect(tamanoMinimoDelBloque(b)).toEqual({ ancho: CAPACIDAD[b.tipo].minAncho, alto: filas });
  });

  it("las formas de partida y las demás variantes no piden más que su tipo", () => {
    for (const b of [forma("barras"), forma("barras", { variante: "lollipop" }), forma("cruce"), forma("cruce", { modo_cruce: "calor" }), forma("dona", { variante: "columnas" }), forma("escala", { modo_cruce: "agrupadas" })]) {
      expect(altoMinimoDeForma(b)).toBeNull();
      expect(tamanoMinimoDelBloque(b)).toEqual({ ancho: CAPACIDAD[b.tipo].minAncho, alto: CAPACIDAD[b.tipo].minAlto });
    }
  });

  it("el tirador se detiene en el alto de la forma, con la frase del tipo", () => {
    const columnas = { tipo: "barras" as const, aspecto: { variante: "columnas" }, consulta: null, posicion: { col: 0, fila: 0, ancho: 4, alto: 6 } };
    // Pedir 3 filas (3 menos) deja el bloque en 4.
    expect(tiradorConLimites(columnas, "s", 0, -3)).toEqual({ dc: 0, df: -2, alternativa: null, pista: CAPACIDAD.barras.causaDeTamano });
    // Las barras de partida sí bajan a 3.
    expect(tiradorConLimites({ ...columnas, aspecto: {} }, "s", 0, -3)).toEqual({ dc: 0, df: -3, alternativa: null, pista: null });
    expect(cantidadesDelResumen(null, {})).toEqual({ preguntas: 0 });
  });

  it("al elegir la forma, el bloque crece hasta su alto y el vecino de abajo se aparta", () => {
    const enPagina = (aspecto: Bloque["aspecto"]): Tablero => ({
      ...tableroVacio(),
      paginas: [
        {
          id: "p1",
          nombre: "Página 1",
          icono: "",
          base_datos: null,
          filtro: null,
          bloques: [
            { ...bloqueDePrueba("barras", {}, aspecto, "a"), posicion: { col: 0, fila: 0, ancho: 3, alto: 3 } },
            { ...bloqueDePrueba("barras", {}, {}, "b"), posicion: { col: 0, fila: 3, ancho: 3, alto: 3 } },
          ],
        },
      ],
    });
    const posiciones = (t: Tablero) => Object.fromEntries(t.paginas[0].bloques.map((b) => [b.id, b.posicion]));
    const t = conAltoDeSuForma(enPagina({ variante: "columnas" }), "a");
    expect(posiciones(t)).toEqual({ a: { col: 0, fila: 0, ancho: 3, alto: 4 }, b: { col: 0, fila: 4, ancho: 3, alto: 3 } });
    // Sin una forma más alta, el documento no cambia.
    const igual = enPagina({ variante: "lollipop" });
    expect(conAltoDeSuForma(igual, "a")).toBe(igual);
  });
});
