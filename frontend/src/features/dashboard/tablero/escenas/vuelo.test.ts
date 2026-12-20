// @vitest-environment happy-dom
/**
 * El viaje entre escenas: qué llegada corresponde a cada par de escenas y el vuelo medido por layout.
 * happy-dom no calcula layout: las pruebas definen `offset*` sobre `HTMLElement.prototype` desde
 * atributos `data-l`, `data-t`, `data-w`, `data-h` y las restauran al terminar.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Escena } from "../modelo/tipos";
import { DURACION_DE_SALIDA_DEL_TEXTO_MS, entradaDentroDeLaZona, adelantoDelDisparo, cajaDeLayout, CURVA_DE_VUELO, DURACION_DE_FUNDIDO_MS, DURACION_DE_SALIDA_MS, DURACION_DE_VUELO_MS, ESCALON_POR_PARTES_MS, ladoDeEntrada, llegadaEntre, pasanSobreLoQueSale, RETRASO_DE_ENTRADA_MS, retrasoPorCruce, textosDe, TOPE_DEL_ADELANTO_MS, volar } from "./vuelo";

const escena = (id: string, cambios: Partial<Escena> = {}): Escena => ({
  id,
  clase: null,
  encuadre: { pagina: "p1", bloques: [{ bloque: "a", lado: null, filtro: [], forma: null, item: null, tramo: null }], principal: null },
  composicion: "uno-ancho",
  division: null,
  antetitulo: "",
  titular: id,
  subtitulo: "",
  apoyo: "",
  puntos: [],
  alinear: null,
  lectura: "",
  elementos: [],
  estado: { filtro: [], resaltada: null, comparar: null, diferencias: null },
  movimiento: { llegada: null, por_partes: null, segundos: null },
  saltar_sin_cifra: false,
  nota: "",
  ...cambios,
});
const entrada = (bloque: string) => ({ bloque, lado: null, filtro: [], forma: null, item: null, tramo: null });

describe("llegada entre escenas", () => {
  it("vuelo dentro de la página; a otra página, vista general; fundido con una clase, el pedido de la escena o el movimiento reducido", () => {
    const a = escena("a");
    const b = escena("b", { composicion: "dos-lado", encuadre: { pagina: "p1", bloques: [entrada("a"), entrada("b")], principal: null } });
    expect(llegadaEntre(null, a, false)).toBe("corte");
    expect(llegadaEntre(a, a, false)).toBe("corte");
    expect(llegadaEntre(a, b, false)).toBe("viaje");
    expect(llegadaEntre(a, b, true)).toBe("fundido");
    expect(llegadaEntre(a, { ...b, movimiento: { llegada: "fundido", por_partes: null, segundos: null } }, false)).toBe("fundido");
    expect(llegadaEntre(a, { ...b, encuadre: { ...b.encuadre, pagina: "p2" } }, false)).toBe("pagina");
    // Con movimiento reducido, otra página también es fundido; si la escena nueva ya es la vista general, solo el vuelo.
    expect(llegadaEntre(a, { ...b, encuadre: { ...b.encuadre, pagina: "p2" } }, true)).toBe("fundido");
    expect(llegadaEntre(a, { ...b, composicion: "pagina", encuadre: { ...b.encuadre, pagina: "p2" } }, false)).toBe("viaje");
    expect(llegadaEntre(a, escena("c", { clase: "cierre", composicion: null, encuadre: { pagina: null, bloques: [], principal: null } }), false)).toBe("fundido");
  });

  it("mismo encuadre con otro estado: la cámara no se mueve", () => {
    const a = escena("a");
    const b = escena("b", { estado: { filtro: [{ variable: "sexo", codigo: "2" }], resaltada: null, comparar: null, diferencias: null } });
    expect(llegadaEntre(a, b, false)).toBe("estado");
  });
});

describe("lado de entrada", () => {
  it("entra desde el lado de la página en que está respecto de lo que se veía", () => {
    const antes = [{ x: 0, y: 0, w: 4, h: 4 }];
    expect(ladoDeEntrada({ x: 8, y: 0, w: 4, h: 4 }, antes)).toEqual([72, 0]);
    expect(ladoDeEntrada({ x: 0, y: 8, w: 4, h: 4 }, antes)).toEqual([0, 56]);
    expect(ladoDeEntrada(null, antes)).toEqual([0, 28]);
    expect(ladoDeEntrada({ x: 0, y: 0, w: 4, h: 4 }, [])).toEqual([0, 28]);
  });
});

// --- Layout de mentira ------------------------------------------------------------------------

type Prop = "offsetLeft" | "offsetTop" | "offsetWidth" | "offsetHeight" | "offsetParent";
const PROPS: Prop[] = ["offsetLeft", "offsetTop", "offsetWidth", "offsetHeight", "offsetParent"];
const originales = new Map<Prop, PropertyDescriptor | undefined>();
let animate: ReturnType<typeof vi.fn>;
let animOriginal: PropertyDescriptor | undefined;
let rectOriginal: PropertyDescriptor | undefined;
let getAnimOriginal: PropertyDescriptor | undefined;

const num = (el: HTMLElement, k: string) => Number(el.dataset[k] ?? 0);

beforeEach(() => {
  for (const p of PROPS) originales.set(p, Object.getOwnPropertyDescriptor(HTMLElement.prototype, p));
  Object.defineProperty(HTMLElement.prototype, "offsetLeft", { configurable: true, get(this: HTMLElement) { return num(this, "l"); } });
  Object.defineProperty(HTMLElement.prototype, "offsetTop", { configurable: true, get(this: HTMLElement) { return num(this, "t"); } });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get(this: HTMLElement) { return num(this, "w"); } });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return num(this, "h"); } });
  Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get(this: HTMLElement) { return this.parentElement; } });
  animOriginal = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
  getAnimOriginal = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "getAnimations");
  rectOriginal = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "getBoundingClientRect");
  animate = vi.fn(() => ({ cancel: vi.fn(), playState: "running" }));
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
  // La caja visual va corrida 300 px (un transform en curso): si alguien la usara, el vuelo se dispararía.
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value(this: HTMLElement) {
      return { x: num(this, "l") + 300, y: num(this, "t") + 300, left: num(this, "l") + 300, top: num(this, "t") + 300, width: num(this, "w"), height: num(this, "h"), right: 0, bottom: 0, toJSON: () => ({}) };
    },
  });
});

afterEach(() => {
  for (const p of PROPS) {
    const d = originales.get(p);
    if (d) Object.defineProperty(HTMLElement.prototype, p, d);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[p];
  }
  for (const [k, d] of [["animate", animOriginal], ["getAnimations", getAnimOriginal], ["getBoundingClientRect", rectOriginal]] as const) {
    if (d) Object.defineProperty(HTMLElement.prototype, k, d);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[k];
  }
  document.body.replaceChildren();
});

function escenario(bloques: { clave: string; l: number; t: number; w: number; h: number }[]): HTMLElement {
  const raiz = document.createElement("div");
  for (const b of bloques) {
    const el = document.createElement("div");
    el.dataset.escClave = b.clave;
    Object.assign(el.dataset, { l: String(b.l), t: String(b.t), w: String(b.w), h: String(b.h) });
    raiz.appendChild(el);
  }
  document.body.appendChild(raiz);
  return raiz;
}

describe("vuelo medido por layout", () => {
  it("la caja se suma por la cadena de offsetParent hasta el escenario", () => {
    const raiz = escenario([{ clave: "u~a", l: 10, t: 20, w: 100, h: 50 }]);
    const hijo = document.createElement("span");
    Object.assign(hijo.dataset, { l: "5", t: "7", w: "30", h: "10" });
    raiz.firstElementChild?.appendChild(hijo);
    expect(cajaDeLayout(hijo, raiz)).toEqual({ x: 15, y: 27, w: 30, h: 10 });
  });

  it("un bloque que sigue y cambia de lugar vuela de su caja anterior a la nueva, animando su caja", () => {
    const raiz = escenario([{ clave: "u~a", l: 600, t: 200, w: 500, h: 400 }]);
    const ajuste = vi.fn();
    const despues = volar({ raiz, antes: new Map([["u~a", { x: 100, y: 200, w: 900, h: 400 }]]), llegada: "viaje", porPartes: false, entradaDe: () => [0, 28], antesDeAnimar: ajuste });
    expect(ajuste).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledTimes(1);
    const [cuadros, opciones] = animate.mock.calls[0] as [Keyframe[], KeyframeAnimationOptions];
    expect(cuadros[0]).toMatchObject({ left: "100px", width: "900px" });
    expect(cuadros[1]).toMatchObject({ left: "600px", width: "500px" });
    expect(opciones.duration).toBe(DURACION_DE_VUELO_MS);
    expect(despues.get("u~a")).toEqual({ x: 600, y: 200, w: 500, h: 400 });
  });

  it("una caja corrida solo por un transform (su layout no cambió) no produce animación", () => {
    const raiz = escenario([{ clave: "u~a", l: 100, t: 200, w: 900, h: 400 }]);
    volar({ raiz, antes: new Map([["u~a", { x: 100, y: 200, w: 900, h: 400 }]]), llegada: "viaje", porPartes: false, entradaDe: () => [0, 28] });
    expect(animate).not.toHaveBeenCalled();
  });

  it("lo que entra llega desde su lado; por partes, escalonado 60 ms", () => {
    const raiz = escenario([
      { clave: "u~a", l: 72, t: 196, w: 500, h: 400 },
      { clave: "u~b", l: 620, t: 196, w: 500, h: 400 },
    ]);
    volar({ raiz, antes: new Map(), llegada: "viaje", porPartes: true, entradaDe: (c) => (c === "u~b" ? [72, 0] : [0, 28]) });
    expect(animate).toHaveBeenCalledTimes(2);
    const [c0, o0] = animate.mock.calls[0] as [Keyframe[], KeyframeAnimationOptions];
    const [c1, o1] = animate.mock.calls[1] as [Keyframe[], KeyframeAnimationOptions];
    expect(c0[0]).toMatchObject({ opacity: 0, transform: "translate(0px, 28px)" });
    expect(c1[0]).toMatchObject({ transform: "translate(72px, 0px)" });
    expect(o0.delay).toBe(RETRASO_DE_ENTRADA_MS);
    expect(o1.delay).toBe(RETRASO_DE_ENTRADA_MS + ESCALON_POR_PARTES_MS);
  });

  it("en un fundido, con el mismo estado o sin escena anterior, nada vuela", () => {
    for (const llegada of ["fundido", "estado", "corte"] as const) {
      const raiz = escenario([{ clave: "u~a", l: 600, t: 200, w: 500, h: 400 }]);
      volar({ raiz, antes: new Map([["u~a", { x: 100, y: 200, w: 900, h: 400 }]]), llegada, porPartes: false, entradaDe: () => [0, 28] });
      raiz.remove();
    }
    expect(animate).not.toHaveBeenCalled();
  });

  it("un bloque a medio vuelo sale desde donde va (su layout en ese instante) y su vuelo anterior se cancela", () => {
    const raiz = escenario([{ clave: "u~a", l: 350, t: 200, w: 700, h: 400 }]);
    const anterior = { cancel: vi.fn(), playState: "running" };
    const el = raiz.firstElementChild as HTMLElement;
    Object.defineProperty(el, "getAnimations", { configurable: true, value: () => [anterior] });
    // El ajuste corre ya sin el vuelo: la caja final es la del estilo nuevo.
    const ajuste = () => Object.assign(el.dataset, { l: "72", w: "1136" });
    volar({ raiz, antes: new Map([["u~a", { x: 600, y: 200, w: 500, h: 400 }]]), llegada: "viaje", porPartes: false, entradaDe: () => [0, 28], antesDeAnimar: ajuste });
    expect(anterior.cancel).toHaveBeenCalled();
    const [cuadros] = animate.mock.calls[0] as [Keyframe[]];
    expect(cuadros[0]).toMatchObject({ left: "350px", width: "700px" });
    expect(cuadros[1]).toMatchObject({ left: "72px", width: "1136px" });
  });
});

describe("ritmo del recorrido", () => {
  it("una curva y una duración para el vuelo, las entradas y el fundido: la del prototipo, 520 ms y 60 ms entre piezas", () => {
    expect(CURVA_DE_VUELO).toBe("cubic-bezier(0.2, 0, 0, 1)");
    expect(DURACION_DE_VUELO_MS).toBe(520);
    expect(DURACION_DE_FUNDIDO_MS).toBe(520);
    expect(ESCALON_POR_PARTES_MS).toBe(60);
    // Lo que sale ya no se ve cuando el vuelo pasa por su lugar (a los 90 ms el vuelo lleva el 44 %).
    expect(DURACION_DE_SALIDA_DEL_TEXTO_MS).toBeLessThanOrEqual(100);
    expect(DURACION_DE_SALIDA_MS).toBeGreaterThan(RETRASO_DE_ENTRADA_MS);
  });

  it("el vuelo arranca en el instante del disparo: lo que tardó el dibujo se adelanta, con tope", () => {
    expect(adelantoDelDisparo(37.4)).toBe(37);
    expect(adelantoDelDisparo(-5)).toBe(0);
    expect(adelantoDelDisparo(400)).toBe(TOPE_DEL_ADELANTO_MS);
    expect(adelantoDelDisparo(Number.NaN)).toBe(0);
    const raiz = escenario([{ clave: "u~a", l: 600, t: 200, w: 500, h: 400 }]);
    const creada: { cancel: () => void; playState: string; startTime: number | null } = { cancel: vi.fn(), playState: "running", startTime: null };
    animate.mockImplementation(() => creada);
    const disparo = performance.now() - 40;
    volar({ raiz, antes: new Map([["u~a", { x: 100, y: 200, w: 900, h: 400 }]]), llegada: "viaje", porPartes: false, entradaDe: () => [0, 28], disparo });
    // Arranca como si hubiera empezado en el disparo (redondeo de 1 ms).
    expect(Math.abs((creada.startTime ?? 0) - disparo)).toBeLessThanOrEqual(1.5);
    creada.startTime = null;
    volar({ raiz, antes: new Map([["u~a", { x: 100, y: 200, w: 900, h: 400 }]]), llegada: "viaje", porPartes: false, entradaDe: () => [0, 28], disparo: performance.now() - 900 });
    // Con un dibujo muy lento no se salta a medio camino: el adelanto tiene tope.
    expect(performance.now() - (creada.startTime ?? 0)).toBeLessThanOrEqual(TOPE_DEL_ADELANTO_MS + 5);
  });
});

describe("lo que entra no se monta sobre lo que vuela", () => {
  const sale = { desde: { x: 0, y: 0, w: 1000, h: 400 }, hasta: { x: 0, y: 0, w: 480, h: 400 } };
  it("espera a que el bloque que se achica deje libre su lugar, con la curva del recorrido", () => {
    const lugar = { x: 520, y: 0, w: 480, h: 400 };
    const espera = retrasoPorCruce(lugar, new Map([["u~a", sale]]));
    // A 0.35 del tiempo la curva lleva el 77 %: el bloque mide 600 y todavía pisa; libre poco después.
    expect(espera).toBeGreaterThan(RETRASO_DE_ENTRADA_MS);
    expect(espera).toBeLessThanOrEqual(Math.round(0.6 * DURACION_DE_VUELO_MS));
    expect(retrasoPorCruce({ x: 0, y: 500, w: 480, h: 100 }, new Map([["u~a", sale]]))).toBe(0);
  });

  it("en el vuelo, la entrada toma la espera mayor entre la suya y la del cruce", () => {
    const raiz = escenario([
      { clave: "u~a", l: 0, t: 0, w: 480, h: 400 },
      { clave: "u~b", l: 520, t: 0, w: 480, h: 400 },
    ]);
    volar({ raiz, antes: new Map([["u~a", sale.desde]]), llegada: "viaje", porPartes: false, entradaDe: () => [72, 0] });
    const entra = animate.mock.calls.map((c) => c[1] as KeyframeAnimationOptions).find((o) => o.delay !== undefined);
    expect(entra?.delay).toBe(retrasoPorCruce({ x: 520, y: 0, w: 480, h: 400 }, new Map([["u~a", { desde: sale.desde, hasta: { x: 0, y: 0, w: 480, h: 400 } }]])));
    expect(entra?.delay).toBeGreaterThan(RETRASO_DE_ENTRADA_MS);
  });
});

describe("la entrada no pasa por el pie", () => {
  it("el desplazamiento desde abajo se acorta para arrancar dentro de la zona; los laterales no cambian", () => {
    expect(entradaDentroDeLaZona([0, 56], { x: 0, y: 400, w: 500, h: 220 }, 640)).toEqual([0, 20]);
    expect(entradaDentroDeLaZona([0, 56], { x: 0, y: 200, w: 500, h: 220 }, 640)).toEqual([0, 56]);
    expect(entradaDentroDeLaZona([0, 56], { x: 0, y: 420, w: 500, h: 220 }, 640)).toEqual([0, 0]);
    expect(entradaDentroDeLaZona([72, 0], { x: 0, y: 420, w: 500, h: 220 }, 640)).toEqual([72, 0]);
  });
});

describe("los textos del que vuela no se montan sobre lo que sale", () => {
  // De dos gráficos a uno solo: la dona crece de la mitad izquierda a la zona entera y las barras de la derecha salen.
  const dona = { desde: { x: 72, y: 196, w: 520, h: 400 }, hasta: { x: 72, y: 196, w: 1136, h: 400 } };
  const barras = { x: 640, y: 196, w: 520, h: 400 };

  it("pasa sobre el lugar de las barras que salen; una ficha de la repisa o un lugar lejano, no", () => {
    expect(pasanSobreLoQueSale(new Map([["u~dona", dona]]), [barras])).toEqual(new Set(["u~dona"]));
    expect(pasanSobreLoQueSale(new Map([["u~dona", dona]]), [])).toEqual(new Set());
    expect(pasanSobreLoQueSale(new Map([["u~dona", { desde: dona.desde, hasta: dona.desde }]]), [barras])).toEqual(new Set());
  });

  it("los textos son los que escriben su texto, sin repetir uno dentro de otro; las marcas no", () => {
    const raiz = document.createElement("div");
    raiz.innerHTML = '<ul><li><i></i><span class="rot">Hombre</span><b>49.9 %</b></li></ul><svg><circle></circle></svg><p>Base: <b>1,283</b></p>';
    const t = textosDe(raiz).map((e) => e.className || e.tagName);
    expect(t).toEqual(["rot", "B", "P"]);
  });

  it("al volar, los textos de la dona se funden y las barras que salen no tienen texto encima", () => {
    const raiz = escenario([{ clave: "u~dona", l: 72, t: 196, w: 1136, h: 400 }]);
    const ley = document.createElement("span");
    ley.textContent = "Hombre";
    raiz.firstElementChild?.appendChild(ley);
    volar({ raiz, antes: new Map([["u~dona", dona.desde], ["u~barras", barras]]), llegada: "viaje", porPartes: false, entradaDe: () => [0, 28] });
    // El vuelo de la caja y el fundido de su texto.
    expect(animate).toHaveBeenCalledTimes(2);
    const [cuadros] = animate.mock.calls[1] as [Keyframe[]];
    expect(cuadros.map((c) => c.opacity)).toEqual([1, 0, 0, 1]);
    // Se va enseguida: desde el primer cuadro el texto que llega quedaba sobre lo que sale.
    expect(cuadros[1].offset).toBeLessThanOrEqual(0.1);
  });
});
