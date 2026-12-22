// @vitest-environment happy-dom
/**
 * Casos límite de la matriz de robustez (`arnes/`): 25 categorías, rótulos de 120 caracteres, muchas series y la
 * celda demasiado chica. happy-dom no calcula geometría: aquí se fija lo que cada bloque deja en el documento para
 * que la hoja lo acomode (el texto entero en `title`, el número de filas, la degradación declarada).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CATEGORIAS_DEL_ARNES, contextoDelArnes, piezaDelArnes, rotuloDelArnes, TIPOS_DEL_ARNES, type CasoDelArnes, type TipoDelArnes } from "../arnes/datosDelArnes";
import { celdaDe, TAMANOS, tipoDeCatalogo } from "../arnes/matriz";
import { CAPACIDAD } from "../modelo/capacidadDeTipos";
import { CATALOGO } from "../modelo/catalogo";
import type { ModoDeVista } from "../modelo/contratoVista";
import { marcarLoQueNoCabe } from "../vista/Lamina";
import { dibujoPorCapacidad } from "./capacidadDelBloque";
import { TIPOS_CON_DIBUJO } from "./CuerpoDelBloque";
import { cifrasFinalesVisibles, pasoDeNombres, repartoDeCifrasFinales } from "./Lineas";
import { arcosDelCuadro, cierreDelAnillo, contornoDeArco } from "./Dona";
import type { ArcoDibujado } from "./donaConOtras";
import { EstadoCargando } from "./estados";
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

  // Lo que la tabla de capacidad deja dibujar se dibuja con su contenido; lo que excede un tope pasa a su alternativa
  // o dice la causa en una frase (decisión del dueño, 2026-11-25). Nunca queda en espera ni en error.
  it.each(TIPOS_DEL_ARNES.flatMap((tipo) => CATEGORIAS_DEL_ARNES.map((n) => [tipo, n] as const)))("%s con %i categorías se dibuja con su contenido, con su alternativa o con la causa de su tope", (tipo, n) => {
    const pieza = piezaDelArnes({ tipo, categorias: n, largo: "largo", series: 6 });
    const porCapacidad = dibujoPorCapacidad({ bloque: pieza.bloque, carga: { estado: "listo", resultado: pieza.resultado } });
    pintar({ tipo, categorias: n, largo: "largo", series: 6 });
    expect(host.querySelector(".tb-bloque")).not.toBeNull();
    expect(host.querySelector(".tb-estado-espera, .tb-estado-error")).toBeNull();
    const estados = todos(".tb-bloque-cuerpo > .tb-estado:not(.tb-bloque-chico)");
    if (porCapacidad && porCapacidad.tipo === null) {
      expect(estados.map((e) => e.textContent)).toEqual([porCapacidad.causa]);
    } else {
      expect(estados).toHaveLength(0);
      expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe(porCapacidad?.tipo ?? pieza.bloque.tipo);
    }
  });

  it("de toda la matriz, solo exceden un tope la dona y el radar con 12 y 25 y las líneas con 25", () => {
    const fuera = TIPOS_DEL_ARNES.flatMap((tipo) =>
      CATEGORIAS_DEL_ARNES.flatMap((n) => {
        const pieza = piezaDelArnes({ tipo, categorias: n, largo: "corto", series: 6 });
        const d = dibujoPorCapacidad({ bloque: pieza.bloque, carga: { estado: "listo", resultado: pieza.resultado } });
        return d ? [`${tipo} ${n}: ${d.tipo ?? d.causa}`] : [];
      }),
    );
    expect(fuera).toEqual(["dona 12: barras", "dona 25: barras", "radar 12: escala", "radar 25: escala", "lineas 25: Hasta 12 puntos por serie."]);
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

  // Hasta el 2026-11-25 la dona dibujaba las 25 opciones reuniendo las menores en "Otras opciones". Por decisión del
  // dueño una dona lleva hasta 5: con más se dibuja en barras, con una fila por opción y cada cifra publicada.
  it("dona: con 25 opciones se dibuja en barras, una fila por opción; con 5 sigue siendo una dona con su leyenda", () => {
    pintar({ tipo: "dona", categorias: 25 });
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("barras");
    expect(host.querySelector(".tb-dona")).toBeNull();
    expect(todos(".tb-barra")).toHaveLength(25);
    pintar({ tipo: "dona", categorias: 5 });
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("dona");
    expect(todos(".tb-dona-ley > li")).toHaveLength(5);
    expect(todos(".tb-dona-ley > li.tb-dona-otras")).toHaveLength(0);
    expect(host.querySelector(".tb-dona-marco > .tb-dona-dibujo")).not.toBeNull();
  });

  // Hasta el 2026-11-25 el radar con más de 8 ejes numeraba cada eje y dejaba el nombre en la lista. Un radar lleva
  // de 3 a 8 preguntas (medido: desde 9 el eje pierde su nombre): con más se dibuja como escala, una fila por pregunta.
  it("radar: con más de 8 preguntas se dibuja como escala; hasta 8, cada eje lleva su nombre", () => {
    pintar({ tipo: "radar", categorias: 25, largo: "largo" });
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("escala");
    expect(host.querySelector(".tb-radar")).toBeNull();
    expect(todos(".tb-escala > li")).toHaveLength(25);
    pintar({ tipo: "radar", categorias: 8 });
    expect(host.querySelector(".tb-radar")?.getAttribute("data-ejes")).toBe("nombrados");
    expect(todos(".tb-radar-rot")).toHaveLength(8);
    expect(host.querySelector(".tb-radar-marco > .tb-radar-dibujo")).not.toBeNull();
  });

  // Hasta el 2026-11-25 las líneas con 25 categorías nombraban una de cada cinco en el eje. Llevan hasta 12 puntos por
  // serie: con más, su alternativa (el mapa de calor) tampoco alcanza y el bloque dice la causa en una frase.
  it("líneas: con 12 categorías se nombra una de cada dos en el eje; con 25 el bloque dice la causa", () => {
    expect([2, 8, 9, 14, 15, 20, 21, 25].map(pasoDeNombres)).toEqual([1, 1, 2, 2, 3, 3, 5, 5]);
    pintar({ tipo: "lineas", categorias: 12, series: 6 });
    expect(host.querySelector(".tb-lineas-x")?.getAttribute("data-paso")).toBe("2");
    expect(todos(".tb-lineas-x > span")).toHaveLength(12);
    expect(todos(".tb-lineas-x > span").every((e) => !!e.title)).toBe(true);
    pintar({ tipo: "lineas", categorias: 25, series: 6 });
    expect(host.querySelector(".tb-lineas")).toBeNull();
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("lineas");
    expect(host.querySelector(".tb-bloque-cuerpo > .tb-estado-vacio:not(.tb-bloque-chico)")?.textContent).toBe("Hasta 12 puntos por serie.");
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
  it("con el dibujo medido se separan y se escriben todas, en su orden y cerca de su punto", () => {
    const y = [...(repartoDeCifrasFinales(f([40, 44, 60, 63]), 10)?.values() ?? [])];
    expect(y).toHaveLength(4);
    for (let i = 1; i < y.length; i++) expect(y[i] - y[i - 1]).toBeGreaterThanOrEqual(10 - 1e-9);
    [40, 44, 60, 63].forEach((v, i) => expect(Math.abs(y[i] - v)).toBeLessThanOrEqual(16));
  });
  it("las que ya están separadas no se mueven", () => {
    expect([...(repartoDeCifrasFinales(f([10, 40, 80]), 10)?.values() ?? [])]).toEqual([10, 40, 80]);
  });
  it("si no caben separadas no hay reparto y vale la regla de las que no se pisan", () => {
    expect(repartoDeCifrasFinales(f([50, 50, 50, 50, 50, 50]), 12)).toBeNull();
    expect(repartoDeCifrasFinales(f([0, 1, 2, 3]), 12)).toBeNull();
  });
});

describe("porciones de la dona y la torta", () => {
  it("cada porción es un arco propio, de su comienzo a su final, sin trazo discontinuo", () => {
    expect(contornoDeArco(0, 100, 40)).toBe("M50.000 10.000 A40 40 0 0 1 50.000 90.000 A40 40 0 0 1 50.000 10.000");
    expect(contornoDeArco(25, 25, 40)).toMatch(/^M90\.000 50\.000 .* 50\.000 90\.000$/);
  });
  it("el redondeo se cierra en el trazo y no en la cifra; el hueco de una opción sin cifra se queda, por chico que sea", () => {
    const con = { estado: "publicable", valor: 0.5 } as const;
    const arcos = [{ largo: 60 }, { largo: 39.8 }];
    expect(cierreDelAnillo(arcos, [con, con])).toBeCloseTo(0.2, 6);
    expect(cierreDelAnillo(arcos, [con, con, { estado: "suprimida", valor: null }])).toBe(0);
    expect(cierreDelAnillo([{ largo: 60 }, { largo: 35 }], [con, con])).toBe(0);
    const base = { clave: "", celda: null, i: 0, desde: 0, largo: 0 } as unknown as ArcoDibujado;
    expect(arcosDelCuadro(["a", "b"], new Map([["a", 60], ["b", 39.8]]), new Map([["a", base], ["b", base]])).map((x) => x.largo)).toEqual([60, 39.8]);
  });
});

describe("la barra de filtros fija queda sobre los bloques", () => {
  it("cada bloque encierra las capas altas de sus barras apiladas", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "bloques.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(hoja).toMatch(/\.tb-bloque \{ position: relative; isolation: isolate; \}/);
  });
});

describe("la espera tiene la forma de su bloque", () => {
  it.each([["barras", 4], ["escala", 4], ["dona", 0], ["mapa_calor", 0], ["cifra", 0]] as const)("%s", (tipo, filas) => {
    act(() => root.render(<EstadoCargando tipo={tipo} />));
    expect(host.querySelectorAll(".tb-espera-fila")).toHaveLength(filas);
    expect(host.querySelector('[aria-busy="true"]')?.textContent).toBe("Cargando cifras");
  });
});

describe("celda demasiado chica", () => {
  it.each(TIPOS_CON_DIBUJO)("%s lleva la frase de su tabla de capacidad, la misma para quien lee y para quien arma", (tipo) => {
    pintar({ tipo: tipo as TipoDelArnes }, "lector");
    const aviso = host.querySelector(".tb-bloque-cuerpo > .tb-bloque-chico");
    expect(aviso?.textContent).toBe(CAPACIDAD[tipo].causaDeTamano);
    expect(aviso?.textContent).toMatch(/ necesitan? más (espacio|ancho)\.$/);
    pintar({ tipo: tipo as TipoDelArnes }, "editor");
    expect(host.querySelector(".tb-bloque-cuerpo > .tb-bloque-chico")?.textContent).toBe(CAPACIDAD[tipo].causaDeTamano);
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
