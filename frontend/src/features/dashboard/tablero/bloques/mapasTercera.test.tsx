// @vitest-environment happy-dom
/**
 * Tercera pasada de los mapas (2026-11-25): el dibujo toma el ancho que ocupa y la lista no estira el bloque
 * (`mapaEncuadre.ts`), recuadro de ampliación para la zona densa, clases en casos con rangos enteros, conteo y
 * porcentaje juntos en la lista, la primera de la lista siempre rotulada, la leyenda en la medida que se ve y los
 * mapas por grupo con paneles iguales y sin cifras sobre áreas de base pequeña.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { GeoDelTablero } from "../modelo/geo";
import { normalizarResultado } from "../modelo/normalizar";
import { proyectar } from "../modelo/proyeccion";
import type { AreaDelResultado, Resultado, TerritorioDelResultado } from "../modelo/tipos";
import { rejillaDeMapas, rotulosDelPanel } from "./comparado/MapasPorGrupo";
import { Mapa, notaSinArea } from "./Mapa";
import { claseDe, clasesDelMapa, enRangosDeCasos, textoDeClase } from "./mapaClases";
import { anchoDelDibujo, areasDiminutas, enElRecuadro, filasQueCaben, LISTA_MINIMA_PX, recuadroDeAmpliacion, SEPARACION_PX, zonaDensa, type Caja } from "./mapaEncuadre";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { textoDeLaLista, ubicarRotulos, type AnclaDeRotulo } from "./territorio";

describe("encuadre del dibujo y de la lista", () => {
  it("el dibujo toma el ancho que el territorio ocupa con su alto, y deja a la lista su mínimo", () => {
    // Territorio más alto que ancho (razón 0.7): con 480 px de alto y 40 de franja, 308 px de ancho.
    expect(anchoDelDibujo(480, 40, 1398, 0.7)).toBe(308);
    // Con el recuadro, lo que pide además.
    expect(anchoDelDibujo(480, 40, 1398, 0.7, 150)).toBe(458);
    // Nunca deja a la lista menos de su mínimo.
    expect(anchoDelDibujo(480, 40, 600, 2)).toBe(600 - LISTA_MINIMA_PX - SEPARACION_PX);
  });

  it("la lista muestra las filas que caben, hasta 10, y descuenta el botón de las otras", () => {
    expect(filasQueCaben(460, 43)).toBe(10);
    expect(filasQueCaben(200, 43)).toBe(5);
    expect(filasQueCaben(200, 4)).toBe(4);
    // Sin medida, las 10 primeras.
    expect(filasQueCaben(0, 43)).toBe(10);
  });
});

describe("recuadro de ampliación", () => {
  const caja = (x: number, y: number, l: number): Caja => ({ x0: x, y0: y, x1: x + l, y1: y + l });

  it("solo las áreas con casos más chicas que un tamaño legible piden recuadro", () => {
    const areas = [{ caja: caja(0, 0, 10) }, { caja: caja(50, 50, 40) }];
    expect(areasDiminutas(areas, 1)).toEqual([areas[0]]);
  });

  it("una sola área diminuta no pide recuadro: lleva su blanco", () => {
    expect(recuadroDeAmpliacion([caja(300, 200, 4)], [], { w: 600, h: 500 }, 40, 1)).toBeNull();
  });

  it("la zona densa junta las diminutas cercanas y deja fuera la suelta del otro extremo", () => {
    const centro = [caja(300, 300, 8), caja(310, 305, 6), caja(320, 296, 7)];
    const suelta = caja(20, 20, 6);
    expect(zonaDensa([suelta, ...centro], 1)).toEqual(centro);
  });

  it("agranda hasta que la más chica llega al blanco de 24 px, en una esquina libre, y no tapa la zona", () => {
    const diminutas = [caja(300, 200, 8), caja(310, 205, 10), caja(296, 214, 9)];
    const r = recuadroDeAmpliacion(diminutas, diminutas, { w: 600, h: 500 }, 40, 1);
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.k * 8).toBeGreaterThanOrEqual(24);
    expect(r.lateral).toBeNull();
    // El marco no cruza la zona que amplía y queda dentro del lienzo, sobre la franja de abajo.
    const cruza = r.marco.x0 < r.zona.x1 && r.marco.x1 > r.zona.x0 && r.marco.y0 < r.zona.y1 && r.marco.y1 > r.zona.y0;
    expect(cruza).toBe(false);
    expect(r.marco.y1).toBeLessThanOrEqual(500 - 40);
    // Un punto de la zona cae en el marco.
    const q = enElRecuadro(r, r.zona.x0, r.zona.y0);
    expect(q).toEqual({ x: r.marco.x0, y: r.marco.y0 });
  });

  it("si ninguna esquina está libre, pide un lado del dibujo; con el lado abierto, toma esa columna a la altura de su zona", () => {
    // Todo el lienzo cubierto de áreas del estudio.
    const lleno = Array.from({ length: 36 }, (_, i) => caja((i % 6) * 100, Math.floor(i / 6) * 80, 100));
    const diminutas = [caja(150, 200, 8), caja(160, 205, 10)];
    const r = recuadroDeAmpliacion(diminutas, lleno, { w: 600, h: 500 }, 40, 1);
    expect(r?.lateral?.lado).toBe("derecha");
    const px = r?.lateral?.px ?? 0;
    expect(px).toBeGreaterThan(60);
    const abierto = recuadroDeAmpliacion(diminutas, lleno, { w: 600, h: 500 }, 40, 1, "derecha", px);
    expect(abierto?.lateral).toBeNull();
    expect(abierto?.marco.x1).toBeLessThanOrEqual(600 - 8 + 1e-6);
    expect((abierto?.marco.x1 ?? 0) - (abierto?.marco.x0 ?? 0)).toBeLessThanOrEqual(px - 16 + 1e-6);
  });
});

describe("clases en casos y texto de la lista", () => {
  it("en casos, rangos enteros que se tocan y la última abierta; ninguna cifra cambia de clase", () => {
    const valores = [1, 2, 3, 4, 5, 8, 12, 20, 21, 40, 51];
    const naturales = clasesDelMapa(valores, 4, true);
    const enCasos = enRangosDeCasos(naturales);
    const textos = enCasos.map((c) => textoDeClase(c, true, false));
    expect(textos[textos.length - 1]).toMatch(/^\d+ o más casos$/);
    for (let i = 1; i < enCasos.length; i += 1) expect(enCasos[i].desde).toBe(enCasos[i - 1].hasta + 1);
    for (const v of valores) expect(claseDe(v, enCasos)).toBe(claseDe(v, naturales));
    // En porcentaje, sin cambios.
    expect(textoDeClase(naturales[0], false, false)).toContain("%");
  });

  it("con conteos ponderados (no enteros) las clases quedan como llegan", () => {
    const c = clasesDelMapa([1.5, 2.25, 10.75], 3, true);
    expect(enRangosDeCasos(c)).toEqual(c);
  });

  const t = (areas: Partial<AreaDelResultado>[], cifra: TerritorioDelResultado["cifra"] = { tipo: "codigo", codigo: "1" }): TerritorioDelResultado =>
    ({ variable: "D", nivel: "distrito", cifra, areas: areas as AreaDelResultado[], sin_area: [] }) as TerritorioDelResultado;
  const minimo = { suprimir: 5, insuficiente: 30 };
  const area = (x: Partial<AreaDelResultado>): AreaDelResultado => ({ codigo: "a", etiqueta: "A", ubigeo: "1", valor: 0.635, n: 254, base: 400, estado: "publicable", base_pequena: false, centro: null, ...x }) as AreaDelResultado;

  it("conteo y porcentaje juntos cuando el área trae su conteo; en los casos, solo el conteo", () => {
    const a = area({});
    expect(textoDeLaLista(a, "cifra", t([a]), minimo, false)).toBe(`254 (63.5${E}%)`);
    expect(textoDeLaLista(a, "casos", t([a]), minimo, false)).toBe("400 casos");
    // Sin conteo publicado, solo el porcentaje.
    const b = area({ n: null });
    expect(textoDeLaLista(b, "cifra", t([b]), minimo, false)).toBe(`63.5${E}%`);
  });

  it("un área con base pequeña dice sus casos, nunca 100.0 % con 1 caso; una protegida no escribe su conteo", () => {
    const a = area({ valor: 1, n: 1, base: 1, base_pequena: true });
    expect(textoDeLaLista(a, "cifra", t([a]), minimo, true)).toBe("1 caso");
    const s = area({ estado: "suprimida", valor: null, n: 3 });
    expect(textoDeLaLista(s, "cifra", t([s]), minimo, false)).toBe("Menos de 5 casos");
  });
});

describe("áreas fuera del mapa", () => {
  it("un área que el motor envía y el contorno no trae se dice al pie, emparejada por su código", () => {
    const t = {
      variable: "D", nivel: "distrito", cifra: { tipo: "cobertura" },
      areas: [
        { codigo: "a", etiqueta: "Lince", ubigeo: "150116", valor: 0.1, n: 4, base: 40, estado: "publicable", base_pequena: false, centro: null },
        { codigo: "b", etiqueta: "Breña", ubigeo: "150105", valor: 0.2, n: 8, base: 40, estado: "publicable", base_pequena: false, centro: null },
      ],
      sin_area: [{ codigo: "x", etiqueta: "En el extranjero", ubigeo: null, motivo: "sin_ubigeo" }],
    } as unknown as TerritorioDelResultado;
    // El contorno trae Lince con otro nombre (el del INEI): se empareja por código, no por nombre.
    const geo = { nivel: "distrito", procedencia: null, vista: null, territorio: null, avisos: [], areas: [{ ubigeo: "150116", nombre: "LINCE ANTIGUO", estudio: true, codigo: "a", contorno: "limite", centro: null, anillos: [[0, 0, 1, 0, 1, 1]] }] } as GeoDelTablero;
    expect(notaSinArea(t, geo)).toBe("Fuera del mapa: En el extranjero y Breña");
    expect(notaSinArea(t)).toBe("Fuera del mapa: En el extranjero");
  });
});

describe("rótulos sobre el mapa", () => {
  it("la primera de la lista no deja una placa fija encima de otras áreas: sin lugar libre, queda con su número", () => {
    // La primera, chica y rodeada de otras áreas del estudio que llenan el lienzo.
    const formas = new Map<string, number[][]>([
      ["a", [[290, 220, 310, 220, 310, 240, 290, 240]]],
      ["b", [[0, 0, 600, 0, 600, 219, 0, 219]]],
      ["c", [[0, 241, 600, 241, 600, 450, 0, 450]]],
      ["d", [[0, 220, 289, 220, 289, 240, 0, 240]]],
      ["e", [[311, 220, 600, 220, 600, 240, 311, 240]]],
    ]);
    const ancla = (clave: string, obligado: boolean): AnclaDeRotulo => ({ clave, numero: 1, centro: { x: 300, y: 230 }, caja: { x0: 290, y0: 220, x1: 310, y1: 240 }, nombre: "Pueblo Libre", texto: `12.7${E}%`, obligado });
    // Con la marca de la primera o sin ella, queda con su número (que el mapa no dibuja: la lista lo trae). Antes iba
    // forzado encima de las vecinas, con fondo, y tapaba el mapa (Lima Metropolitana, ítem 23 del tablero).
    expect(ubicarRotulos([ancla("a", false)], 600, 600, 450, [], false, formas).get("a")?.numero).toBe(1);
    expect(ubicarRotulos([ancla("a", true)], 600, 600, 450, [], false, formas).get("a")?.numero).toBe(1);
    // Con mar alrededor, la primera sí lleva rótulo, fuera de las demás áreas.
    const conMar = new Map<string, number[][]>([["a", [[290, 220, 310, 220, 310, 240, 290, 240]]], ["b", [[0, 0, 600, 0, 600, 150, 0, 150]]]]);
    const libre = ubicarRotulos([ancla("a", true)], 600, 600, 450, [], false, conMar).get("a");
    expect(libre?.numero).toBeNull();
    expect((libre?.y ?? 0) > 150).toBe(true);
  });
});

describe("el mapa en la app", () => {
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
  const cuadro = (x: number, y: number) => [x, y, x + 0.05, y, x + 0.05, y + 0.05, x, y + 0.05];
  const geo: GeoDelTablero = {
    nivel: "distrito",
    procedencia: null,
    vista: null,
    areas: ["a", "b", "c", "d"].map((c, i) => ({ ubigeo: `15010${i}`, nombre: c.toUpperCase(), estudio: true, codigo: c, contorno: "limite" as const, centro: null, anillos: [cuadro(-77 + i * 0.06, -12)] })),
    territorio: null,
    avisos: [],
  };
  const resultado = (): Resultado => {
    const r = normalizarResultado({
      medida: "cruce", variables: ["P1"], cruce: "D", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 400, avisos: [], celdas: [],
      territorio: {
        variable: "D", nivel: "distrito", cifra: { tipo: "codigo", codigo: "1" },
        areas: [
          { codigo: "a", etiqueta: "Área A", ubigeo: "150100", valor: 0.62, n: 124, base: 200, estado: "publicable", base_pequena: false, centro: null },
          { codigo: "b", etiqueta: "Área B", ubigeo: "150101", valor: 0.41, n: 41, base: 100, estado: "publicable", base_pequena: false, centro: null },
          { codigo: "c", etiqueta: "Área C", ubigeo: "150102", valor: 0.3, n: 24, base: 80, estado: "publicable", base_pequena: false, centro: null },
          { codigo: "d", etiqueta: "Área D", ubigeo: "150103", valor: 1, n: 1, base: 1, estado: "publicable", base_pequena: true, centro: null },
        ],
        sin_area: [],
      },
    });
    if (!r) throw new Error("vacío");
    return r;
  };
  const ctx = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba([], { P1: "Satisfacción" }), geo, ...extra });
  const b = bloqueDePrueba("mapa_resultado", { variables: ["P1"] }, { titulo: "Satisfacción", codigo: "1" });
  const pintar = (contexto = ctx()) => act(() => root.render(<Mapa bloque={b} carga={{ estado: "listo", resultado: resultado() } as CargaDeBloque} contexto={contexto} resaltado={null} />));
  const leyenda = () => host.querySelector(".tb-mapa-leyenda");

  it("la leyenda va siempre en la medida que se ve, al cambiar el conmutador y con un filtro", () => {
    pintar();
    expect(leyenda()?.getAttribute("data-medida")).toBe("porcentaje");
    expect([...host.querySelectorAll(".tb-mapa-ley-clase")].every((li) => (li.textContent ?? "").includes("%"))).toBe(true);
    const casos = [...host.querySelectorAll<HTMLButtonElement>(".tb-mapa-medida button")].find((x) => x.textContent === "Casos");
    act(() => casos?.click());
    expect(leyenda()?.getAttribute("data-medida")).toBe("casos");
    const clases = [...host.querySelectorAll(".tb-mapa-ley-clase")].map((li) => li.textContent ?? "");
    expect(clases.length).toBeGreaterThan(0);
    expect(clases.every((x) => x.includes("caso") && !x.includes("%"))).toBe(true);
    // Con un filtro, la misma medida.
    pintar(ctx({ filtro: [{ variable: "SEXO", codigo: "2" }] }));
    expect(leyenda()?.getAttribute("data-medida")).toBe("casos");
    const porcentaje = [...host.querySelectorAll<HTMLButtonElement>(".tb-mapa-medida button")].find((x) => x.textContent === "Porcentaje");
    act(() => porcentaje?.click());
    expect(leyenda()?.getAttribute("data-medida")).toBe("porcentaje");
  });

  it("la lista escribe conteo y porcentaje juntos y el área de 1 caso dice sus casos, en la lista y en la ficha", () => {
    pintar();
    const filas = [...host.querySelectorAll(".tb-mapa-numeros > li .tb-mapa-cifra")].map((x) => x.textContent);
    expect(filas).toEqual([`124 (62.0${E}%)`, `41 (41.0${E}%)`, `24 (30.0${E}%)`, "1 caso"]);
    const fila = [...host.querySelectorAll<HTMLElement>(".tb-mapa-numeros > li")].find((li) => li.textContent?.includes("Área D"));
    act(() => fila?.click());
    expect(host.querySelector(".tb-mapa-ficha")?.textContent).toContain("1 caso");
    expect(host.querySelector(".tb-mapa-ficha")?.textContent).not.toContain("100.0");
  });

  it("pasar por una fila destaca su área con un contorno encima de las vecinas, y pasar por el área destaca su fila", () => {
    pintar();
    const fila = host.querySelector<HTMLElement>(".tb-mapa-numeros > li");
    act(() => {
      fila?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });
    expect(host.querySelectorAll(".tb-mapa-realce").length).toBeGreaterThan(0);
    const areaB = host.querySelector<SVGPathElement>('path.tb-mapa-area[data-ancla="b"]');
    act(() => {
      areaB?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });
    const filaB = [...host.querySelectorAll<HTMLElement>(".tb-mapa-numeros > li")].find((li) => li.textContent?.includes("Área B"));
    expect(filaB?.classList.contains("is-resaltado")).toBe(true);
  });

  it("con el teclado, las áreas se recorren en el orden de la lista", () => {
    pintar();
    const orden = [...host.querySelectorAll<SVGPathElement>(".tb-mapa-principal > path.tb-mapa-area")].map((p) => p.getAttribute("data-ancla"));
    const lista = [...host.querySelectorAll<HTMLElement>(".tb-mapa-numeros > li")].map((li) => li.getAttribute("data-ancla"));
    expect(orden).toEqual(lista);
  });
});

describe("mapas por grupo", () => {
  it("con 2 o 3 grupos, el Total y los grupos se reparten el ancho en una fila, del mismo tamaño", () => {
    expect(rejillaDeMapas(2, 1120)).toMatchObject({ columnas: 2, filas: 1, enFila: true, total: 1 / 3 });
    expect(rejillaDeMapas(3, 1120)).toMatchObject({ columnas: 3, filas: 1, enFila: true, total: 1 / 4 });
  });

  it("un área con base pequeña no lleva su cifra escrita en el panel", () => {
    const geo: GeoDelTablero = {
      nivel: "departamento",
      procedencia: null,
      vista: null,
      areas: [
        { ubigeo: "01", nombre: "UNO", estudio: true, codigo: "a", contorno: "limite", centro: [-75, -10], anillos: [[-76, -11, -74, -11, -74, -9, -76, -9]] },
        { ubigeo: "02", nombre: "DOS", estudio: true, codigo: "b", contorno: "limite", centro: [-71, -10], anillos: [[-72, -11, -70, -11, -70, -9, -72, -9]] },
      ],
      territorio: null,
      avisos: [],
    };
    const t = {
      variable: "D", nivel: "departamento", cifra: { tipo: "codigo", codigo: "1" }, sin_area: [],
      areas: [
        { codigo: "a", etiqueta: "Uno", ubigeo: "01", valor: 0.5, n: null, base: 300, estado: "publicable", base_pequena: false, centro: null },
        { codigo: "b", etiqueta: "Dos", ubigeo: "02", valor: 1, n: null, base: 2, estado: "publicable", base_pequena: true, centro: null },
      ],
    } as unknown as TerritorioDelResultado;
    const porUbigeo = new Map(t.areas.map((a) => [a.ubigeo, a]));
    const p = proyectar([-77, -12, -69, -8], 600, 300);
    const rotulos = rotulosDelPanel(geo.areas, porUbigeo, t, clasesDelMapa([0.5], 5, true), p, 600, true, 30);
    expect(rotulos.map((r) => r.ubigeo)).toEqual(["01"]);
  });
});

describe("dona en una celda chica", () => {
  it("el cuerpo de la dona tiene por tope el alto de su celda y la leyenda se desplaza en su caja", async () => {
    const { readFileSync } = await import("node:fs");
    const path = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "bloques.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const regla = hoja.match(/\.tb-celda \.tb-bloque\[data-tipo="dona"\] \{([^}]*)\}/)?.[1] ?? "";
    // Antes la dona compartía el tope de 660 px de todos los bloques y con seis rótulos largos crecía sobre su celda.
    expect(regla).toMatch(/--tb-tope-cuerpo:\s*max\(140px, calc\(var\(--tb-alto-px, 0px\) - 100px\)\)/);
    expect(hoja).toMatch(/\[data-tb-lista\] \{ min-height: 0; overflow-x: hidden; overflow-y: auto; \}/);
  });
});
