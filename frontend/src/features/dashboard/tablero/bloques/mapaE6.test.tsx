// @vitest-environment happy-dom
/**
 * Mapas y áreas ordenadas (etapa E6, contrato 12.3) con resultados de la forma
 * del motor: cada área con su cifra, su base y su estado. En el modo de partida
 * toda área con casos se colorea y la de base pequeña lo dice; un área sin
 * casos se dibuja vacía y se dice; en el modo estricto un área sin dato se
 * dibuja como tal. Zoom con botones y teclado, foco y Enter en cada área,
 * resaltado enlazado con las áreas ordenadas.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { GeoDelTablero } from "../modelo/geo";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { AreasOrdenadas } from "./AreasOrdenadas";
import { Mapa } from "./Mapa";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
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

const cuadro = (x: number, y: number) => [x, y, x + 0.05, y, x + 0.05, y + 0.05, x, y + 0.05];
const geo: GeoDelTablero = {
  nivel: "distrito",
  procedencia: null,
  vista: [-77.2, -12.2, -76.8, -11.9],
  areas: [
    { ubigeo: "150103", nombre: "ATE", estudio: true, codigo: "ate", contorno: "limite", centro: [-76.92, -12.02], anillos: [cuadro(-76.95, -12.05)] },
    { ubigeo: "150135", nombre: "SAN MARTIN DE PORRES", estudio: true, codigo: "smp", contorno: "limite", centro: [-77.07, -11.97], anillos: [cuadro(-77.1, -12.0)] },
    { ubigeo: "150132", nombre: "SAN JUAN DE LURIGANCHO", estudio: true, codigo: "sjl", contorno: "limite", centro: [-77.0, -11.95], anillos: [cuadro(-77.02, -11.97)] },
    { ubigeo: "150101", nombre: "LIMA", estudio: false, codigo: null, contorno: "limite", centro: [-77.04, -12.05], anillos: [cuadro(-77.06, -12.08)] },
  ],
  territorio: null,
  avisos: [],
};

type A = [codigo: string, etiqueta: string, ubigeo: string, valor: number | null, base: number, estado: string, chica?: boolean, n?: number | null];
const mapa = (areas: A[], extra: Record<string, unknown> = {}, cifra: unknown = { tipo: "codigo", codigo: "1" }): Resultado => {
  const r = normalizarResultado({
    medida: "cruce", variables: ["C1_negative"], cruce: "M5_district", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 640, avisos: [], celdas: [],
    territorio: {
      variable: "M5_district", nivel: "distrito", cifra,
      areas: areas.map(([codigo, etiqueta, ubigeo, valor, base, estado, chica = false, n = null]) => ({ codigo, etiqueta, ubigeo, valor, n, base, estado, base_pequena: chica, centro: null })),
      sin_area: [],
    },
    ...extra,
  });
  if (!r) throw new Error("vacío");
  return r;
};
const resultado = mapa([
  ["ate", "Ate (Vitarte)", "150103", 0.524, 210, "publicable"],
  ["smp", "San Martín de Porres", "150135", 0.617, 22, "publicable", true],
  ["sjl", "San Juan de Lurigancho", "150132", null, 0, "sin_casos"],
]);
const bMapa = bloqueDePrueba("mapa_resultado", { variables: ["C1_negative"] }, { titulo: "Mensajes negativos", codigo: "1" });
const ctx = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba([], { C1_negative: "Mensajes negativos" }), geo, ...extra });
const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado | null, contexto = ctx(), resaltado: Resaltado = null, alResaltar?: (r: Resaltado) => void) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={resaltado} alResaltar={alResaltar} />));
const texto = () => host.textContent ?? "";
const pie = () => host.querySelector(".tb-bloque-pie")?.textContent ?? "";
const area = (nombre: string) => host.querySelector<SVGPathElement>(`path[aria-label^="${nombre}"]`);

describe("El mapa al imprimir desde el menú del navegador", () => {
  it("el lienzo dice la forma con que se dibujó, y la hoja de impresión la conserva", () => {
    pintar(Mapa, bMapa, resultado);
    const lienzo = host.querySelector<HTMLElement>(".tb-mapa-lienzo")!;
    const [, , ancho, alto] = lienzo.querySelector("svg")!.getAttribute("viewBox")!.split(" ").map(Number);
    expect(Number(lienzo.style.getPropertyValue("--tb-mapa-forma"))).toBeCloseTo(ancho / alto, 3);
    expect(Number(lienzo.style.getPropertyValue("--tb-mapa-escala"))).toBeGreaterThan(0);
    const hoja = readFileSync(resolve(import.meta.dirname, "../vista/impresionDelTablero.css"), "utf8");
    const papel = hoja.slice(hoja.indexOf("@media print"));
    expect(papel).toMatch(/\.tb-mapa-lienzo \{[^}]*height: calc\(var\(--tb-mapa-papel\) \/ var\(--tb-mapa-forma, 1\)\)/);
    expect(papel).toMatch(/\.tb-mapa-escala > i \{[^}]*var\(--tb-mapa-escala, 0\)/);
  });
});

describe("mapa de resultado en el modo de partida", () => {
  it("colorea toda área con casos, deja vacía la que no tiene y dice la base pequeña al pie", () => {
    pintar(Mapa, bMapa, resultado);
    expect(host.querySelectorAll("path.tb-mapa-area")).toHaveLength(3);
    expect(host.querySelectorAll("path.tb-mapa-contexto")).toHaveLength(1);
    // Una sola área con base suficiente (Ate) y una con base pequeña: no hay escala de color que comparar (decisión del
    // 2026-11-25, tanda 5, B9). Todas las áreas con cifra van con trama y la leyenda lo dice.
    expect(area("Ate")?.getAttribute("style")).toContain("url(#");
    expect(area("San Martín")?.getAttribute("style")).toContain("url(#");
    expect(area("San Juan")?.classList.contains("is-sin-casos")).toBe(true);
    expect(area("San Juan")?.getAttribute("aria-label")).toBe("San Juan de Lurigancho: Sin casos");
    expect(area("San Martín")?.classList.contains("is-base-pequena")).toBe(true);
    expect(pie()).toContain("Base reducida en San Martín de Porres (menos de 30 casos)");
    expect(pie()).toContain("Mensajes negativos, sobre la base de cada distrito");
    expect(texto()).not.toContain("Sin cifra");
    // Sin clases: la leyenda dice por qué, con el umbral, y conserva los estados del mapa.
    expect(host.querySelectorAll(".tb-mapa-ley-clase")).toHaveLength(0);
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).toContain("Sin escala de color: solo 1 área llega a 30 casos");
    // Sin filtro puesto, "Sin casos" a secas.
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).toContain("Sin casos");
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).not.toContain("con este filtro");
    // Los rótulos son HTML sobre el dibujo y el SVG no lleva texto.
    expect(host.querySelector(".tb-mapa svg text")).toBeNull();
    // Sin números sobre el mapa: solo se rotula el área con cifra y base suficiente; las demás están en la lista.
    expect(host.querySelectorAll(".tb-mapa-numero")).toHaveLength(0);
    expect([...host.querySelectorAll(".tb-mapa-rot")].map((x) => x.querySelector("b")?.textContent)).toEqual(["Ate (Vitarte)"]);
    // La lista y el equivalente: la de base pequeña no encabeza aunque su cifra sea la mayor; la sin casos al final.
    const filas = [...host.querySelectorAll(".tb-solo-lector table tbody tr")].map((tr) => tr.textContent);
    expect(filas).toEqual([`Ate (Vitarte)52.4${E}%`, `San Martín de Porres61.7${E}%`, "San Juan de LuriganchoSin casos"]);
    expect([...host.querySelectorAll(".tb-mapa-numeros > li > span:first-of-type")].map((x) => x.textContent)).toEqual(["Ate (Vitarte)", "San Martín de Porres", "San Juan de Lurigancho"]);
  });

  it("el lector cambia a los casos de cada área (su base) y vuelve", () => {
    pintar(Mapa, bMapa, resultado);
    const casos = [...host.querySelectorAll<HTMLButtonElement>(".tb-mapa-medida button")].find((b) => b.textContent === "Casos");
    act(() => casos?.click());
    expect(casos?.getAttribute("aria-checked")).toBe("true");
    expect(area("Ate")?.getAttribute("aria-label")).toBe("Ate (Vitarte): 210 casos");
    expect(pie()).toContain("Casos por distrito");
  });

  it("la escala, el norte y los botones van anclados al lienzo; la leyenda nombra el contexto solo si se dibuja", () => {
    pintar(Mapa, bMapa, resultado);
    const lienzo = host.querySelector(".tb-mapa-lienzo");
    expect(lienzo?.querySelector(".tb-mapa-escala")).not.toBeNull();
    expect(lienzo?.querySelector(".tb-mapa-norte")).not.toBeNull();
    expect(lienzo?.querySelector(".tb-mapa-controles button[aria-label='Acercar']")).not.toBeNull();
    // El geo de prueba trae un área de contexto. Al lector le basta el área gris, sin leyenda (2026-11-27); en el editor,
    // la leyenda la nombra con su causa: el área no es una opción de la pregunta, aunque sí del estudio.
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).not.toContain("No es opción de la pregunta");
    pintar(Mapa, bMapa, resultado, ctx({ modo: "editor" }));
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).toContain("No es opción de la pregunta");
    pintar(Mapa, bMapa, resultado, ctx({ modo: "editor", geo: { ...geo, areas: geo.areas.filter((a) => a.estudio) } }));
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).not.toContain("No es opción de la pregunta");
  });

  it("en una lámina no hay controles: ni la medida, ni acercar ni alejar", () => {
    pintar(Mapa, bMapa, resultado, ctx({ modo: "lamina" }));
    expect(host.querySelector(".tb-mapa-medida")).toBeNull();
    expect(host.querySelector(".tb-mapa-controles")).toBeNull();
    expect(host.querySelector("button[aria-label='Acercar']")).toBeNull();
    expect(host.querySelector(".tb-mapa-escala")).not.toBeNull();
  });

  it("zoom con los botones y el teclado; cero vuelve a ver todo", () => {
    pintar(Mapa, bMapa, resultado);
    const zoom = () => host.querySelector<SVGGElement>(".tb-mapa-zoom")?.style.transform ?? "";
    expect(zoom()).toContain("scale(1)");
    act(() => host.querySelector<HTMLButtonElement>("button[aria-label='Acercar']")?.click());
    expect(zoom()).toContain("scale(1.5)");
    expect(host.querySelector(".tb-mapa-ver-todo")?.textContent).toBe("Ver todo");
    const lienzo = host.querySelector<HTMLElement>(".tb-mapa-lienzo");
    act(() => void lienzo?.dispatchEvent(new KeyboardEvent("keydown", { key: "0", bubbles: true })));
    expect(zoom()).toContain("scale(1)");
    act(() => void lienzo?.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true })));
    expect(zoom()).toContain("scale(1.25)");
  });

  it("cada área se enfoca, resalta su categoría y responde a Enter como al clic", () => {
    const alResaltar = vi.fn();
    pintar(Mapa, bMapa, resultado, ctx(), null, alResaltar);
    const ate = area("Ate");
    expect(ate?.getAttribute("tabindex")).toBe("0");
    act(() => ate?.dispatchEvent(new FocusEvent("focusin", { bubbles: true })));
    // La marca dice su categoría y, de segundo, su celda (la opción pulsada en Presentar lee de ella su cifra).
    expect(alResaltar.mock.lastCall?.[0]).toEqual({ variable: "M5_district", codigo: "ate" });
    expect(alResaltar.mock.lastCall?.[1]).toMatchObject({ codigo: "ate" });
    const clic = vi.fn();
    ate?.addEventListener("click", clic);
    act(() => void ate?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(clic).toHaveBeenCalledTimes(1);
    pintar(Mapa, bMapa, resultado, ctx(), { variable: "M5_district", codigo: "smp" });
    expect(area("San Martín")?.classList.contains("is-resaltada")).toBe(true);
  });

  it("con el filtro sobre la propia pregunta territorial marca el área; con dos filtros dice a cuál responde", () => {
    const r = mapa(
      [["ate", "Ate (Vitarte)", "150103", 0.5, 210, "publicable"]],
      {
        avisos: [
          { codigo: "filtro_territorial_marcado", mensaje: "...", variables: ["M5_district"], codigos: ["ate"] },
          { codigo: "mapa_un_filtro", mensaje: "...", variables: ["M3_edu"] },
        ],
      },
    );
    pintar(Mapa, bMapa, r);
    expect(area("Ate")?.classList.contains("is-marcada")).toBe(true);
    expect(pie()).toContain("El mapa marca el área del filtro.");
    expect(pie()).toContain("El mapa aplica solo el primer filtro.");
  });

  it("burbujas: una por área con cifra, del tamaño de su valor, con transform", () => {
    pintar(Mapa, { ...bMapa, aspecto: { ...bMapa.aspecto, modo_mapa: "burbujas" } }, resultado);
    const burbujas = [...host.querySelectorAll<SVGCircleElement>("circle.tb-mapa-burbuja")];
    expect(burbujas).toHaveLength(2);
    expect(burbujas.every((c) => /scale\(/.test(c.style.transform))).toBe(true);
    // La mayor tiene el radio pleno: el tamaño es relativo a la mayor cifra publicada, no a 1.
    expect(burbujas.map((c) => c.style.transform)).toContain("scale(1.0000)");
    expect(host.querySelector(".tb-mapa-ley-burbujas")?.textContent).toContain("Tamaño: hasta");
  });
});

describe("rótulos que chocan", () => {
  it("la primera de la lista busca lugar más lejos, fuera de las áreas y sin placa encima del mapa; ninguna lleva número", () => {
    // San Martín de Porres encima de Ate: ningún rótulo cabe dentro sin tapar el área vecina. La primera busca lugar más
    // lejos, con su guía, fuera de las áreas; ya no va forzada con fondo encima de las vecinas, que tapaba el mapa (ítem
    // 23 del tablero, 2026-11-27).
    const ate = geo.areas.find((a) => a.codigo === "ate");
    const juntos: GeoDelTablero = { ...geo, areas: geo.areas.map((a) => (a.codigo === "smp" && ate ? { ...a, centro: ate.centro, anillos: ate.anillos } : a)) };
    const r = mapa([
      ["ate", "Ate (Vitarte)", "150103", 0.524, 210, "publicable"],
      ["smp", "San Martín de Porres", "150135", 0.617, 222, "publicable"],
    ]);
    pintar(Mapa, bMapa, r, ctx({ geo: juntos }));
    expect([...host.querySelectorAll(".tb-mapa-rot")].map((x) => x.textContent)).toEqual([`San Martín de Porres61.7${E}%`, `Ate (Vitarte)52.4${E}%`]);
    expect(host.querySelector('.tb-mapa-rot[data-ancla="smp"]')?.classList.contains("is-sobre-area")).toBe(false);
    expect(host.querySelector(".tb-mapa-numero")).toBeNull();
    expect(host.querySelector(".tb-mapa-numeros")?.textContent).toBe(`1San Martín de Porres61.7${E}%2Ate (Vitarte)52.4${E}%`);
  });
});

describe("lista del mapa y pie", () => {
  it("lista las 10 primeras y Otras (N) despliega el resto, que se desplaza en la caja de la lista", () => {
    const muchas = mapa(Array.from({ length: 13 }, (_, i): A => [`a${i}`, `Área ${i + 1}`, `9${i}`, 0.9 - i * 0.05, 200, "publicable"]));
    pintar(Mapa, bMapa, muchas);
    expect(host.querySelectorAll(".tb-mapa-numeros > li")).toHaveLength(10);
    const otras = host.querySelector<HTMLButtonElement>("button.tb-mapa-otras");
    expect(otras?.textContent).toBe("Otras (3)");
    expect(otras?.getAttribute("aria-expanded")).toBe("false");
    act(() => otras?.click());
    expect(host.querySelectorAll(".tb-mapa-numeros > li")).toHaveLength(13);
    expect(otras?.getAttribute("aria-expanded")).toBe("true");
    expect(otras?.textContent).toBe("Ver menos");
    // Desplegada, la lista no estira el bloque: se desplaza en su caja (tercera pasada, 2026-11-25).
    expect(host.querySelector(".tb-mapa-numeros")?.hasAttribute("data-tb-lista")).toBe(true);
  });

  it("el pie nombra lo que queda fuera del mapa en llano, sin la causa del motor", () => {
    const r = mapa([["ate", "Ate (Vitarte)", "150103", 0.5, 210, "publicable"]]);
    const t = r.territorio;
    if (!t) throw new Error("sin territorio");
    const conFuera: Resultado = { ...r, territorio: { ...t, sin_area: [{ codigo: "x1", etiqueta: "Lima provincias", ubigeo: null, motivo: "sin_ubigeo" }, { codigo: "x2", etiqueta: "En el extranjero", ubigeo: null, motivo: "sin_ubigeo" }] } };
    pintar(Mapa, bMapa, conFuera);
    expect(pie()).toContain("Fuera del mapa: Lima provincias y En el extranjero.");
    expect(pie()).not.toContain("código");
  });

  it("con más de tres áreas de base pequeña el pie no repite la cuenta que la leyenda dibuja con su trama", () => {
    const chicas = mapa([
      ...Array.from({ length: 4 }, (_, i): A => [`g${i}`, `Grande ${i + 1}`, `8${i}`, 0.3 + i * 0.1, 200, "publicable"]),
      ...Array.from({ length: 5 }, (_, i): A => [`c${i}`, `Chica ${i + 1}`, `9${i}`, 0.5, 12, "publicable", true]),
    ]);
    pintar(Mapa, bMapa, chicas);
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).toContain("5 de 9 áreas con menos de 30 casos");
    expect(pie()).not.toContain("Base reducida");
    // Con hasta tres, el pie las nombra: eso la leyenda no lo dice.
    pintar(Mapa, bMapa, resultado);
    expect(pie()).toContain("Base reducida en San Martín de Porres");
  });

  it("con un filtro puesto, el área sin casos lo dice", () => {
    pintar(Mapa, bMapa, resultado, ctx({ filtro: [{ variable: "M3_edu", codigo: "1" }] }));
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).toContain("Sin casos con este filtro");
  });
});

describe("mapa dentro de una lámina (E7, W6)", () => {
  it("sin rótulos ni números sobre el mapa: la lista dice cada área, así nada se monta al escalar", () => {
    const r = mapa([
      ["ate", "Ate (Vitarte)", "150103", 0.524, 210, "publicable"],
      ["smp", "San Martín de Porres", "150135", 0.617, 222, "publicable"],
    ]);
    pintar(Mapa, bMapa, r, ctx({ modo: "lamina" }));
    expect(host.querySelectorAll(".tb-mapa-rot")).toHaveLength(0);
    expect(host.querySelectorAll(".tb-mapa-numero")).toHaveLength(0);
    expect(host.querySelectorAll(".tb-mapa-numeros li")).toHaveLength(2);
  });

  it("cada área lleva su código para las anotaciones y el énfasis de la lámina", () => {
    pintar(Mapa, bMapa, resultado, ctx({ modo: "lamina" }));
    expect([...host.querySelectorAll<SVGPathElement>("path[data-ancla]")].map((p) => p.dataset.ancla).sort()).toEqual(
      [...host.querySelectorAll<SVGPathElement>("path.tb-mapa-area")].map((p) => p.dataset.ancla).sort(),
    );
    expect(host.querySelectorAll("path[data-ancla]").length).toBeGreaterThan(0);
  });
});

describe("mapa quieto en una lámina", () => {
  it("ni rueda, ni doble clic, ni teclas lo acercan: el clic y el pellizco son de la presentación", () => {
    pintar(Mapa, bMapa, resultado, ctx({ modo: "lamina" }));
    const zoom = () => host.querySelector<SVGGElement>(".tb-mapa-zoom")?.style.transform;
    const lienzo = host.querySelector<HTMLElement>(".tb-mapa-lienzo") as HTMLElement;
    const antes = zoom();
    const rueda = new WheelEvent("wheel", { deltaY: -120, bubbles: true, cancelable: true });
    act(() => {
      lienzo.dispatchEvent(rueda);
      lienzo.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true, cancelable: true }));
      host.querySelector("path.tb-mapa-area")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
    });
    expect(zoom()).toBe(antes);
    expect(rueda.defaultPrevented).toBe(false);
    expect(lienzo.hasAttribute("tabindex")).toBe(false);
  });
});

describe("mapa en modo estricto y estados del bloque", () => {
  it("un área sin dato se dibuja como tal, con su causa en la leyenda", () => {
    const r = mapa([
      ["ate", "Ate (Vitarte)", "150103", 0.5, 210, "publicable"],
      ["smp", "San Martín de Porres", "150135", null, 3, "suprimida"],
    ]);
    pintar(Mapa, bMapa, r);
    expect(area("San Martín")?.classList.contains("is-sin-dato")).toBe(true);
    expect(area("San Martín")?.getAttribute("aria-label")).toBe("San Martín de Porres: Menos de 5 casos");
    expect(host.querySelector(".tb-mapa-leyenda")?.textContent).toContain("Sin dato: menos de 5 casos");
  });

  it("sin territorio, sin contornos o sin la opción elegida, lo dice en su marco", () => {
    pintar(Mapa, bMapa, normalizarResultado({ medida: "frecuencia", variables: ["C1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 10, avisos: [], celdas: [] }));
    expect(texto()).toContain("Sin territorio");
    pintar(Mapa, bMapa, normalizarResultado({ medida: "frecuencia", variables: ["C1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 10, avisos: [], celdas: [] }), ctx({ modo: "editor" }));
    expect(texto()).toContain("El estudio no declara su pregunta territorial en Datos.");
    pintar(Mapa, bMapa, resultado, ctx({ geo: null }));
    expect(texto()).toContain("Sin contornos");
    pintar(Mapa, bMapa, mapa([["ate", "Ate (Vitarte)", "150103", null, 210, "publicable"]], { avisos: [{ codigo: "mapa_sin_cifra", mensaje: "..." }] }, null), ctx({ modo: "editor" }));
    expect(texto()).toContain("La opción que colorea el mapa se elige en el panel.");
  });

  it("el mapa y las áreas ordenadas tienen vista propia", () => {
    for (const t of ["mapa_cobertura", "mapa_resultado", "areas"] as const) expect(componenteDe(t).name).not.toBe("BloqueSinVista");
  });
});

describe("áreas ordenadas", () => {
  it("de mayor a menor; la sin casos al final con su causa; el resaltado del mapa la marca", () => {
    const b = bloqueDePrueba("areas", { variables: ["C1_negative"] }, { titulo: "Por distrito" });
    pintar(AreasOrdenadas, b, resultado, ctx(), { variable: "M5_district", codigo: "ate" });
    const filas = [...host.querySelectorAll(".tb-areas > li")];
    // El mismo orden que la lista del mapa: la de base pequeña va después aunque su cifra sea la mayor.
    expect(filas.map((f) => f.querySelector(".tb-barra-rot")?.textContent)).toEqual(["Ate (Vitarte)", "San Martín de Porres", "San Juan de Lurigancho"]);
    expect(filas[1].classList.contains("is-base-pequena")).toBe(true);
    expect(filas[2].querySelector(".tb-barra-causa")?.textContent).toBe("Sin casos");
    expect(filas[0].classList.contains("is-resaltado")).toBe(true);
    expect(filas[1].classList.contains("is-atenuado")).toBe(true);
  });

  it("con el filtro del lector sobre la pregunta territorial, marca su área y atenúa las demás", () => {
    const b = bloqueDePrueba("areas", { variables: ["C1_negative"] }, { titulo: "Por distrito" });
    pintar(AreasOrdenadas, b, resultado, ctx({ filtro: [{ variable: "M5_district", codigo: "smp" }] }));
    const filas = [...host.querySelectorAll(".tb-areas > li")];
    expect(filas.map((f) => [f.classList.contains("is-fijado"), f.classList.contains("is-atenuado")])).toEqual([[false, true], [true, false], [false, true]]);
  });

  it("sin bloque de mapa, ordena la frecuencia de la pregunta territorial", () => {
    const r = normalizarResultado({
      medida: "frecuencia", variables: ["M5_district"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [],
      celdas: [
        { codigo: "ate", etiqueta: "Ate (Vitarte)", segmento_codigo: null, segmento_etiqueta: null, valor: 0.164, n: null, denominador: null, estado: "publicable" },
        { codigo: "smp", etiqueta: "San Martín de Porres", segmento_codigo: null, segmento_etiqueta: null, valor: 0.173, n: null, denominador: null, estado: "publicable" },
      ],
    });
    const b = bloqueDePrueba("areas", { variables: ["M5_district"] }, { titulo: "Por distrito" });
    pintar(AreasOrdenadas, b, r, ctx({ territorio: { variable: "M5_district", nivel: "distrito", ambitos: [{ codigo: "ate", ubigeo: "150103" }] } }));
    expect([...host.querySelectorAll(".tb-areas .tb-barra-valor")].map((x) => x.textContent)).toEqual([`17.3${E}%`, `16.4${E}%`]);
    expect(pie()).toContain("Porcentaje de la muestra por distrito");
  });
});
