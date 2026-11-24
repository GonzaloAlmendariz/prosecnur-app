// @vitest-environment happy-dom
/**
 * Cómo se reacomoda la escena con la tarjeta de diferencias abierta (diseño del menú de una opción): la columna toma el
 * 38 % de la zona a la derecha, los gráficos se recomponen en lo que queda (1: todo el ancho; 2: lado a lado; 3: uno
 * principal y dos secundarios; 4: dos por dos; la vista general se reduce) y la columna se alinea arriba con ellos.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatoPuntos } from "../modelo/formato";
import { alineacionDelLateral, ANCHO_DE_LA_TARJETA, franjaDeLosGraficos, vigilarLateral } from "./lateral";
import { composicionConLateral, dentroDe, repartir, repartirPagina, sePisan, ZONA, zonaConLateral } from "./reparto";

const claves = (n: number) => Array.from({ length: n }, (_, i) => `u~b${i}`);

describe("la escena con la tarjeta de diferencias", () => {
  it("la tarjeta toma el 38 % de la zona a la derecha (432 px de lámina) y los gráficos el resto, sin pisarse", () => {
    const { zona, lateral } = zonaConLateral(ANCHO_DE_LA_TARJETA);
    expect(lateral).toEqual({ x: ZONA.x + ZONA.w - 432, y: ZONA.y, w: 432, h: ZONA.h });
    expect(zona.x + zona.w).toBeLessThan((lateral?.x ?? 0) - 1);
    expect(zonaConLateral(0)).toEqual({ zona: ZONA, lateral: null });
  });

  it("recompone de 1 a 4 gráficos: todo el ancho, lado a lado, uno principal y dos, dos por dos", () => {
    expect(["uno-texto", "uno-ancho"].map((c) => composicionConLateral(c as "uno-texto"))).toEqual(["uno-ancho", "uno-ancho"]);
    expect(["dos-sobre", "dos-principal", "dos-lado"].map((c) => composicionConLateral(c as "dos-lado"))).toEqual(["dos-lado", "dos-lado", "dos-lado"]);
    expect(["tres-fila", "tres-principal"].map((c) => composicionConLateral(c as "tres-fila"))).toEqual(["tres-principal", "tres-principal"]);
    expect(["cuatro-principal", "cuatro-rejilla"].map((c) => composicionConLateral(c as "cuatro-rejilla"))).toEqual(["cuatro-rejilla", "cuatro-rejilla"]);
    expect(composicionConLateral("comparacion")).toBe("comparacion");
  });

  it("con un gráfico, toma todo el ancho que queda (sin columna de texto ni márgenes)", () => {
    const { zona, lateral } = zonaConLateral(ANCHO_DE_LA_TARJETA);
    const r = repartir({ composicion: "uno-texto", claves: claves(1), division: null, conFranja: false, lateral: ANCHO_DE_LA_TARJETA });
    expect(r.texto).toBeNull();
    expect(r.bloques[0]).toMatchObject({ x: zona.x, w: zona.w });
    expect(sePisan(r.bloques[0], lateral ?? ZONA)).toBe(false);
  });

  it("con 2, 3 y 4 gráficos ninguno sale de la zona que queda ni pisa la tarjeta ni a otro", () => {
    const { zona, lateral } = zonaConLateral(ANCHO_DE_LA_TARJETA);
    for (const [c, n] of [["dos-principal", 2], ["tres-fila", 3], ["cuatro-principal", 4]] as const) {
      const r = repartir({ composicion: c, claves: claves(n), division: null, conFranja: false, lateral: ANCHO_DE_LA_TARJETA });
      expect(r.bloques).toHaveLength(n);
      for (const b of r.bloques) {
        expect(dentroDe(b, zona)).toBe(true);
        expect(sePisan(b, lateral ?? ZONA)).toBe(false);
      }
      for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) expect(sePisan(r.bloques[i], r.bloques[j])).toBe(false);
    }
    // Dos por dos: dos columnas y dos filas.
    const cuatro = repartir({ composicion: "cuatro-principal", claves: claves(4), division: null, conFranja: false, lateral: ANCHO_DE_LA_TARJETA });
    expect(new Set(cuatro.bloques.map((b) => b.x)).size).toBe(2);
    expect(new Set(cuatro.bloques.map((b) => b.y)).size).toBe(2);
  });

  it("la vista general de la página se reduce hasta caber en lo que queda", () => {
    const { zona } = zonaConLateral(ANCHO_DE_LA_TARJETA);
    const r = repartirPagina([{ clave: "a", posicion: { col: 0, fila: 0, ancho: 12, alto: 4 }, encendido: true }], zona);
    expect(r.bloques[0].x + r.bloques[0].w).toBeLessThanOrEqual(zona.x + zona.w);
  });

  it("alinea arriba la tarjeta y los gráficos, y el conjunto queda centrado en la zona", () => {
    // Tarjeta más alta que el gráfico (centrado en 300 a 460): el gráfico sube hasta el borde de la tarjeta.
    const alta = alineacionDelLateral(400, { arriba: 300, abajo: 460 });
    expect(alta.arriba).toBe(ZONA.y + (ZONA.h - 400) / 2);
    expect(300 + alta.desplazamiento).toBe(alta.arriba);
    // Tarjeta más baja: empieza donde empiezan los gráficos y ellos no se mueven.
    expect(alineacionDelLateral(150, { arriba: 260, abajo: 560 })).toEqual({ arriba: 260, desplazamiento: 0 });
    // Los gráficos nunca bajan.
    expect(alineacionDelLateral(100, { arriba: ZONA.y, abajo: ZONA.y + 200 }).desplazamiento).toBe(0);
  });

  it("los puntos frente al resto se escriben en entero, con signo y sin signo en cero", () => {
    expect(formatoPuntos(0.2512)).toBe("+25 pts");
    expect(formatoPuntos(-0.1395)).toBe("−14 pts");
    expect(formatoPuntos(0.003)).toBe("0 pts");
    expect(formatoPuntos(null)).toBe("");
  });
});

describe("la franja de los gráficos se mide sobre lo que dibuja cada bloque", () => {
  /** Un bloque encendido con su dibujo de `alto` px a `arriba` px, con o sin cabecera. */
  function escena(bloques: { arriba: number; alto: number; cab?: boolean; tenue?: boolean }[]): HTMLElement {
    const raiz = document.createElement("div");
    for (const b of bloques) {
      const slot = document.createElement("div");
      slot.className = "tb-esc-bloque";
      if (b.tenue) {
        // En la vista general, un bloque que la escena no lista es un lugar con su nombre: cuenta su caja.
        slot.setAttribute("data-tenue", "");
        Object.defineProperty(slot, "offsetTop", { get: () => b.arriba });
        Object.defineProperty(slot, "offsetHeight", { get: () => b.alto });
      }
      if (b.cab) {
        const cab = document.createElement("span");
        cab.className = "tb-esc-bloque-cab";
        Object.defineProperty(cab, "offsetTop", { get: () => b.arriba - 20 });
        Object.defineProperty(cab, "offsetHeight", { get: () => 20 });
        slot.append(cab);
      }
      const lam = document.createElement("div");
      lam.className = "tb-lam-bloque";
      const dibujo = document.createElement("article");
      Object.defineProperty(dibujo, "offsetTop", { get: () => b.arriba });
      Object.defineProperty(dibujo, "offsetHeight", { get: () => b.alto });
      lam.append(dibujo);
      slot.append(lam);
      raiz.append(slot);
    }
    return raiz;
  }

  it("sin cabecera, la franja es la del dibujo del bloque (antes salía vacía y la tarjeta se centraba)", () => {
    expect(franjaDeLosGraficos(escena([{ arriba: 40, alto: 300 }]))).toEqual({ arriba: 40, abajo: 340 });
  });

  it("con cabecera, empieza en la cabecera", () => {
    expect(franjaDeLosGraficos(escena([{ arriba: 60, alto: 200, cab: true }]))).toEqual({ arriba: 40, abajo: 260 });
  });

  it("en la vista general cuentan también los lugares atenuados: los encendidos no suben por encima de ellos", () => {
    expect(franjaDeLosGraficos(escena([{ arriba: 5, alto: 28, tenue: true }, { arriba: 60, alto: 130 }, { arriba: 400, alto: 36, tenue: true }]))).toEqual({ arriba: 5, abajo: 436 });
  });
});

describe("la alineación se repite cuando cambia el alto de la tarjeta o del dibujo de un gráfico", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("observa el contenido de la columna, el dibujo de cada gráfico encendido y cada lugar atenuado, y alinea al avisar", () => {
    const observados: Element[] = [];
    let avisar: () => void = () => undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(f: () => void) {
          avisar = f;
        }
        observe(el: Element) {
          observados.push(el);
        }
        disconnect() {}
      },
    );
    const raiz = document.createElement("div");
    raiz.innerHTML = '<div class="tb-esc-lateral"><article class="tb-tarj"></article></div><div class="tb-esc-bloque"><div class="tb-lam-bloque"><article class="dibujo"></article></div></div><div class="tb-esc-bloque" data-tenue=""><div class="tb-lam-bloque"><article class="tenue"></article></div></div>';
    const alinear = vi.fn();
    const dejar = vigilarLateral(raiz, alinear);
    expect(observados.map((e) => e.className)).toEqual(["tb-tarj", "dibujo", "tb-esc-bloque"]);
    avisar();
    expect(alinear).toHaveBeenCalledWith(raiz);
    dejar();
  });
});
