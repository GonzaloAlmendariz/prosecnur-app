// @vitest-environment happy-dom
/** El cambio de tipo con continuidad nunca deja de aplicar el cambio, y con movimiento reducido no mueve nada. */
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Marca } from "../../escenas/partir";
import { DURACION_DEL_RECORRIDO_MS } from "../../escenas/movimientoDelRecorrido";
import { cambiarConContinuidad, conMovimiento, DURACION_EN_DISENO_MS, ESPERA_DE_LAS_MARCAS_MS, formaDeLaContinuidad, FUNDIDO_MS, marcasDeLaCelda, OPACIDAD_AL_ENTRAR, transformarAlLlegar } from "./continuidadDeTipo";

const BASE = { r: 0, cx: 0, cy: 0, r0: 0, r1: 0, a0: 0, a1: 0, op: 1 } as const;
const gris = [120, 120, 120, 1] as const;
const arco = (oc: string, a0: number, a1: number): Marca => ({ ...BASE, k: `o:${oc}|t`, oc, f: "arc", rol: "total", x: 40, y: 40, w: 120, h: 120, cx: 100, cy: 100, r0: 40, r1: 60, a0, a1, fill: gris });
const barra = (oc: string, fila: number, w: number): Marca => ({ ...BASE, k: `o:${oc}|t`, oc, f: "rect", rol: "total", x: 300, y: 20 + fila * 30, w, h: 18, fill: gris });

const conReducido = (si: boolean) => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: si && q.includes("reduce"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
  Object.defineProperty(window, "matchMedia", { configurable: true, value: globalThis.matchMedia });
};

function ponerCelda(id: string): HTMLElement {
  const celda = document.createElement("div");
  celda.className = "tablero-celda";
  celda.dataset.bloque = id;
  celda.innerHTML = '<div class="tablero-celda-contenido"><article class="tb-bloque" data-tipo="barras"></article></div>';
  document.body.appendChild(celda);
  return celda;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cambio de tipo con continuidad", () => {
  it("aplica el cambio una sola vez aunque el bloque no esté en el lienzo", () => {
    conReducido(false);
    const cambiar = vi.fn();
    cambiarConContinuidad("no-esta", cambiar);
    expect(cambiar).toHaveBeenCalledTimes(1);
  });

  it("con movimiento reducido cambia sin capa, sin fundido y sin esperar ningún cuadro", () => {
    conReducido(true);
    expect(conMovimiento()).toBe(false);
    const celda = ponerCelda("b1");
    const animar = vi.fn();
    celda.querySelector<HTMLElement>(".tablero-celda-contenido")!.animate = animar as unknown as HTMLElement["animate"];
    const cuadros = vi.spyOn(globalThis, "requestAnimationFrame");
    const cambiar = vi.fn();
    cambiarConContinuidad("b1", cambiar);
    expect(cambiar).toHaveBeenCalledTimes(1);
    expect(cuadros).not.toHaveBeenCalled();
    expect(animar).not.toHaveBeenCalled();
    expect(document.querySelector(".tablero-gal-continuidad")).toBeNull();
  });

  it("con movimiento, el cambio ocurre de inmediato y lo demás se dibuja después", () => {
    conReducido(false);
    expect(conMovimiento()).toBe(true);
    ponerCelda("b1");
    const cuadros = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(() => 1);
    const cambiar = vi.fn();
    cambiarConContinuidad("b1", cambiar);
    expect(cambiar).toHaveBeenCalledTimes(1);
    expect(cuadros).toHaveBeenCalledTimes(1);
  });
});

describe("cómo entra el dibujo nuevo", () => {
  const dona = [arco("1", 0, 2), arco("2", 2, 4), arco("3", 4, 6)];
  const barras = [barra("1", 0, 120), barra("2", 1, 90), barra("3", 2, 60)];
  const misma = { antes: "P1", despues: "P1" };

  it("con la misma pregunta y las mismas respuestas, la metamorfosis: cada arco pasa a ser su barra", () => {
    const f = formaDeLaContinuidad(misma, dona, barras);
    expect(f.forma).toBe("metamorfosis");
    if (f.forma === "metamorfosis") expect(f.T.pistas.map((p) => p.k).sort()).toEqual(barras.map((b) => b.k).sort());
  });

  it("con otra pregunta, el fundido corto aunque los códigos coincidan", () => {
    expect(formaDeLaContinuidad({ antes: "P1", despues: "P2" }, dona, barras).forma).toBe("fundido");
  });

  it("sin ninguna respuesta en común, el fundido; con alguna, la metamorfosis (la que sobra sale en su sitio)", () => {
    expect(formaDeLaContinuidad(misma, dona, [barra("9", 0, 80)]).forma).toBe("fundido");
    expect(formaDeLaContinuidad(misma, dona, barras.slice(0, 2)).forma).toBe("metamorfosis");
  });
});

describe("al llegar las cifras de otra pregunta (D2)", () => {
  it("oculta el dibujo nuevo antes de pintar y lo transforma desde el anterior", () => {
    conReducido(false);
    const celda = ponerCelda("b1");
    const contenido = celda.querySelector<HTMLElement>(".tablero-celda-contenido");
    transformarAlLlegar(celda, [arco("1", 0, 3)]);
    expect(contenido?.style.opacity).toBe("0");
  });
  it("con movimiento reducido, o sin dibujo anterior, el nuevo se ve de inmediato", () => {
    conReducido(true);
    const celda = ponerCelda("b1");
    transformarAlLlegar(celda, [arco("1", 0, 3)]);
    expect(celda.querySelector<HTMLElement>(".tablero-celda-contenido")?.style.opacity).toBe("");
    conReducido(false);
    transformarAlLlegar(celda, []);
    expect(celda.querySelector<HTMLElement>(".tablero-celda-contenido")?.style.opacity).toBe("");
    expect(marcasDeLaCelda(null)).toBeNull();
  });
});

describe("el tiempo de Diseño (decisión del 2026-11-26)", () => {
  const dona = [arco("1", 0, 2), arco("2", 2, 4), arco("3", 4, 6)];
  const barras = [barra("1", 0, 120), barra("2", 1, 90), barra("3", 2, 60)];

  it("el cambio de tipo dura 200 ms en el editor y el recorrido sigue en 520 ms", () => {
    expect(DURACION_EN_DISENO_MS).toBe(200);
    expect(FUNDIDO_MS).toBe(200);
    expect(DURACION_DEL_RECORRIDO_MS).toBe(520);
    const f = formaDeLaContinuidad({ antes: "P1", despues: "P1" }, dona, barras);
    expect(f.forma).toBe("metamorfosis");
    if (f.forma !== "metamorfosis") return;
    expect(f.T.dur).toBe(200);
    // Ninguna marca sigue en camino después de los 200 ms.
    expect(Math.max(...f.T.pistas.flatMap((p) => p.kf.map((k) => k.t)))).toBeLessThanOrEqual(200);
  });

  it("al llegar otra pregunta, el dibujo nuevo solo se oculta hasta el cuadro siguiente: después espera a la vista y poco", () => {
    conReducido(false);
    const celda = ponerCelda("b1");
    const contenido = celda.querySelector<HTMLElement>(".tablero-celda-contenido")!;
    const animar = vi.fn();
    contenido.animate = animar as unknown as HTMLElement["animate"];
    const pendientes: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((f) => pendientes.push(f));
    let ahora = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => ahora);
    transformarAlLlegar(celda, [arco("1", 0, 3)]);
    expect(contenido.style.opacity).toBe("0");
    // Un cuadro después el dibujo aún no tiene marcas (la celda de prueba no las tiene nunca): se ve, tenue.
    ahora += 16;
    pendientes.shift()?.(ahora);
    expect(contenido.style.opacity).toBe(String(OPACIDAD_AL_ENTRAR));
    expect(ESPERA_DE_LAS_MARCAS_MS).toBeLessThanOrEqual(100);
    // Pasada la espera corta, entra con el fundido de 200 ms y queda sin opacidad puesta a mano.
    ahora += ESPERA_DE_LAS_MARCAS_MS;
    pendientes.shift()?.(ahora);
    expect(contenido.style.opacity).toBe("");
    expect(animar).toHaveBeenCalledWith([{ opacity: OPACIDAD_AL_ENTRAR }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
    expect(pendientes).toHaveLength(0);
  });
});
