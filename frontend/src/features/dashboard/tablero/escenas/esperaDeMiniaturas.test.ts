import { describe, expect, it } from "vitest";
import { cubiertaDeMiniatura, miniaturasMontadas, montaLaMiniatura, type EstadoDeMiniatura } from "./esperaDeMiniaturas";

const estado = (x: Partial<EstadoDeMiniatura> = {}): EstadoDeMiniatura => ({ vista: true, pedir: false, esperaVencida: false, conCifras: false, topeVencido: false, ...x });

describe("espera de una miniatura de escena", () => {
  it("se monta en la vista cuando el escenario tiene sus cifras o cuando su espera venció; fuera de la vista, no", () => {
    expect(montaLaMiniatura(estado({ pedir: true }))).toBe(true);
    expect(montaLaMiniatura(estado({ esperaVencida: true }))).toBe(true);
    expect(montaLaMiniatura(estado())).toBe(false);
    expect(montaLaMiniatura(estado({ vista: false, pedir: true, esperaVencida: true }))).toBe(false);
  });

  it("el esqueleto cubre mientras espera; con cifras se ve la escena; pasado el tope sin cifras, el vacío y nunca un esqueleto sin fin", () => {
    expect(cubiertaDeMiniatura(estado(), false)).toBe("esqueleto");
    expect(cubiertaDeMiniatura(estado({ pedir: true }), true)).toBe("esqueleto");
    expect(cubiertaDeMiniatura(estado({ pedir: true, conCifras: true }), true)).toBeNull();
    expect(cubiertaDeMiniatura(estado({ pedir: true, topeVencido: true }), true)).toBe("vacio");
    // Si las cifras llegan después del tope, se ve la escena.
    expect(cubiertaDeMiniatura(estado({ pedir: true, topeVencido: true, conCifras: true }), true)).toBeNull();
  });

  it("la rejilla monta la siguiente cuando la última tiene cifras o cuando su espera venció, sin pasar del total", () => {
    expect(miniaturasMontadas(1, 8, { lista: 0 })).toBe(2);
    expect(miniaturasMontadas(3, 8, { lista: 0 })).toBe(3);
    // La escena 2 no avisa nunca: la espera vencida deja entrar la 3, la 4 y así hasta el total.
    let n = 3;
    for (let i = 0; i < 10; i += 1) n = miniaturasMontadas(n, 8, { vencida: true });
    expect(n).toBe(8);
    expect(miniaturasMontadas(8, 8, { lista: 7 })).toBe(8);
  });
});
