// @vitest-environment happy-dom
/**
 * Los textos del marco entre dos escenas: solo se funde lo que cambió (texto o lugar); lo que sigue igual se queda quieto
 * y la capa que sale no lo repite. La base del pie no es una pieza del marco: nunca se funde.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { DURACION_DE_SALIDA_DEL_TEXTO_MS } from "./vuelo";
import { cajaDeLaFirma, ENTRADA_DEL_TEXTO_MS, firmaDelMarco, piezasCruzadas, fundirLoQueCambia, PIEZAS_DEL_MARCO, piezasIguales, piezasQueCambian, SIN_MARCO } from "./marcoQueCambia";

const firma = (cambios: Partial<Record<"ceja" | "titular" | "columna" | "franja", string | null>>) => ({ ...SIN_MARCO, ...cambios });

describe("qué piezas del marco cambian", () => {
  it("la ceja igual se queda; el titular que cambia se funde", () => {
    const antes = firma({ ceja: "Panorama|72|44|1136|20", titular: "Casi la mitad|72|70|1136|44" });
    const ahora = firma({ ceja: "Panorama|72|44|1136|20", titular: "En Puerto Viejo|72|70|1136|44" });
    expect(piezasQueCambian(antes, ahora)).toEqual(["titular"]);
    expect(piezasIguales(antes, ahora)).toEqual(["ceja"]);
  });

  it("el mismo texto en otro lugar también se funde; una pieza nueva entra; una que se va no entra", () => {
    const antes = firma({ columna: "40.6 % Empleo formal|860|196|340|200", franja: "Nota|72|560|1136|40" });
    const ahora = firma({ columna: "40.6 % Empleo formal|860|230|340|200", ceja: "Territorio|72|44|1136|20" });
    expect(piezasQueCambian(antes, ahora)).toEqual(["ceja", "columna"]);
    expect(piezasIguales(antes, ahora)).toEqual([]);
  });

  it("la base del pie no es una pieza del marco: nunca se funde", () => {
    expect(PIEZAS_DEL_MARCO.map(([, s]) => s).join(" ")).not.toContain("tb-esc-base");
  });
});

describe("en la escena", () => {
  afterEach(() => document.body.replaceChildren());

  function escena(titular: string): HTMLElement {
    const raiz = document.createElement("div");
    raiz.innerHTML = `<header class="tb-esc-cab"><span class="tb-esc-ceja">Panorama</span><h2 class="tb-esc-titular">${titular}</h2></header><footer class="tb-esc-pie"><span class="tb-esc-base">Base: 1,283 casos.</span></footer>`;
    document.body.appendChild(raiz);
    return raiz;
  }

  it("la firma lee el texto de cada pieza y `null` si la escena no la tiene", () => {
    const f = firmaDelMarco(escena("Casi la mitad"));
    expect(f.ceja?.startsWith("Panorama|")).toBe(true);
    expect(f.titular?.startsWith("Casi la mitad|")).toBe(true);
    expect(f.columna).toBeNull();
  });

  it("funde solo las piezas pedidas, con la espera del prototipo", () => {
    const raiz = escena("En Puerto Viejo");
    const animadas: Element[] = [];
    const animate = vi.fn(function (this: Element) {
      animadas.push(this);
      return {} as Animation;
    });
    for (const el of raiz.querySelectorAll("*")) Object.defineProperty(el, "animate", { configurable: true, value: animate });
    fundirLoQueCambia(raiz, ["titular"]);
    expect(animadas.map((el) => el.className)).toEqual(["tb-esc-titular"]);
    const [cuadros, opciones] = animate.mock.calls[0] as unknown as [Keyframe[], KeyframeAnimationOptions];
    // Entra cuando lo anterior ya salió: nunca un texto sobre otro.
    expect(cuadros[1]).toMatchObject({ opacity: 0 });
    expect((cuadros[1].offset ?? 0) * ENTRADA_DEL_TEXTO_MS).toBeGreaterThanOrEqual(DURACION_DE_SALIDA_DEL_TEXTO_MS);
    expect(opciones.duration).toBe(ENTRADA_DEL_TEXTO_MS);
  });
});

describe("lo que cruza un vuelo sale ya", () => {
  it("la cifra de la columna por la que pasa el gráfico que vuela se aparta; la ceja de arriba, no", () => {
    const antes = firma({ ceja: "Panorama|72|44|1136|20", columna: "40.6 %|860|196|340|200" });
    // Las barras pasan de la izquierda (72..800) a ocupar el centro (480..1208): cruzan la columna.
    const vuelos = [{ desde: { x: 72, y: 196, w: 728, h: 420 }, hasta: { x: 480, y: 196, w: 728, h: 420 } }];
    expect(piezasCruzadas(antes, vuelos)).toEqual(["columna"]);
    expect(piezasCruzadas(antes, [])).toEqual([]);
    expect(cajaDeLaFirma("40.6 %|860|196|340|200")).toEqual({ x: 860, y: 196, w: 340, h: 200 });
  });
});
