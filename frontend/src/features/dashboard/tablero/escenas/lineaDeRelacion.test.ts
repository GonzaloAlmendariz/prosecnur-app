/** La relación de dos gráficos se deduce del filtro y su línea sale de la opción y llega al cuerpo del otro. */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import type { Escena } from "../modelo/tipos";
import { resolverEscena } from "./entradas";
import { lineaDe, lineaEntre, relacionDeLaEscena, relacionEntre, trazosDe } from "./lineaDeRelacion";

const base = ESCENAS_VIVAS.find((e) => e.id === "s-vivienda") as Escena;
const FILTRO = { variable: "L_sit", codigo: "1" };
const con = (cambios: Partial<Escena["estado"]>, principal: string | null = "b_lab", composicion: Escena["composicion"] = "dos-lado"): Escena => ({ ...base, composicion, encuadre: { ...base.encuadre, principal }, estado: { ...base.estado, ...cambios } });
const relacion = (e: Escena) => relacionDeLaEscena(resolverEscena(TABLERO_VIVO, TABLERO_VIVO.recorridos[0], e));

describe("la relación se deduce", () => {
  it("dos lado a lado con un filtro sobre la pregunta del principal", () => {
    expect(relacion(con({ filtro: [FILTRO] }))).toEqual({ origen: "u~b_lab", destino: "u~b_viv", variable: "L_sit", codigo: "1" });
  });
  it.each<[string, Escena]>([
    ["sin filtro", con({})],
    ["el filtro no es de ninguno de los dos", con({ filtro: [{ variable: "E_sex", codigo: "2" }] })],
    ["el filtro es del segundo", con({ filtro: [FILTRO] }, "b_viv")],
    ["la escena compara por una pregunta", con({ filtro: [FILTRO], comparar: "E_sex" })],
    ["los gráficos no van lado a lado", con({ filtro: [FILTRO] }, "b_lab", "dos-sobre")],
  ])("no hay relación: %s", (_n, e) => expect(relacion(e)).toBeNull());
  it("dos gráficos de la misma pregunta no se relacionan", () => {
    const r = resolverEscena(TABLERO_VIVO, TABLERO_VIVO.recorridos[0], con({ filtro: [FILTRO] }));
    const lab = r.entradas.find((x) => x.clave === "u~b_lab");
    if (!lab) throw new Error("no está");
    expect(relacionEntre(lab, { ...lab, clave: "b~b_lab" })).toBeNull();
  });
});

describe("la línea", () => {
  const g = lineaDe({ x: 72, w: 484 }, { x: 644 }, { y: 400, h: 40 }, { y: 200, h: 400 });
  it("sale del centro de la fila, al borde de la fuente, y llega al centro del cuerpo del otro; la llave lo abarca", () => {
    expect(g).toEqual({ x1: 556, y1: 420, x2: 644, y2: 400, a: 204, b: 596 });
    const t = trazosDe(g);
    expect([t.x1, t.x2]).toEqual([568, 628]);
    expect(t.llave).toBe("M628.0 204.0V596.0");
  });
  it("en el hueco angosto de una escena guardada los puntos no tocan los gráficos", () => {
    const t = trazosDe({ ...g, x1: 616, x2: 664 });
    expect([t.x1, t.x2]).toEqual([625, 651]);
  });
  it("con otra opción va de una fila a la otra", () => {
    expect(lineaEntre(g, { ...g, y1: 220 }, 0.5).y1).toBe(320);
    expect(lineaEntre(g, { ...g, y1: 220 }, 1)).toEqual({ ...g, y1: 220 });
  });
});
