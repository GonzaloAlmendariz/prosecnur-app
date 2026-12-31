// @vitest-environment happy-dom
/**
 * Reglas del ajuste de una escena (paridad con el prototipo, 2026-11-24):
 * - D4: un bloque cuyas cifras llegan después de su ajuste quedaba con la escala de su señal de carga y, centrado en su
 *   lugar, pisaba el titular y el pie. La escena se vuelve a ajustar cuando terminan los movimientos, nunca en medio.
 * - Cuerpo de las barras: lo que sobra al bloque lo toma el paso de fila (barra y aire con tope), no un aire sin fin.
 * - R20: un rótulo largo baja primero la letra, después pasa a tres líneas y solo al final se corta, por palabra entera;
 *   la nota "y N más" tampoco termina a media palabra.
 * - Los gráficos de una fila arrancan arriba y bajan juntos algo por encima del centro.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ajustarBloque, ajustarBloquesDeEscena, CENTRO, crecerElCuerpo, cualesQueCaben, desbordaSuLugar, filasDeLugares, PASO_DE_PARTIDA, PASO_MAXIMO, vigilarDesbordes } from "./ajuste";

const caja = (w: number, h: number, top = 0) => ({ x: 0, y: top, left: 0, top, right: w, bottom: top + h, width: w, height: h, toJSON: () => ({}) }) as DOMRect;
const zoomDe = (slot: HTMLElement) => Number(slot.querySelector<HTMLElement>(".tb-lam-bloque")?.style.getPropertyValue("--lam-zoom")) || 1;

/** Un bloque de escena con un lugar de 400 de alto y un dibujo que mide `alto(zoom)`. */
function bloque(alto: (zoom: number, slot: HTMLElement) => number, conBarras = false): HTMLElement {
  const slot = document.createElement("div");
  slot.className = "tb-esc-bloque";
  slot.dataset.zoomMax = "2";
  slot.dataset.zoomMin = "1";
  slot.dataset.escClave = "u~b1";
  slot.innerHTML = `<div class="tb-lam-bloque" data-tipo="tabla"><article class="tb-bloque">${conBarras ? '<div class="tb-barras"></div>' : ""}</article></div>`;
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque") as HTMLElement;
  const articulo = slot.querySelector<HTMLElement>(".tb-bloque") as HTMLElement;
  lugar.getBoundingClientRect = () => caja(600, 400);
  articulo.getBoundingClientRect = () => caja(500, alto(zoomDe(slot), slot));
  return slot;
}

const raizCon = (...slots: HTMLElement[]): HTMLElement => {
  const raiz = document.createElement("div");
  raiz.className = "tb-esc";
  const capa = document.createElement("div");
  capa.className = "tb-esc-bloques";
  for (const s of slots) capa.appendChild(s);
  raiz.appendChild(capa);
  document.body.appendChild(raiz);
  return raiz;
};

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => window.setTimeout(() => cb(0), 0));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => window.clearTimeout(id));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const esperar = () => new Promise((r) => window.setTimeout(r, 5));

describe("D4: un bloque cuyas cifras llegan después de su ajuste", () => {
  it("se vuelve a ajustar al terminar el vuelo, y no durante", async () => {
    // Antes de sus cifras el bloque es su señal de carga: 100 por punto de escala. Con ellas, 300.
    let cifras = false;
    const slot = bloque((z) => (cifras ? 300 : 100) * z);
    const raiz = raizCon(slot);
    ajustarBloquesDeEscena(raiz);
    expect(zoomDe(slot)).toBe(2);
    // Llegan las cifras en pleno vuelo; el efecto que debía reajustar ya corrió (la carrera de D4).
    cifras = true;
    expect(desbordaSuLugar(slot), "rojo de partida: el bloque pide más que su lugar").toBe(true);
    let terminar: () => void = () => undefined;
    const vuelo = {
      playState: "running",
      effect: { getComputedTiming: () => ({ endTime: 640 }) },
      finished: new Promise<void>((r) => {
        terminar = r;
      }),
    } as unknown as Animation;
    let volando = true;
    slot.getAnimations = () => (volando ? [vuelo] : []);
    const ajustar = vi.fn(() => ajustarBloquesDeEscena(raiz));
    const dejar = vigilarDesbordes(raiz, ajustar);
    await esperar();
    // En pleno movimiento no se mide.
    expect(ajustar).not.toHaveBeenCalled();
    expect(zoomDe(slot)).toBe(2);
    volando = false;
    terminar();
    await esperar();
    await esperar();
    expect(ajustar).toHaveBeenCalledTimes(1);
    expect(zoomDe(slot)).toBeLessThanOrEqual(400 / 300);
    expect(desbordaSuLugar(slot)).toBe(false);
    dejar();
  });

  it("una fila que todavía entra no le quita letra al gráfico: se mide con la entrada terminada y sigue su camino", () => {
    // Mientras entra, su desplazamiento suma al alto que pide el bloque y ninguna escala cabía (sala abierta en su escena).
    const entrada = { playState: "running", currentTime: 100 as number | null, effect: { getComputedTiming: () => ({ endTime: 600 }) } };
    const enCamino = () => (entrada.currentTime ?? 0) < 599;
    const slot = bloque((z) => 100 * z + (enCamino() ? 1000 : 0));
    raizCon(slot);
    slot.getAnimations = () => [entrada as unknown as Animation];
    ajustarBloque(slot);
    expect(zoomDe(slot)).toBe(2);
    expect(entrada.currentTime).toBe(100);
  });

  it("sin movimiento en curso y sin desborde no vuelve a ajustar", async () => {
    const slot = bloque((z) => 100 * z);
    const raiz = raizCon(slot);
    ajustarBloquesDeEscena(raiz);
    const ajustar = vi.fn();
    const dejar = vigilarDesbordes(raiz, ajustar);
    await esperar();
    expect(ajustar).not.toHaveBeenCalled();
    dejar();
  });

  it("un bloque que toma su caja entera no cuenta como desborde", () => {
    const slot = bloque(() => 900);
    slot.dataset.ajuste = "lleno";
    expect(desbordaSuLugar(slot)).toBe(false);
  });
});

describe("cuerpo de las barras", () => {
  it("lo que sobra lo toma el paso de fila hasta su tope; no crece si no hay barras", () => {
    const slot = document.createElement("div");
    slot.innerHTML = '<div class="tb-barras"></div>';
    let alto = 200;
    const paso = crecerElCuerpo(
      slot,
      () => alto <= 400,
      () => {
        // Cada escalón del paso suma 30 de alto.
        alto = 200 + Math.round(((parseFloat(slot.style.getPropertyValue("--esc-paso")) || PASO_DE_PARTIDA) - PASO_DE_PARTIDA) * 300);
        return 1 - alto / 400;
      },
    );
    expect(paso).toBeGreaterThan(PASO_DE_PARTIDA);
    expect(paso).toBeLessThanOrEqual(PASO_MAXIMO);
    expect(slot.style.getPropertyValue("--esc-paso")).toBe(`${paso}em`);
    const sinBarras = document.createElement("div");
    expect(crecerElCuerpo(sinBarras, () => true, () => 0.9)).toBe(PASO_DE_PARTIDA);
    expect(sinBarras.style.getPropertyValue("--esc-paso")).toBe("");
  });

  it("una sola definición: la escena y el foco usan la proporción de la página; ninguna pista con alto fijo", () => {
    const aqui = path.dirname(fileURLToPath(import.meta.url));
    const sinComentarios = (f: string) => readFileSync(path.join(aqui, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const bloques = sinComentarios("../bloques/bloques.css");
    const escena = sinComentarios("escenario.css");
    const foco = sinComentarios("foco.css");
    expect(bloques).toMatch(/--tb-barra-grosor-proporcion: 0\.42;/);
    expect(bloques).toMatch(/--tb-barra-grosor: clamp\(var\(--tb-barra-grosor-min\), calc\(var\(--tb-paso\) \* var\(--tb-barra-grosor-proporcion\)\), var\(--tb-barra-grosor-max\)\);/);
    expect(escena).toMatch(/\.tb-esc \.tb-barras \{[^}]*--tb-barra-grosor: clamp\([^;]*var\(--tb-barra-grosor-proporcion/);
    for (const hoja of [escena, foco]) {
      for (const regla of hoja.match(/[^{}]*tb-barra-pista[^{}]*\{[^}]*\}/g) ?? []) expect(regla, regla).not.toMatch(/\bheight:/);
    }
    expect(foco).not.toMatch(/--foco-pista/);
  });
});

describe("R20: rótulos largos en una lámina", () => {
  /** Un bloque con un rótulo de fila que se corta según su escala y sus líneas. */
  function conRotulo(cortado: (zoom: number, lineas: number) => boolean): HTMLElement {
    const slot = bloque((z) => 150 * z);
    const articulo = slot.querySelector<HTMLElement>(".tb-bloque") as HTMLElement;
    articulo.innerHTML = '<span class="tb-barra-rot">Un rótulo largo de una opción</span>';
    const rot = articulo.querySelector<HTMLElement>(".tb-barra-rot") as HTMLElement;
    Object.defineProperty(rot, "clientHeight", { configurable: true, get: () => 40 });
    Object.defineProperty(rot, "scrollHeight", { configurable: true, get: () => (cortado(zoomDe(slot), Number(slot.dataset.lineas) || 2) ? 60 : 40) });
    document.body.appendChild(slot);
    return slot;
  }

  it("primero baja la letra con el rótulo en dos líneas", () => {
    const slot = conRotulo((z) => z > 1.7);
    expect(ajustarBloque(slot)?.zoom).toBe(1.7);
    expect(slot.dataset.lineas).toBe("2");
  });

  it("la letra cede hasta el 80 % de la mayor; si para dos líneas tiene que bajar más, prueba tres con la letra mayor", () => {
    const slot = conRotulo((z, l) => (l === 2 ? z > 1.5 : z > 1.9));
    expect(ajustarBloque(slot)?.zoom).toBe(1.9);
    expect(slot.dataset.lineas).toBe("3");
  });

  it("si ni con la letra menor entra en dos líneas, pasa a tres con la letra mayor que entre", () => {
    const slot = conRotulo((z, l) => l === 2 || z > 1.8);
    expect(ajustarBloque(slot)?.zoom).toBe(1.8);
    expect(slot.dataset.lineas).toBe("3");
  });

  it("si tampoco entra en tres, el bloque entra igual y el rótulo queda para el corte por palabra", () => {
    const slot = conRotulo(() => true);
    expect(ajustarBloque(slot)?.zoom).toBe(2);
    expect(slot.dataset.lineas).toBe("3");
  });

  it('la nota "y N más" corta sus nombres por palabra entera, nunca a media palabra', () => {
    const cuerpo = document.createElement("div");
    Object.defineProperty(cuerpo, "clientWidth", { configurable: true, get: () => 300 });
    const desc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollWidth");
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
      configurable: true,
      get(this: HTMLElement) {
        return this.classList.contains("tb-quedan-medida") ? (this.textContent ?? "").length * 7 : 0;
      },
    });
    try {
      const nombres = ["Religiosa", "Política nacional", "Entretenimiento (videojuegos, juegos de mesa, etc.)", "Otra"];
      const cuales = cualesQueCaben(cuerpo, 4, nombres);
      expect(cuales.startsWith(": Religiosa")).toBe(true);
      expect(cuales.endsWith("…")).toBe(true);
      expect(`y 4 más${cuales}`.length * 7).toBeLessThanOrEqual(300);
      const enteras = new Set(nombres.join(", ").split(/\s+/));
      const puestas = cuales.slice(2, -1).split(/\s+/);
      // Cada palabra puesta es entera (la última puede perder su coma o su paréntesis de cierre).
      for (const p of puestas) expect([...enteras].some((e) => e === p || e.replace(/[,;:.)]+$/, "") === p)).toBe(true);
      // Con sitio de sobra van todos, enteros.
      Object.defineProperty(cuerpo, "clientWidth", { configurable: true, get: () => 2000 });
      expect(cualesQueCaben(cuerpo, 4, nombres)).toBe(`: ${nombres.join(", ")}`);
      expect(cuerpo.querySelector(".tb-quedan-medida")).toBeNull();
    } finally {
      if (desc) Object.defineProperty(HTMLElement.prototype, "scrollWidth", desc);
    }
  });
});

describe("gráficos de una fila", () => {
  it("se agrupan por lugar igual y bajan juntos algo por encima del centro", () => {
    const lugar = (top: number, h: number, w: number) => {
      const s = bloque((z) => 100 * z);
      Object.defineProperty(s, "offsetTop", { configurable: true, get: () => top });
      Object.defineProperty(s, "offsetHeight", { configurable: true, get: () => h });
      Object.defineProperty(s, "offsetWidth", { configurable: true, get: () => w });
      s.getBoundingClientRect = () => caja(w, h, top);
      return s;
    };
    const a = lugar(196, 436, 544);
    const b = lugar(196, 436, 544);
    const c = lugar(196, 205, 400);
    expect(filasDeLugares([a, b, c]).map((f) => f.length)).toEqual([2, 1]);
    const raiz = raizCon(a, b);
    raiz.dataset.composicion = "dos-lado";
    ajustarBloquesDeEscena(raiz);
    expect(a.hasAttribute("data-arriba")).toBe(true);
    // El dibujo mide 200 a escala 2 en un lugar de 400: sobran 200 y arriba va el 40 %.
    expect(a.style.getPropertyValue("--esc-desfase")).toBe(`${Math.round(200 * CENTRO)}px`);
    expect(b.style.getPropertyValue("--esc-desfase")).toBe(a.style.getPropertyValue("--esc-desfase"));
  });

  it("la vista general de la página no alinea arriba", () => {
    const s = bloque((z) => 100 * z);
    const raiz = raizCon(s);
    raiz.dataset.composicion = "pagina";
    ajustarBloquesDeEscena(raiz);
    expect(s.hasAttribute("data-arriba")).toBe(false);
  });
});
