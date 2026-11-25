/**
 * La metamorfosis por capacidad (`transformacion.ts`): cuando una dona pasa a barras porque su nueva cantidad de
 * respuestas supera el límite del tipo, cada arco se curva hasta la barra de su mismo código, nunca la de su posición;
 * la respuesta que no está en el otro dibujo sale o entra con un fundido corto en su sitio.
 */
import { describe, expect, it } from "vitest";
import type { Marca } from "./partir";
import { DURACION_DE_LA_TRANSFORMACION_MS, emparejadasPorCodigo, emparejoPorCodigo, ENTRADA_DE_UNA_RESPUESTA_MS, metamorfosis, SALIDA_DE_UNA_RESPUESTA_MS } from "./transformacion";

const BASE = { r: 0, cx: 0, cy: 0, r0: 0, r1: 0, a0: 0, a1: 0, op: 1 } as const;
const gris = [120, 120, 120, 1] as const;

/** El arco de la respuesta `oc` en una dona centrada en (100, 100). */
const arco = (oc: string, a0: number, a1: number): Marca => ({ ...BASE, k: `o:${oc}|t`, oc, f: "arc", rol: "total", x: 40, y: 40, w: 120, h: 120, cx: 100, cy: 100, r0: 40, r1: 60, a0, a1, fill: gris });
/** La barra de la respuesta `oc` en la fila `fila`. */
const barra = (oc: string, fila: number, w: number): Marca => ({ ...BASE, k: `o:${oc}|t`, oc, f: "rect", rol: "total", x: 300, y: 20 + fila * 30, w, h: 18, fill: gris });

const VUELTA = Math.PI * 2;
/** Dona de 4 respuestas, códigos 1 a 4. */
const DONA = [arco("1", 0, 0.4 * VUELTA), arco("2", 0.4 * VUELTA, 0.7 * VUELTA), arco("3", 0.7 * VUELTA, 0.9 * VUELTA), arco("4", 0.9 * VUELTA, VUELTA)];
/** Barras de 9 respuestas, ordenadas por cifra: el código 3 queda primero, el 1 en la cuarta fila. */
const ORDEN = ["3", "7", "2", "1", "9", "4", "5", "8", "6"];
const BARRAS = ORDEN.map((oc, fila) => barra(oc, fila, 200 - fila * 15));

const dur = DURACION_DE_LA_TRANSFORMACION_MS;

describe("emparejo por código", () => {
  it("de 4 a 9 respuestas: siguen las 4 de la dona y entran las 5 nuevas", () => {
    expect(emparejoPorCodigo(DONA, BARRAS)).toEqual({ siguen: ["1", "2", "3", "4"], salen: [], entran: ["7", "9", "5", "8", "6"] });
    // El cambio entre escenas, que exige las mismas respuestas, no aplica aquí.
    expect(emparejadasPorCodigo(DONA, BARRAS)).toBe(false);
  });
  it("la que solo está antes sale", () => {
    const sinEl2 = BARRAS.filter((m) => m.oc !== "2");
    expect(emparejoPorCodigo(DONA, sinEl2)?.salen).toEqual(["2"]);
  });
  it("sin código en alguna marca o sin respuestas en común, no hay emparejo", () => {
    const sinCodigo: Marca = { ...barra("x", 0, 10), k: "o:#0|t", oc: undefined };
    expect(emparejoPorCodigo(DONA, [...BARRAS, sinCodigo])).toBeNull();
    expect(emparejoPorCodigo(DONA, [barra("10", 0, 40), barra("11", 1, 30)])).toBeNull();
    expect(emparejoPorCodigo([], BARRAS)).toBeNull();
    expect(metamorfosis(DONA, [barra("10", 0, 40)])).toBeNull();
  });
});

describe("metamorfosis de dona a barras", () => {
  const T = metamorfosis(DONA, BARRAS);
  if (!T) throw new Error("Debía haber metamorfosis");
  const en = (t: number, k: string) => T.cuadro(t).find((m) => m.k === k) ?? null;

  it("cada arco llega a la barra de su mismo código, no a la de su posición", () => {
    // El arco del código 1 es el primero de la dona; su barra es la cuarta fila (por cifra), no la primera.
    const final = en(dur, "o:1|t");
    expect(final).toMatchObject({ f: "rect", x: 300, y: 20 + 3 * 30, w: 200 - 3 * 15 });
    expect(en(dur, "o:3|t")).toMatchObject({ f: "rect", y: 20 });
  });
  it("como en el prototipo: el arco se recoge en su sitio, pasa a barra junto al anillo, se estira y baja a su fila", () => {
    const de = DONA[0];
    const mitad = (m: Marca) => (m.a0 + m.a1) / 2;
    // Se recoge sobre su propia curva: sigue siendo arco, más corto y alrededor de su mismo punto medio (no gira).
    const recogido = en(dur * 0.16, "o:1|t");
    expect(recogido?.f).toBe("arc");
    expect(mitad(recogido as Marca)).toBeCloseTo(mitad(de), 6);
    expect((recogido as Marca).a1 - (recogido as Marca).a0).toBeLessThan(de.a1 - de.a0);
    // Ya es barra, junto al borde izquierdo del anillo, con el largo de su arco.
    const junto = en(dur * 0.36, "o:1|t");
    expect(junto).toMatchObject({ f: "rect", x: de.cx - de.r1 * 0.9 });
    // Con su largo final, todavía en la fila junto al anillo; al 70 %, en su fila.
    expect(en(dur * 0.55, "o:1|t")).toMatchObject({ f: "rect", x: 300, w: 200 - 3 * 15 });
    expect(en(dur * 0.55, "o:1|t")?.y).not.toBe(20 + 3 * 30);
    expect(en(dur * 0.7, "o:1|t")).toMatchObject({ f: "rect", y: 20 + 3 * 30 });
  });
  it("al bajar a su fila ninguna barra cruza a otra: el orden junto al anillo es el de llegada", () => {
    const codigos = ["1", "2", "3", "4"];
    for (let t = dur * 0.36; t <= dur; t += 8) {
      const ys = codigos.map((c) => [c, en(t, `o:${c}|t`)?.y ?? 0] as const).sort((x, y) => x[1] - y[1]).map(([c]) => c);
      expect(ys).toEqual(ORDEN.filter((c) => codigos.includes(c)));
    }
  });
  it("en ningún cuadro la marca se cruza consigo misma: nunca hay un contorno mezclado de arco grande y barra", () => {
    for (let t = 0; t <= dur; t += 8) {
      const m = en(t, "o:1|t");
      if (m?.f !== "poly") continue;
      // Solo entre el arco recogido (un bloque corto) y la barra junto al anillo: un contorno pequeño.
      expect(t).toBeGreaterThan(dur * 0.16 - 1);
      expect(t).toBeLessThan(dur * 0.36 + 1);
      expect(m.w).toBeLessThan(220);
    }
  });
  it("la vuelta, de barras a dona, termina en cada arco de su código", () => {
    const V = metamorfosis(BARRAS.filter((m) => ["1", "2", "3", "4"].includes(m.oc ?? "")), DONA);
    expect(V?.cuadro(dur).find((m) => m.k === "o:1|t")).toMatchObject({ f: "arc", a0: DONA[0].a0, a1: DONA[0].a1 });
    expect(V?.cuadro(0).find((m) => m.k === "o:1|t")).toMatchObject({ f: "rect", y: 20 + 3 * 30 });
  });
  it("las respuestas nuevas entran con un fundido corto en su sitio, al final", () => {
    const ini = dur - ENTRADA_DE_UNA_RESPUESTA_MS.desde;
    const fin = dur - ENTRADA_DE_UNA_RESPUESTA_MS.hasta;
    expect(en(0, "o:7|t")).toBeNull();
    expect(en(ini - 10, "o:7|t")).toBeNull();
    const llegando = en((ini + fin) / 2, "o:7|t");
    expect(llegando?.op).toBeGreaterThan(0.2);
    expect(llegando?.op).toBeLessThan(0.8);
    // En su sitio: no viaja desde ningún lado.
    expect(llegando).toMatchObject({ f: "rect", x: 300, y: 20 + 30, w: 200 - 15 });
    expect(en(dur, "o:7|t")?.op).toBe(1);
  });
  it("la que sale se apaga en su sitio, sin moverse", () => {
    const T2 = metamorfosis(DONA, BARRAS.filter((m) => m.oc !== "2"));
    const sale = (t: number) => T2?.cuadro(t).find((m) => m.k === "o:2|t") ?? null;
    expect(sale(0)).toMatchObject({ f: "arc", a0: DONA[1].a0, a1: DONA[1].a1, op: 1 });
    expect(sale(SALIDA_DE_UNA_RESPUESTA_MS / 2)).toMatchObject({ f: "arc", a0: DONA[1].a0 });
    expect(sale(SALIDA_DE_UNA_RESPUESTA_MS + 20)).toBeNull();
  });
  it("en cada cuadro hay algo a la vista y al final quedan exactamente las nueve barras", () => {
    for (const t of [0, 120, 260, 400, 520, dur]) expect(T.cuadro(t).length).toBeGreaterThan(0);
    expect(T.cuadro(dur).map((m) => m.k).sort()).toEqual(BARRAS.map((m) => m.k).sort());
  });
});
