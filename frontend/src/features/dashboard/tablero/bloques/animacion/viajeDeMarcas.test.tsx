// @vitest-environment happy-dom
/**
 * El valor anterior viaja al nuevo (recorridos, inventario 2.5 a 2.8; plan, fila 4 y propuesta 10): al cambiar el
 * filtro, la dona, los tramos apilados, el mapa y el pictograma pasan del valor anterior al nuevo con el mismo ritmo de
 * la barra (en Presentar, el del recorrido), emparejados por el código de su opción o de su área, nunca por posición.
 * En Presentar, la barra deja su valor anterior como una raya fina con "Antes" en la leyenda. Con movimiento reducido
 * nada se mueve.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import type { GeoDelTablero } from "../../modelo/geo";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Bloque, Resultado } from "../../modelo/tipos";
import { PiezasDeTexto, retardosDelPictograma, type CifraConCarga } from "../../escenas/CapaDePresentacion";
import { DURACION_DEL_RECORRIDO_MS } from "../../escenas/movimientoDelRecorrido";
import { Barras, largosAnteriores, ROTULO_ANTES } from "../Barras";
import { arcosDelCuadro, claveDeViaje, Dona } from "../Dona";
import { llamadasDeLaDona, PASO_DE_LLAMADA } from "../llamadasDeLaDona";
import { Mapa } from "../Mapa";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "../pruebaDeBloques";
import { TramosApilados, type Tramo } from "../TramosApilados";
import { ordenDelViaje, puntosDeLaCurva, valoresDelViaje } from "./viaje";

let host: HTMLDivElement;
let root: Root;
let reloj = 0;
let cuadros: FrameRequestCallback[] = [];
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  reloj = 0;
  cuadros = [];
  vi.spyOn(performance, "now").mockImplementation(() => reloj);
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => {
    cuadros.push(f);
    return cuadros.length;
  });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Avanza el reloj y corre los cuadros pedidos. */
const avanzar = (ms: number) =>
  act(() => {
    reloj += ms;
    const pendientes = cuadros;
    cuadros = [];
    for (const f of pendientes) f(reloj);
  });

const ctx = (reducido = false): ContextoDeBloque => ({ ...contextoDePrueba(), movimientoReducido: reducido });
const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado, contexto: ContextoDeBloque) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={null} />));
const hoja = (nombre: string) => readFileSync(resolve(__dirname, nombre), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// --- Dona ------------------------------------------------------------------------------------------------------------

const bDona = bloqueDePrueba("dona", { variables: ["P1"] }, { titulo: "Vivienda" });
const donaAntes = resultadoDePrueba("frecuencia", 600, [
  ["1", "Propia", 0.4, 240, "publicable"],
  ["2", "Alquilada", 0.35, 210, "publicable"],
  ["3", "Prestada", 0.25, 150, "publicable"],
]);
// Con el filtro, "Alquilada" no tiene casos y "Propia" sube: cada arco va de su largo al nuevo por su código.
const donaDespues = resultadoDePrueba("frecuencia", 200, [
  ["1", "Propia", 0.7, 140, "publicable"],
  ["2", "Alquilada", 0, 0, "publicable"],
  ["3", "Prestada", 0.3, 60, "publicable"],
]);
const largoDe = (codigo: string) => {
  const el = host.querySelector(`.tb-dona-arco[data-clave="c:${codigo}"]`);
  return el ? Number((el.getAttribute("stroke-dasharray") ?? "0").split(" ")[0]) : null;
};

describe("dona del valor anterior al nuevo", () => {
  it("cada arco pasa por valores intermedios entre su largo anterior y el nuevo, y termina exacto", () => {
    pintar(Dona, bDona, donaAntes, ctx());
    expect(largoDe("1")).toBeCloseTo(40, 2);
    pintar(Dona, bDona, donaDespues, ctx());
    // Primer cuadro: todavía el reparto anterior, nunca el nuevo de golpe.
    expect(largoDe("1")).toBeCloseTo(40, 2);
    avanzar(DURACION_DEL_RECORRIDO_MS / 3);
    const medio = largoDe("1") ?? 0;
    expect(medio).toBeGreaterThan(40.5);
    expect(medio).toBeLessThan(69.5);
    // La que se queda sin casos se encoge en su sitio, sin desaparecer de golpe.
    expect(largoDe("2")).toBeGreaterThan(0);
    expect(largoDe("2")).toBeLessThan(35);
    avanzar(DURACION_DEL_RECORRIDO_MS);
    expect(largoDe("1")).toBeCloseTo(70, 2);
    expect(largoDe("3")).toBeCloseTo(30, 2);
    expect(largoDe("2")).toBeNull();
  });

  it("la cifra del centro cuenta con su arco y llega a la publicada", () => {
    pintar(Dona, bDona, donaAntes, ctx());
    pintar(Dona, bDona, donaDespues, ctx());
    avanzar(DURACION_DEL_RECORRIDO_MS / 3);
    const enMedio = Number.parseFloat(host.querySelector(".tb-dona-centro b")?.textContent ?? "0");
    expect(enMedio).toBeGreaterThan(40);
    expect(enMedio).toBeLessThan(70);
    avanzar(DURACION_DEL_RECORRIDO_MS);
    expect(Number.parseFloat(host.querySelector(".tb-dona-centro b")?.textContent ?? "0")).toBeCloseTo(70, 1);
  });

  it("con movimiento reducido salta al reparto nuevo, por el contexto o por la superficie", () => {
    pintar(Dona, bDona, donaAntes, ctx(true));
    pintar(Dona, bDona, donaDespues, ctx(true));
    expect(largoDe("1")).toBeCloseTo(70, 2);
    expect(cuadros).toHaveLength(0);
    act(() => root.unmount());
    root = createRoot(host);
    host.setAttribute("data-movimiento", "reducido");
    host.classList.add("tb-pagina");
    pintar(Dona, bDona, donaAntes, ctx());
    pintar(Dona, bDona, donaDespues, ctx());
    expect(largoDe("1")).toBeCloseTo(70, 2);
  });

  it("empareja por código: si las opciones llegan en otro orden, cada arco sigue a su opción", () => {
    const reordenada = resultadoDePrueba("frecuencia", 200, [
      ["3", "Prestada", 0.3, 60, "publicable"],
      ["1", "Propia", 0.7, 140, "publicable"],
    ]);
    pintar(Dona, bDona, donaAntes, ctx());
    pintar(Dona, bDona, reordenada, ctx());
    avanzar(DURACION_DEL_RECORRIDO_MS / 3);
    const propia = largoDe("1") ?? 0;
    expect(propia).toBeGreaterThan(40);
    expect(propia).toBeLessThan(70);
    expect(claveDeViaje({ clave: "x-0", celda: donaAntes.celdas[0] })).toBe("c:1");
  });

  it("las llamadas acompañan a su arco en cada cuadro sin pisarse, y cuáles llevan llamada se decide sobre el final", () => {
    const conocidos = new Map(
      [
        ["c:1", 40],
        ["c:2", 35],
        ["c:3", 25],
      ].map(([clave, largo]) => [clave as string, { clave: clave as string, celda: null, i: 0, tono: 0, desde: 0, largo: largo as number, reunidas: [] }]),
    );
    const orden = ordenDelViaje(["c:1", "c:2", "c:3"], ["c:1", "c:3"]);
    expect(orden).toEqual(["c:1", "c:2", "c:3"]);
    const finales = new Map([["c:1", 70], ["c:3", 30]]);
    for (const t of [0, 0.2, 0.5, 0.8, 1]) {
      const v = valoresDelViaje(new Map([["c:1", 40], ["c:2", 35], ["c:3", 25]]), finales, orden, t);
      const arcos = arcosDelCuadro(orden, v, conocidos);
      const llamadas = llamadasDeLaDona(arcos, (a) => (finales.get(a.clave) ?? 0) >= 3);
      expect(llamadas.map((l) => l.clave).sort()).toEqual(["c:1", "c:3"]);
      for (const lado of ["izq", "der"] as const) {
        const ys = llamadas.filter((l) => l.lado === lado).map((l) => l.y).sort((a, b) => a - b);
        for (let k = 1; k < ys.length; k += 1) expect(ys[k] - ys[k - 1]).toBeGreaterThanOrEqual(PASO_DE_LLAMADA - 1e-9);
      }
    }
  });
});

// --- Tramos apilados ------------------------------------------------------------------------------------------------

describe("tramos apilados del valor anterior al nuevo", () => {
  const tramos = (a: number, b: number): Tramo[] => [
    { clave: "1", proporcion: a, cifra: "A", claro: false, estilo: {}, titulo: null },
    { clave: "2", proporcion: b, cifra: "B", claro: false, estilo: {}, titulo: null },
  ];
  it("conservan sus nodos y el filo y la cifra viajan con el mismo ritmo del relleno", () => {
    act(() => root.render(<TramosApilados tramos={tramos(0.3, 0.7)} grupoQa="t" />));
    const capa = host.querySelector(".tb-tramo-capa");
    act(() => root.render(<TramosApilados tramos={tramos(0.6, 0.4)} grupoQa="t" />));
    expect(host.querySelector(".tb-tramo-capa")).toBe(capa);
    const animacion = hoja("animacion.css");
    expect(animacion).toMatch(/\.tb-barra-relleno\.tb-relleno-animado \{[^}]*transition: transform var\(--tb-mov-dur\) var\(--tb-mov-curva\)/);
    expect(animacion).toMatch(/\.tb-tramos > :is\(\.tb-tramo-filo, \.tb-tramo-cifra\) \{\s*transition: transform var\(--tb-mov-dur\) var\(--tb-mov-curva\)/);
    // La cifra que cabe al final aparece cuando el tramo llegó, no a medio camino.
    expect(animacion).toMatch(/\.tb-tramos > \.tb-tramo-cifra\[data-visible="si"\] \{\s*transition-delay: 0s, var\(--tb-mov-dur\);/);
  });
});

// --- Ritmo único ------------------------------------------------------------------------------------------------------

describe("un solo ritmo dentro de Presentar", () => {
  it("la escena toma la duración y la curva del recorrido; la página conserva las de la barra", () => {
    const animacion = hoja("animacion.css");
    expect(animacion).toMatch(/:root \{\s*--tb-mov-dur: var\(--motion-dur-slow, 420ms\);\s*--tb-mov-curva: var\(--motion-ease-in-out/);
    expect(animacion).toMatch(/\.tb-esc \{\s*--tb-mov-dur: var\(--motion-recorrido, 520ms\);\s*--tb-mov-curva: var\(--motion-ease-recorrido, cubic-bezier\(0\.2, 0, 0, 1\)\);/);
    expect(animacion).toMatch(/\.tb-mapa-area \{\s*transition: fill var\(--tb-mov-dur\) var\(--tb-mov-curva\)/);
    expect(animacion).toMatch(/\.tb-esc-picto-rejilla > i \{\s*transition: background-color calc\(var\(--tb-mov-dur\) \* 0\.4\) var\(--tb-mov-curva\)/);
    expect(puntosDeLaCurva("cubic-bezier(0.2, 0, 0, 1)")).toEqual([0.2, 0, 0, 1]);
    expect(puntosDeLaCurva(" cubic-bezier(0.77,0,0.175,1)")).toEqual([0.77, 0, 0.175, 1]);
  });

  it("con movimiento reducido ninguna de las piezas nuevas se mueve", () => {
    const animacion = hoja("animacion.css");
    for (const sel of [".tb-tramos > :is(.tb-tramo-filo, .tb-tramo-cifra)", ".tb-mapa-area", ".tb-esc-picto-rejilla > i"]) {
      const media = animacion.slice(animacion.indexOf("@media (prefers-reduced-motion: reduce)"));
      expect(media).toContain(sel);
    }
    expect(animacion).toMatch(/:is\(\.tb-pagina, \.tb-esc-marco\)\[data-movimiento="reducido"\] :is\(\.tb-relleno-animado, \.tb-tramo-filo, \.tb-tramo-cifra, \.tb-mapa-area, \.tb-esc-picto-rejilla > i\)/);
  });
});

// --- Mapa -------------------------------------------------------------------------------------------------------------

const cuadrado = (x: number, y: number) => [x, y, x + 0.05, y, x + 0.05, y + 0.05, x, y + 0.05];
const geo: GeoDelTablero = {
  nivel: "distrito",
  procedencia: null,
  vista: [-77.2, -12.2, -76.8, -11.9],
  areas: [
    { ubigeo: "150103", nombre: "ATE", estudio: true, codigo: "ate", contorno: "limite", centro: [-76.92, -12.02], anillos: [cuadrado(-76.95, -12.05)] },
    { ubigeo: "150135", nombre: "SAN MARTIN DE PORRES", estudio: true, codigo: "smp", contorno: "limite", centro: [-77.07, -11.97], anillos: [cuadrado(-77.1, -12.0)] },
    { ubigeo: "150132", nombre: "SAN JUAN DE LURIGANCHO", estudio: true, codigo: "sjl", contorno: "limite", centro: [-77.0, -11.95], anillos: [cuadrado(-77.02, -11.97)] },
  ],
  territorio: null,
  avisos: [],
};
const mapa = (valores: [string, string, number][]): Resultado => {
  const r = normalizarResultado({
    medida: "cruce", variables: ["C1"], cruce: "M5", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 640, avisos: [], celdas: [],
    territorio: {
      variable: "M5", nivel: "distrito", cifra: { tipo: "codigo", codigo: "1" },
      areas: valores.map(([codigo, ubigeo, valor]) => ({ codigo, etiqueta: codigo.toUpperCase(), ubigeo, valor, n: null, base: 210, estado: "publicable", base_pequena: false, centro: null })),
      sin_area: [],
    },
  });
  if (!r) throw new Error("vacío");
  return r;
};
const bMapa = bloqueDePrueba("mapa_resultado", { variables: ["C1"] }, { titulo: "Mensajes", codigo: "1" });

describe("mapa del valor anterior al nuevo", () => {
  it("cada área conserva su nodo con otro filtro: su color pasa del tono anterior al nuevo", () => {
    pintar(Mapa, bMapa, mapa([["ate", "150103", 0.2], ["smp", "150135", 0.5], ["sjl", "150132", 0.8]]), { ...ctx(), geo });
    const ate = host.querySelector('path[data-ancla="ate"]');
    const tonoAntes = (ate as SVGElement | null)?.style.getPropertyValue("--tb-mapa-tono");
    pintar(Mapa, bMapa, mapa([["ate", "150103", 0.9], ["smp", "150135", 0.5], ["sjl", "150132", 0.1]]), { ...ctx(), geo });
    const ateDespues = host.querySelector('path[data-ancla="ate"]');
    expect(ateDespues).toBe(ate);
    expect((ateDespues as SVGElement | null)?.style.getPropertyValue("--tb-mapa-tono")).not.toBe(tonoAntes);
  });

  it("la lista de áreas se reordena desplazando cada fila desde su lugar anterior, medido por layout", () => {
    const animadas: string[] = [];
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      const li = this.closest("li");
      return li ? [...(li.parentElement?.children ?? [])].indexOf(li) * 30 : 0;
    });
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
    // Solo los desplazamientos: la fila que baja lleva además su atenuado durante el cruce (`reordenAtenua.test.tsx`).
    (HTMLElement.prototype as unknown as { animate: unknown }).animate = function (this: HTMLElement, cuadros: Keyframe[]) {
      if (cuadros.some((c) => c.transform !== undefined)) animadas.push(this.getAttribute("data-ancla") ?? "");
      return {} as Animation;
    };
    pintar(Mapa, bMapa, mapa([["ate", "150103", 0.2], ["smp", "150135", 0.5], ["sjl", "150132", 0.8]]), { ...ctx(), geo });
    pintar(Mapa, bMapa, mapa([["ate", "150103", 0.9], ["smp", "150135", 0.5], ["sjl", "150132", 0.1]]), { ...ctx(), geo });
    expect(animadas.sort()).toEqual(["ate", "sjl"]);
    expect(rect).not.toHaveBeenCalled();
    delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
  });
});

// --- Pictograma -------------------------------------------------------------------------------------------------------

describe("pictograma del valor anterior al nuevo", () => {
  const bCifra = bloqueDePrueba("cifra", { variables: ["P1"] }, { titulo: "Acuerdo", codigo: "1" });
  const conValor = (v: number) => resultadoDePrueba("frecuencia", 400, [
    ["1", "De acuerdo", v, Math.round(400 * v), "publicable"],
    ["2", "En desacuerdo", 1 - v, Math.round(400 * (1 - v)), "publicable"],
  ]);
  const pintarPicto = (v: number) => {
    const cifra = {
      elemento: { id: "x_picto", tipo: "cifra", bloque: bCifra.id, lado: null, codigo: "1", item: null, vista: "pictograma", texto: "", lugar: "franja" },
      bloque: bCifra,
      carga: { estado: "listo", resultado: conValor(v) },
      contexto: ctx(),
    } as unknown as CifraConCarga;
    act(() => root.render(<PiezasDeTexto piezas={[{ tipo: "cifra", cifra }]} />));
  };
  it("los cuadros que cambian llevan su retardo en orden, del valor anterior al nuevo, y la cifra cuenta", () => {
    pintarPicto(0.3);
    const rejilla = host.querySelector(".tb-esc-picto-rejilla");
    pintarPicto(0.36);
    expect(host.querySelector(".tb-esc-picto-rejilla")).toBe(rejilla);
    const cuadrosDelPicto = [...host.querySelectorAll<HTMLElement>(".tb-esc-picto-rejilla > i")];
    expect(cuadrosDelPicto.filter((i) => i.classList.contains("is-lleno"))).toHaveLength(36);
    const conRetardo = cuadrosDelPicto.flatMap((i, k) => (i.style.getPropertyValue("--tb-picto-paso") ? [k] : []));
    // El primero que se enciende (30) no espera; del 31 al 35, cada uno un poco más.
    expect(conRetardo).toEqual([31, 32, 33, 34, 35]);
    const b = () => Number.parseFloat(host.querySelector(".tb-esc-picto figcaption b")?.textContent ?? "0");
    expect(b()).toBeCloseTo(30, 1);
    avanzar(DURACION_DEL_RECORRIDO_MS / 3);
    expect(b()).toBeGreaterThan(30);
    expect(b()).toBeLessThan(36);
    avanzar(DURACION_DEL_RECORRIDO_MS);
    expect(b()).toBeCloseTo(36, 1);
  });
  it("al apagarse, de mayor a menor", () => {
    const r = retardosDelPictograma(40, 37);
    expect([...r.keys()]).toEqual([39, 38, 37]);
    expect(r.get(39)).toBe(0);
    expect(r.get(37)).toBeCloseTo(0.6, 5);
  });
});

// --- La raya del valor anterior -----------------------------------------------------------------------------------------

describe("barra con su valor anterior en Presentar", () => {
  const bBarras = bloqueDePrueba("barras", { variables: ["P1"] }, { titulo: "Dónde lo vio" });
  const antes = resultadoDePrueba("frecuencia", 560, [
    ["1", "Televisión", 0.6, 336, "publicable"],
    ["2", "Internet", 0.3, 168, "publicable"],
    ["3", "Radio", 0.1, 56, "publicable"],
  ]);
  const despues = resultadoDePrueba("frecuencia", 200, [
    ["1", "Televisión", 0.2, 40, "publicable"],
    ["2", "Internet", 0.7, 140, "publicable"],
    ["3", "Radio", 0.1, 20, "publicable"],
  ]);
  it("solo las barras que cambiaron dejan la raya en su valor anterior, con la leyenda", () => {
    host.classList.add("tb-esc");
    pintar(Barras, bBarras, antes, ctx());
    expect(host.querySelector(".tb-barra-antes")).toBeNull();
    pintar(Barras, bBarras, despues, ctx());
    const rayas = [...host.querySelectorAll<HTMLElement>(".tb-barra-antes")];
    expect(rayas.map((r) => r.closest("li")?.getAttribute("data-ancla"))).toEqual(["1", "2"]);
    expect(rayas[0].style.left).toBe("60.00%");
    expect(host.querySelector(".tb-antes-ley")?.textContent).toBe(ROTULO_ANTES.total);
    // La cifra de una barra corta va después de la raya si la raya la cruzaría; lejos, queda junto a su barra.
    expect(host.querySelector<HTMLElement>('[data-ancla="1"]')?.style.getPropertyValue("--tb-extremo")).toBe("0.2000");
    // Distinta de la marca del total.
    expect(host.querySelector(".tb-barra-antes.tb-marca-total")).toBeNull();
  });
  it("la cifra no choca con una raya cercana, y tras otro filtro la leyenda lo dice", () => {
    host.classList.add("tb-esc");
    const cerca = resultadoDePrueba("frecuencia", 24, [["1", "Televisión", 0.5, 12, "publicable"], ["2", "Internet", 0.3, 7, "publicable"], ["3", "Radio", 0.04, 1, "publicable"]]);
    pintar(Barras, bBarras, { ...antes, corte: [{ variable: "s", codigo: "1" }] }, ctx());
    pintar(Barras, bBarras, cerca, ctx());
    expect(host.querySelector<HTMLElement>('[data-ancla="3"]')?.style.getPropertyValue("--tb-extremo")).toBe("0.1000");
    expect(host.querySelector(".tb-antes-ley")?.textContent).toBe(ROTULO_ANTES.filtro);
  });
  it("fuera de Presentar no hay raya", () => {
    pintar(Barras, bBarras, antes, ctx());
    pintar(Barras, bBarras, despues, ctx());
    expect(host.querySelector(".tb-barra-antes")).toBeNull();
    expect(host.querySelector(".tb-antes-ley")).toBeNull();
  });
  it("se empareja por código", () => {
    expect([...largosAnteriores(new Map([["c:1", 0.6], ["c:2", 0.3]]), [["c:2", 0.7], ["c:1", 0.6], ["c:3", 0.1]])]).toEqual([["c:2", 0.3]]);
  });
});
