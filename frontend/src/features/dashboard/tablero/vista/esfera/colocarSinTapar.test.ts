/**
 * La esfera no tapa un texto si hay cómo evitarlo: donde la colocación del prototipo las pondría todas encima de una tabla,
 * quedan pocas herramientas a la vista en un lugar limpio y las demás pasan a "Más".
 */
import { describe, expect, it } from "vitest";

import { A_LA_VISTA_SIN_TAPAR, colocarSinTapar, limpia } from "./colocarSinTapar";
import { colocarOAgrupar, type Caja, type EntradaDeLaEsfera, type MedirTexto, type Obstaculo } from "./posicionDeLaEsfera";

const ancho: MedirTexto = (s, t) => s.length * t * 0.56;
/** Las medidas de la esfera de la app (`MenuDeEsfera.tsx`, `masSobria`). */
const M = { lado: 36, esfera: 32, hueco: 9, letra: 11, maxNombre: 72 };
const items = ["Comparar por", "Forma", "Dos gráficos", "Reparto", "Frente al total", "Filtro", "Resaltar el mayor", "Ordenar", "Diferencias", "Guardar como escena", "Quitar la comparación", "Volver al total"].map((rotulo) => ({ rotulo }));
const caja: Caja = { x: 0, y: 0, w: 800, h: 420 };

/** La tinta de una tabla: el rótulo de cada fila y cuatro columnas de cifras. */
function tabla(filas: number, paso: number, x0 = 60, y0 = 80): Obstaculo[] {
  const o: Obstaculo[] = [];
  for (let i = 0; i < filas; i += 1) {
    const y = y0 + i * paso;
    o.push({ x: x0, y, w: 110, h: 14, tipo: "control" });
    for (const cx of [330, 430, 530, 630]) o.push({ x: x0 + cx, y, w: 46, h: 14, tipo: "control" });
  }
  return o;
}
const entrada = (obstaculos: Obstaculo[], centro: { x: number; y: number }): EntradaDeLaEsfera => ({ centro, items, caja, obstaculos, ancho, unAnillo: true, ...M });
const seTocan = (a: Caja, b: Caja) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("colocar sin tapar", () => {
  it("si la colocación del prototipo ya es limpia, es esa", () => {
    const e = entrada(tabla(6, 46), { x: 200, y: 200 });
    const q = colocarOAgrupar(e);
    expect(q && limpia(q)).toBe(true);
    expect(colocarSinTapar(e)).toEqual(q);
  });

  it("sobre una tabla densa quedan pocas a la vista y ninguna pisa un rótulo ni una cifra", () => {
    const densa = [...tabla(12, 22), ...tabla(12, 22).map((c) => ({ ...c, x: c.x + 170 }))];
    const e = entrada(densa, { x: 320, y: 200 });
    const delPrototipo = colocarOAgrupar(e);
    // La del prototipo las pone todas y tapa texto: el defecto.
    expect(delPrototipo && !limpia(delPrototipo) && delPrototipo.visibles === items.length).toBe(true);
    const q = colocarSinTapar(e);
    if (!q) throw new Error("sin colocación");
    expect(limpia(q)).toBe(true);
    expect(A_LA_VISTA_SIN_TAPAR).toContain(q.visibles);
    expect(q.anillos).toBe(1);
    // Las que se ven y "Más".
    expect(q.puestos).toHaveLength(q.visibles + 1);
    // Comprobado por geometría, sin fiarse del puntaje: ni el círculo ni el nombre de ninguna toca la tinta de la tabla.
    for (const p of q.puestos) for (const c of densa) expect(seTocan(p.c, c) || seTocan(p.n, c)).toBe(false);
  });

  it("si nada entra limpio, la que menos tapa (nunca más que la del prototipo)", () => {
    const todo: Obstaculo[] = [{ ...caja, tipo: "control" }];
    const e = entrada(todo, { x: 400, y: 210 });
    const delPrototipo = colocarOAgrupar(e);
    const q = colocarSinTapar(e);
    if (!q || !delPrototipo) throw new Error("sin colocación");
    expect(limpia(q)).toBe(false);
    expect(q.puntaje.control).toBeLessThan(delPrototipo.puntaje.control);
    expect(q.visibles).toBe(A_LA_VISTA_SIN_TAPAR[A_LA_VISTA_SIN_TAPAR.length - 1]);
  });

  it("la esfera de esquina no esquiva el gráfico: abre sus controles como el prototipo", () => {
    const e: EntradaDeLaEsfera = { ...entrada([{ ...caja, tipo: "control" }], { x: 780, y: 400 }), esquina: "abajo-derecha" };
    expect(colocarSinTapar(e)).toEqual(colocarOAgrupar(e));
  });
});
