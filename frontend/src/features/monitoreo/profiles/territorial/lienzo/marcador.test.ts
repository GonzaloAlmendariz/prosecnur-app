import { describe, expect, it } from "vitest";
import { radioSeguro, dibujarMarcador, dibujarMarcadorDeGrupo, trazarForma } from "./marcador";

/** Un contexto que, como el Canvas real, lanza `IndexSizeError` ante un radio negativo. */
function contextoEstricto() {
  const radios: number[] = [];
  const fallar = (radio: number) => {
    radios.push(radio);
    if (radio < 0) throw new DOMException(`The radius provided (${radio}) is negative.`, "IndexSizeError");
  };
  const ctx = {
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "center",
    textBaseline: "middle",
    save() {},
    restore() {},
    beginPath() {},
    fill() {},
    stroke() {},
    fillText() {},
    measureText: (texto: string) => ({ width: texto.length * 6 }),
    arc: (_x: number, _y: number, r: number) => fallar(r),
    roundRect: (_x: number, _y: number, w: number, h: number, r: number) => {
      fallar(r);
      if (w < 0 || h < 0) fallar(Math.min(w, h));
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, radios };
}

const TINTAS = { tinta: "#fff", sombra: "#000" };

describe("radios del lienzo", () => {
  it("el marcador en los primeros cuadros del rebote (radio entre 0.5 y 1.25) no lanza", () => {
    for (const r of [0.6, 0.8, 1, 1.2, 1.24]) {
      for (const forma of ["circulo", "cuadro"] as const) {
        const { ctx, radios } = contextoEstricto();
        expect(() => dibujarMarcador(ctx, 10, 10, 3, "#123", TINTAS, { r, forma })).not.toThrow();
        expect(Math.min(...radios)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("también elegido, bajo el puntero y con un radio que no es un número", () => {
    const { ctx } = contextoEstricto();
    expect(() => dibujarMarcador(ctx, 10, 10, 3, "#123", TINTAS, { r: -4, activo: true, sobre: true })).not.toThrow();
    expect(() => trazarForma(ctx, 0, 0, Number.NaN, "circulo")).not.toThrow();
    expect(() => trazarForma(ctx, 0, 0, -2, "cuadro")).not.toThrow();
  });

  it("radioSeguro deja pasar el positivo y lleva a cero lo demás", () => {
    expect(radioSeguro(11)).toBe(11);
    expect(radioSeguro(-0.43)).toBe(0);
    expect(radioSeguro(Number.NaN)).toBe(0);
  });

  it("el marcador de grupo no lanza", () => {
    const { ctx } = contextoEstricto();
    expect(() => dibujarMarcadorDeGrupo(ctx, 0, 0, "3 UMP", "#f00", { ...TINTAS, fondo: "", fondoAtras: "", borde: "", texto: "" })).not.toThrow();
  });
});
