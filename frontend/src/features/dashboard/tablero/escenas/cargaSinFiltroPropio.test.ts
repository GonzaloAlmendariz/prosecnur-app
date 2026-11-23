/**
 * Un clic en una opción de un gráfico (responder en vivo) filtra los demás gráficos de la escena; el gráfico pulsado no
 * se filtra a sí mismo (`corteDelBloque`, `propios`). Sus cifras se piden con el filtro sin su propia pregunta, así la
 * caché devuelve las que ya están en pantalla y el clic pide solo lo que cambia (revisión del 2026-11-23: pedía dos).
 */
import { describe, expect, it } from "vitest";

import { TABLERO_VIVO } from "../arnes/vivoDelArnes";
import type { Escena } from "../modelo/tipos";
import { escenasDelRecorrido, filtroDeCarga, resolverEscena } from "./entradas";

const r = TABLERO_VIVO.recorridos[0];
const escenas = escenasDelRecorrido(TABLERO_VIVO, r);
const vivienda = escenas.find((e) => e.id === "s-vivienda") as Escena;
const conFiltro = (e: Escena, filtro: Escena["estado"]["filtro"]): Escena => ({ ...e, estado: { ...e.estado, filtro } });

describe("filtro con que se piden las cifras de un bloque", () => {
  it("el gráfico pulsado pide con el mismo grupo de antes; el otro, con el filtro", () => {
    const antes = resolverEscena(TABLERO_VIVO, r, vivienda);
    const despues = resolverEscena(TABLERO_VIVO, r, conFiltro(vivienda, [{ variable: "L_sit", codigo: "1" }]));
    const grupo = (x: typeof antes, id: string) => x.entradas.find((e) => e.entrada.bloque === id)?.carga?.grupo;
    expect(grupo(despues, "b_lab")).toBe(grupo(antes, "b_lab"));
    expect(grupo(despues, "b_viv")).not.toBe(grupo(antes, "b_viv"));
    // El dibujo sí conoce el filtro: marca la opción pulsada.
    expect(despues.entradas.find((e) => e.entrada.bloque === "b_lab")?.filtro).toEqual([{ variable: "L_sit", codigo: "1" }]);
  });

  it("con más de dos filtros no quita nada: el corte lee los dos primeros y quitar uno cambiaría cuáles se aplican", () => {
    const b = TABLERO_VIVO.paginas.flatMap((p) => p.bloques).find((x) => x.id === "b_lab");
    if (!b) throw new Error("sin b_lab");
    const tres = [{ variable: "L_sit", codigo: "1" }, { variable: "E_sex", codigo: "2" }, { variable: "E_niv", codigo: "1" }];
    expect(filtroDeCarga(b, tres)).toEqual(tres);
    expect(filtroDeCarga(b, tres.slice(0, 2))).toEqual([{ variable: "E_sex", codigo: "2" }]);
  });
});
