// @vitest-environment happy-dom
/**
 * Casos límite de la matriz de robustez (`arnes/`): 25 categorías, rótulos de 120 caracteres, muchas series y la
 * celda demasiado chica. happy-dom no calcula geometría: aquí se fija lo que cada bloque deja en el documento para
 * que la hoja lo acomode (el texto entero en `title`, el número de filas, la degradación declarada).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CATEGORIAS_DEL_ARNES, contextoDelArnes, piezaDelArnes, rotuloDelArnes, TIPOS_DEL_ARNES, type CasoDelArnes, type TipoDelArnes } from "../arnes/datosDelArnes";
import { celdaDe, TAMANOS, tipoDeCatalogo } from "../arnes/matriz";
import { CATALOGO } from "../modelo/catalogo";
import type { ModoDeVista } from "../modelo/contratoVista";
import { marcarLoQueNoCabe } from "../vista/Lamina";
import { TIPOS_CON_DIBUJO } from "./CuerpoDelBloque";
import { cifrasFinalesVisibles, pasoDeNombres } from "./Lineas";
import { componenteDe } from "./registro";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pintar(caso: Partial<CasoDelArnes> & { tipo: TipoDelArnes }, modo: ModoDeVista = "lector") {
  const pieza = piezaDelArnes({ categorias: 5, largo: "corto", series: 3, ...caso });
  const Componente = componenteDe(pieza.bloque.tipo);
  act(() => root.render(<Componente bloque={pieza.bloque} carga={{ estado: "listo", resultado: pieza.resultado }} contexto={contextoDelArnes(modo, pieza.contexto)} resaltado={null} />));
}
const todos = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)];
const LARGO = rotuloDelArnes(0, "largo");

describe("la matriz dibuja todos los tipos", () => {
  it("el rótulo largo de prueba mide unos 120 caracteres y termina en palabra entera", () => {
    expect(LARGO.length).toBeGreaterThanOrEqual(118);
    expect(LARGO.length).toBeLessThanOrEqual(120);
    expect(LARGO.endsWith("hogar")).toBe(true);
  });

  it.each(TIPOS_DEL_ARNES.flatMap((tipo) => CATEGORIAS_DEL_ARNES.map((n) => [tipo, n] as const)))("%s con %i categorías se dibuja con su contenido, no con un estado de espera o de falta", (tipo, n) => {
    pintar({ tipo, categorias: n, largo: "largo", series: 6 });
    expect(host.querySelector(".tb-bloque")).not.toBeNull();
    expect(host.querySelector(".tb-estado-espera, .tb-estado-error")).toBeNull();
    expect(todos(".tb-bloque-cuerpo > .tb-estado:not(.tb-bloque-chico)")).toHaveLength(0);
  });

  it("los tamaños de la matriz respetan los mínimos del catálogo", () => {
    for (const tipo of TIPOS_DEL_ARNES) {
      const e = CATALOGO[tipoDeCatalogo(tipo)];
      for (const t of TAMANOS) {
        const c = celdaDe(tipo, t);
        expect(c.ancho).toBeGreaterThanOrEqual(Math.min(e.minAncho, c.ancho === 12 ? 12 : e.minAncho));
        expect(c.ancho).toBeLessThanOrEqual(12);
        expect(c.alto).toBeGreaterThanOrEqual(e.minAlto);
      }
      expect(celdaDe(tipo, "minimo")).toEqual({ ancho: e.minAncho, alto: e.minAlto });
    }
  });
});

describe("25 categorías", () => {
  it.each(["barras", "multiple"] as const)("%s: una fila por categoría, y la lista dice cuántas son para fijar su ritmo", (tipo) => {
    pintar({ tipo, categorias: 25 });
    const lista = host.querySelector<HTMLElement>(".tb-barras");
    expect(todos(".tb-barra")).toHaveLength(25);
    expect(lista?.style.getPropertyValue("--tb-filas")).toBe("25");
    expect(lista?.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
  });

  it("ranking: muestra sus primeros puestos y la lista dice cuántas filas dibuja", () => {
    pintar({ tipo: "ranking", categorias: 25 });
    const filas = todos(".tb-barra").length;
    expect(filas).toBeGreaterThan(0);
    expect(filas).toBeLessThanOrEqual(25);
    expect(host.querySelector<HTMLElement>(".tb-barras")?.style.getPropertyValue("--tb-filas")).toBe(String(filas));
  });

  it("áreas ordenadas: una fila por área y su número de filas", () => {
    pintar({ tipo: "areas", categorias: 25 });
    expect(todos(".tb-barra")).toHaveLength(25);
    expect(host.querySelector<HTMLElement>(".tb-barras")?.style.getPropertyValue("--tb-filas")).toBe("25");
  });

  it("dona: la leyenda trae las 25 opciones y el dibujo va en su marco", () => {
    pintar({ tipo: "dona", categorias: 25 });
    // Las 25 opciones siguen en la lista; "Otras opciones" encabeza las que el dibujo reúne.
    expect(todos(".tb-dona-ley > li:not(.tb-dona-otras)")).toHaveLength(25);
    expect(todos(".tb-dona-ley > li.tb-dona-otras")).toHaveLength(1);
    expect(host.querySelector(".tb-dona-marco > .tb-dona-dibujo")).not.toBeNull();
  });

  it("radar: con más de 8 ejes cada eje lleva su número y el nombre queda en la lista", () => {
    pintar({ tipo: "radar", categorias: 25, largo: "largo" });
    expect(host.querySelector(".tb-radar")?.getAttribute("data-ejes")).toBe("numerados");
    expect(todos(".tb-radar-rot").map((e) => e.dataset.n)).toEqual(Array.from({ length: 25 }, (_, i) => String(i + 1)));
    expect(todos(".tb-radar-valores > li").map((e) => e.dataset.n)).toEqual(Array.from({ length: 25 }, (_, i) => String(i + 1)));
    expect(host.querySelector(".tb-radar-marco > .tb-radar-dibujo")).not.toBeNull();
    pintar({ tipo: "radar", categorias: 5 });
    expect(host.querySelector(".tb-radar")?.getAttribute("data-ejes")).toBe("nombrados");
  });

  it("líneas: con 25 categorías se nombra una de cada cinco en el eje", () => {
    expect([2, 8, 9, 14, 15, 20, 21, 25].map(pasoDeNombres)).toEqual([1, 1, 2, 2, 3, 3, 5, 5]);
    pintar({ tipo: "lineas", categorias: 25, series: 6 });
    expect(host.querySelector(".tb-lineas-x")?.getAttribute("data-paso")).toBe("5");
    expect(todos(".tb-lineas-x > span")).toHaveLength(25);
    expect(todos(".tb-lineas-x > span").every((e) => !!e.title)).toBe(true);
  });

  it("dispersión: con más de 12 puntos los nombres quedan en el detalle de cada punto", () => {
    pintar({ tipo: "dispersion", categorias: 25 });
    expect(host.querySelector(".tb-dispersion-plot")?.getAttribute("data-denso")).toBe("si");
    expect(todos(".tb-dispersion-punto").every((e) => !!e.title)).toBe(true);
    pintar({ tipo: "dispersion", categorias: 12 });
    expect(host.querySelector(".tb-dispersion-plot")?.hasAttribute("data-denso")).toBe(false);
  });
});

describe("rótulo de 120 caracteres", () => {
  it.each([
    ["barras", ".tb-barra-rot"],
    ["ranking", ".tb-barra-rot"],
    ["multiple", ".tb-barra-rot"],
    ["dona", ".tb-dona-ley-rot"],
    ["tabla", ".tb-tabla-rot"],
    ["cruce", ".tb-cruce-nombre"],
    ["comparar_bases", ".tb-agrupada-rot"],
    ["escala", ".tb-escala-rot"],
    ["mapa_calor", ".tb-calor-rot"],
    ["radar", ".tb-radar-valores > li > span"],
    ["areas", ".tb-barra-rot"],
    ["cifra", ".tb-cifra-rot"],
    ["fila_cifras", ".tb-cifra-rot"],
  ] as const)("%s deja el texto entero en title de %s", (tipo, selector) => {
    pintar({ tipo, categorias: 5, largo: "largo" });
    const rotulos = todos(selector);
    expect(rotulos.length).toBeGreaterThan(0);
    for (const r of rotulos) {
      expect(r.title.length).toBeGreaterThanOrEqual(100);
      expect(r.title).toContain((r.textContent ?? "").trim().slice(0, 100));
    }
  });

  it("las leyendas de series llevan el nombre entero en title", () => {
    pintar({ tipo: "lineas", categorias: 5, largo: "largo", series: 4 });
    expect(todos(".tb-escala-ley > li").map((e) => e.title.length >= 100)).toEqual([true, true, true, true]);
    pintar({ tipo: "cruce_agrupado", categorias: 5, largo: "largo", series: 3 });
    expect(todos(".tb-escala-ley > li").map((e) => e.title.length >= 100)).toEqual([true, true, true]);
    expect(todos(".tb-agrupada-rot").every((e) => e.title === e.textContent)).toBe(true);
  });

  it("el mapa nombra cada área numerada con su texto entero en title", () => {
    pintar({ tipo: "mapa_resultado", categorias: 25, largo: "largo" });
    const nombres = todos(".tb-mapa-numeros > li > span:first-of-type");
    expect(nombres.length).toBeGreaterThan(0);
    expect(nombres.every((e) => e.title.length >= 100)).toBe(true);
  });
});

describe("cifras finales de las líneas", () => {
  const f = (ys: number[]) => ys.map((y, i) => ({ clave: `s${i}`, y }));
  it("separadas, todas llevan su cifra", () => {
    expect([...cifrasFinalesVisibles(f([10, 40, 80]))]).toEqual(["s0", "s1", "s2"]);
  });
  it("un par aislado lleva las dos (una arriba y otra abajo)", () => {
    expect([...cifrasFinalesVisibles(f([40, 44]))]).toEqual(["s0", "s1"]);
  });
  it("un grupo de tres o más lleva la de arriba y, si el grupo es alto, la de abajo; nunca las del medio", () => {
    expect([...cifrasFinalesVisibles(f([40, 44, 48]))]).toEqual(["s0"]);
    expect([...cifrasFinalesVisibles(f([23, 27, 31, 35, 44]))]).toEqual(["s0", "s4"]);
  });
  it("un par con otra cifra cerca lleva solo la de arriba", () => {
    expect([...cifrasFinalesVisibles(f([40, 44, 60]))].sort()).toEqual(["s0", "s2"]);
  });
});

describe("celda demasiado chica", () => {
  it.each(TIPOS_CON_DIBUJO)("%s lleva el aviso de espacio insuficiente; dónde se arregla solo se dice en el editor", (tipo) => {
    pintar({ tipo: tipo as TipoDelArnes }, "lector");
    const aviso = host.querySelector(".tb-bloque-cuerpo > .tb-bloque-chico");
    expect(aviso?.textContent).toBe("Espacio insuficiente");
    pintar({ tipo: tipo as TipoDelArnes }, "editor");
    expect(host.querySelector(".tb-bloque-cuerpo > .tb-bloque-chico")?.textContent).toBe("Espacio insuficienteAgranda el bloque para ver el gráfico.");
  });

  it.each(["barras", "tabla", "cifra", "texto", "escala"] as const)("%s no lo lleva: su contenido se desplaza", (tipo) => {
    pintar({ tipo });
    expect(host.querySelector(".tb-bloque-chico")).toBeNull();
  });
});

describe("lámina: filas que no caben", () => {
  const caja = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 100, width: 100, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

  it("oculta las filas que no caben enteras y deja en el cuerpo cuántas son", () => {
    pintar({ tipo: "barras", categorias: 12 }, "lamina");
    const cuerpo = host.querySelector<HTMLElement>(".tb-bloque-cuerpo")!;
    Object.defineProperty(cuerpo, "scrollHeight", { value: 480, configurable: true });
    Object.defineProperty(cuerpo, "clientHeight", { value: 222, configurable: true });
    cuerpo.getBoundingClientRect = () => caja(0, 222);
    todos(".tb-barra").forEach((fila, i) => {
      fila.getBoundingClientRect = () => caja(i * 40, i * 40 + 36);
    });
    marcarLoQueNoCabe(cuerpo);
    // Caben enteras las filas que terminan antes de 200 px (222 menos la reserva de la nota): las cinco primeras.
    expect(todos('.tb-barra[data-fuera="si"]')).toHaveLength(7);
    expect(cuerpo.dataset.quedan).toBe("7");
    expect(cuerpo.dataset.recorta).toBeUndefined();
  });

  it("si todo cabe no deja marca, y un contenido sin filas que no cabe se desvanece al pie", () => {
    pintar({ tipo: "barras", categorias: 5 }, "lamina");
    const cuerpo = host.querySelector<HTMLElement>(".tb-bloque-cuerpo")!;
    marcarLoQueNoCabe(cuerpo);
    expect(cuerpo.dataset.quedan).toBeUndefined();
    expect(todos("[data-fuera]")).toHaveLength(0);
    pintar({ tipo: "texto", categorias: 25, largo: "largo" }, "lamina");
    const texto = host.querySelector<HTMLElement>(".tb-bloque-cuerpo")!;
    Object.defineProperty(texto, "scrollHeight", { value: 900, configurable: true });
    Object.defineProperty(texto, "clientHeight", { value: 300, configurable: true });
    marcarLoQueNoCabe(texto);
    expect(texto.dataset.recorta).toBe("si");
    expect(texto.dataset.quedan).toBeUndefined();
  });
});
