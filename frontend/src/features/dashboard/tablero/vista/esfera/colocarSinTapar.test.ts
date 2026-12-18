/**
 * La esfera no tapa un texto si hay cómo evitarlo: donde la colocación del prototipo las pondría todas encima de una tabla,
 * quedan pocas herramientas a la vista en un lugar limpio y las demás pasan a "Más".
 */
import { describe, expect, it } from "vitest";

import { colocarSinTapar, enUnaLinea, esLista, limpia } from "./colocarSinTapar";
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
const dentro = (a: Caja, b: Caja) => a.x >= b.x - 0.5 && a.y >= b.y - 0.5 && a.x + a.w <= b.x + b.w + 0.5 && a.y + a.h <= b.y + b.h + 0.5;
const seTocan = (a: Caja, b: Caja) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("colocar sin tapar", () => {
  it("aunque el arco entre limpio, van en la lista: una sola forma (indicación del 2026-12-18)", () => {
    // Las cinco del primer nivel, con cada nombre en una línea.
    const e = { ...entrada(tabla(6, 46), { x: 200, y: 200 }), items: items.slice(0, 5) };
    const q = colocarOAgrupar(enUnaLinea(e));
    expect(q && limpia(q) && q.visibles === 5).toBe(true);
    const l = colocarSinTapar(e);
    expect(esLista(l)).toBe(true);
    expect(l?.visibles).toBe(5);
  });

  it("si el panel no cabe en la sala y el arco entra limpio, el arco", () => {
    const e = { ...entrada([], { x: 150, y: 65 }), caja: { x: 0, y: 0, w: 300, h: 130 }, items: items.slice(0, 2) };
    const l = colocarSinTapar(e);
    expect(l && !esLista(l)).toBe(true);
  });

  it("sobre una tabla densa, en lugar de abrirse encima de los rótulos, van en un panel opaco pegado a la esfera", () => {
    const densa = [...tabla(12, 22), ...tabla(12, 22).map((c) => ({ ...c, x: c.x + 170 }))];
    const e = entrada(densa, { x: 320, y: 200 });
    const delPrototipo = colocarOAgrupar(e);
    // La del prototipo las pone todas y tapa texto: el defecto.
    expect(delPrototipo && !limpia(delPrototipo) && delPrototipo.visibles === items.length).toBe(true);
    const q = colocarSinTapar(e);
    if (!q || !esLista(q)) throw new Error("sin lista");
    // Ningún nombre queda encima de la tinta de la tabla: todos van dentro del panel, que es opaco.
    for (const p of q.puestos) expect(dentro(p.u, q.panel)).toBe(true);
    // A lo alto caben nueve filas: ocho y "Más".
    expect(q.its[q.its.length - 1].lineas).toEqual(["Más"]);
    // Prueba cada colocación posible sobre 120 obstáculos: tarda menos de 1 s en local y casi 10 s en el runner de CI,
    // donde el límite de 5 s la hacía fallar sin defecto (PR 32 y PR 35, 2026-12-08).
  }, 30_000);

  it("si el panel no cabe, alrededor de la esfera: nunca tapa más mandos que la del prototipo", () => {
    const angosta: Caja = { x: 0, y: 0, w: 280, h: 420 };
    const tapan: Obstaculo[] = [{ x: 0, y: 0, w: 280, h: 40, tipo: "control" }, { x: 0, y: 380, w: 280, h: 40, tipo: "control" }];
    const e = { ...entrada(tapan, { x: 140, y: 210 }), caja: angosta };
    const delPrototipo = colocarOAgrupar(e);
    const q = colocarSinTapar(e);
    if (!q || !delPrototipo) throw new Error("sin colocación");
    expect(esLista(q)).toBe(false);
    expect(q.puntaje.control).toBeLessThanOrEqual(delPrototipo.puntaje.control);
  });

  it("la esfera de esquina no esquiva el gráfico: abre sus controles como el prototipo", () => {
    const e: EntradaDeLaEsfera = { ...entrada([{ ...caja, tipo: "control" }], { x: 780, y: 400 }), esquina: "abajo-derecha" };
    expect(colocarSinTapar(e)).toEqual(colocarOAgrupar(e));
  });
});
