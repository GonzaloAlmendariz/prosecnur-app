// @vitest-environment happy-dom
/**
 * Integraciones de las etapas E5 y E6 entre los dos carriles (tanda de integración):
 * - colores por lista: con la lista de cada pregunta en el contexto, la misma opción
 *   toma el mismo color en Dona, Escala y Cruce; las barras, la tabla, el mapa de
 *   calor, el radar y una línea sola lo toman solo si el analista eligió colores
 *   para la lista; sin la lista (el visor publicado) queda el color de partida;
 * - permisos del lector en las acciones del bloque;
 * - el mapa dice la causa cuando los contornos no llegan;
 * - rótulos del mapa: en un mapa angosto el que pisa al vecino va numerado.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { contextoDeBloque, type BloqueProps, type CargaDeBloque, type ContextoDeBloque, type ListasDePreguntas } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, PaletasDeBase, Resultado } from "../modelo/tipos";
import { normalizarTablero } from "../modelo/normalizar";
import { Barras } from "./Barras";
import { Cruce } from "./Cruce";
import { Dona } from "./Dona";
import { Escala } from "./Escala";
import { Mapa } from "./Mapa";
import { MapaCalor } from "./MapaCalor";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { Tabla } from "./Tabla";
import { alturasDeLosNumeros, cajaDeRotulo, rotulosSinPisarse } from "./territorio";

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

const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado | null, contexto: ContextoDeBloque) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={null} />));
const tono = (el: Element | null | undefined) => (el as HTMLElement | null)?.style.getPropertyValue("--tb-tono") ?? "";

// La lista "acuerdo" (no confirmada como escala) la comparten A1 y A7; "nivel" es la del segmento.
const listas: ListasDePreguntas = {
  P1: { lista: "acuerdo", escala: false, opciones: ["1", "2", "3"] },
  A1: { lista: "acuerdo", escala: false, opciones: ["1", "2", "3"] },
  A7: { lista: "acuerdo", escala: false, opciones: ["1", "2", "3"] },
  M3_edu: { lista: "nivel", escala: false, opciones: ["1", "2"] },
};
// Arena (tono 7) para "En desacuerdo", que de partida sería índigo (tono 2).
const elegidos: PaletasDeBase = { acuerdo: { "3": "#ddcc77" } };
const ctx = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba(), listas, ...extra });

const frecuencia = resultadoDePrueba("frecuencia", 400, [
  ["1", "De acuerdo", 0.5, null, "publicable"],
  ["2", "Ni uno ni otro", 0.3, null, "publicable"],
  ["3", "En desacuerdo", 0.2, null, "publicable"],
]);

describe("colores por lista", () => {
  it("la dona pinta cada opción con el color de su lista y respeta el color elegido", () => {
    const b = bloqueDePrueba("dona", { variables: ["P1"] });
    pintar(Dona, b, frecuencia, ctx());
    const ley = [...host.querySelectorAll(".tb-dona-ley > li")].map(tono);
    expect(ley).toEqual(["var(--pulso-sig-capsula-texto)", "var(--pulso-mapa-viv-4)", "var(--pulso-sig-trama)"]);
    pintar(Dona, b, frecuencia, ctx({ paletas: elegidos }));
    expect(tono(host.querySelectorAll(".tb-dona-ley > li")[2])).toBe("var(--pulso-mapa-tono-7)");
    expect(tono(host.querySelectorAll(".tb-dona-arco")[2])).toBe("var(--pulso-mapa-tono-7)");
  });

  it("sin la lista de la pregunta (el visor publicado) cada bloque queda con su color de partida", () => {
    const b = bloqueDePrueba("dona", { variables: ["P1"] });
    pintar(Dona, b, frecuencia, { ...contextoDePrueba(), paletas: elegidos });
    expect(tono(host.querySelectorAll(".tb-dona-ley > li")[2])).toBe("var(--pulso-sig-trama)");
  });

  it("la escala usa la paleta de escala en una lista confirmada como escala, en la leyenda y en los tramos", () => {
    const b = bloqueDePrueba("escala", { variables: ["P1"] });
    const conEscala: ListasDePreguntas = { P1: { lista: "acuerdo", escala: true, opciones: ["1", "2", "3"] } };
    pintar(Escala, b, frecuencia, ctx({ listas: conEscala }));
    const ley = [...host.querySelectorAll(".tb-escala-ley > li")].map(tono);
    expect(ley).toEqual(["var(--pulso-nse-4)", "var(--pulso-nse-0)", "var(--pulso-mapa-tono-0)"]);
  });

  it("la misma opción tiene el mismo color en la dona y en el cruce, y el segmento toma los de su propia lista", () => {
    const cruce = normalizarResultado({
      medida: "cruce", variables: ["A7"], cruce: "M3_edu", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
      proporciones_suman_uno: null, base: 600, avisos: [],
      celdas: [
        ["1", "De acuerdo", "1", "Primaria", 0.5], ["2", "Ni uno ni otro", "1", "Primaria", 0.3], ["3", "En desacuerdo", "1", "Primaria", 0.2],
        ["1", "De acuerdo", "2", "Secundaria", 0.4], ["2", "Ni uno ni otro", "2", "Secundaria", 0.4], ["3", "En desacuerdo", "2", "Secundaria", 0.2],
      ].map(([codigo, etiqueta, s, se, valor]) => ({ codigo, etiqueta, segmento_codigo: s, segmento_etiqueta: se, valor, n: null, denominador: 300, estado: "publicable" })),
    });
    if (!cruce) throw new Error("vacío");
    const b = bloqueDePrueba("cruce", { medida: "cruce", variables: ["A7"], cruce: "M3_edu" });
    pintar(Cruce, b, cruce, ctx({ paletas: elegidos }));
    expect([...host.querySelectorAll(".tb-escala-ley > li")].map(tono)).toEqual(["var(--pulso-sig-capsula-texto)", "var(--pulso-mapa-viv-4)", "var(--pulso-mapa-tono-7)"]);
    pintar(Cruce, { ...b, aspecto: { modo_cruce: "agrupadas" } }, cruce, ctx({ paletas: elegidos }));
    expect([...host.querySelectorAll(".tb-escala-ley > li")].map(tono)).toEqual(["var(--pulso-sig-capsula-texto)", "var(--pulso-mapa-viv-2)"]);
  });

  it("las barras y la tabla quedan de un tono hasta que el analista elige colores para la lista", () => {
    const b = bloqueDePrueba("barras", { variables: ["P1"] });
    pintar(Barras, b, frecuencia, ctx());
    const barra = (i: number) => (host.querySelectorAll(".tb-barra")[i] as HTMLElement).style.getPropertyValue("--tb-barra");
    expect(barra(2)).toBe("");
    pintar(Barras, b, frecuencia, ctx({ paletas: elegidos }));
    expect([barra(0), barra(2)]).toEqual(["var(--pulso-sig-capsula-texto)", "var(--pulso-mapa-tono-7)"]);
    const t = bloqueDePrueba("tabla", { variables: ["P1"] });
    pintar(Tabla, t, frecuencia, ctx());
    expect(host.querySelector(".tb-tabla-muestra")).toBeNull();
    pintar(Tabla, t, frecuencia, ctx({ paletas: elegidos }));
    expect([...host.querySelectorAll(".tb-tabla-muestra")].map(tono)).toEqual(["var(--pulso-sig-capsula-texto)", "var(--pulso-mapa-viv-4)", "var(--pulso-mapa-tono-7)"]);
  });

  it("el mapa de calor va hacia el color de la opción que compara cuando la lista tiene colores elegidos", () => {
    const parte = (v: string) => ({
      clave: v,
      resultado: {
        medida: "cruce", variables: [v], cruce: "M3_edu", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
        proporciones_suman_uno: null, base: 600, avisos: [],
        celdas: [["3", "En desacuerdo", "1", "Primaria", 0.2], ["3", "En desacuerdo", "2", "Secundaria", 0.4]].map(([codigo, etiqueta, s, se, valor]) => ({
          codigo, etiqueta, segmento_codigo: s, segmento_etiqueta: se, valor, n: null, denominador: 300, estado: "publicable",
        })),
      },
    });
    const r = normalizarResultado({ medida: "cruce", variables: ["A1", "A7"], cruce: "M3_edu", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: null, avisos: [], celdas: [], partes: [parte("A1"), parte("A7")] });
    const b = bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1", "A7"], cruce: "M3_edu" }, { codigo: "3" });
    const calor = () => (host.querySelector(".tb-calor") as HTMLElement).style.getPropertyValue("--tb-calor-tono");
    pintar(MapaCalor, b, r, ctx());
    expect(calor()).toBe("");
    pintar(MapaCalor, b, r, ctx({ paletas: elegidos }));
    expect(calor()).toBe("var(--pulso-mapa-tono-7)");
  });

  it("quien monta la vista pasa las listas al contexto de cada bloque", () => {
    const tablero = normalizarTablero({ schema: "tablero/v1", revision: 1, paginas: [] });
    const c = contextoDeBloque({ tablero, filtro: [], modo: "lector", movimientoReducido: true, listas, errorDeGeo: "Sin cartografía." });
    expect(c.listas).toBe(listas);
    expect(c.errorDeGeo).toBe("Sin cartografía.");
  });
});

describe("permisos del lector en las acciones del bloque", () => {
  it("sin el permiso de imagen el bloque no ofrece Imagen del bloque", () => {
    const b = bloqueDePrueba("barras", { variables: ["P1"] });
    pintar(Barras, b, frecuencia, ctx({ entregarImagen: () => undefined }));
    expect(host.querySelector("button[aria-label='Imagen del bloque']")).not.toBeNull();
    pintar(Barras, { ...b, interaccion: { lector: { imagen: false } } }, frecuencia, ctx({ entregarImagen: () => undefined }));
    expect(host.querySelector("button[aria-label='Imagen del bloque']")).toBeNull();
  });
});

describe("mapa sin contornos", () => {
  it("dice la causa en llano cuando el motor no pudo armar el mapa", () => {
    const r = normalizarResultado({
      medida: "frecuencia", variables: ["M5_district"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario",
      proporciones_suman_uno: true, base: 600, avisos: [], celdas: [],
      territorio: { variable: "M5_district", nivel: "distrito", cifra: { tipo: "cobertura" }, areas: [], sin_area: [] },
    });
    const b = bloqueDePrueba("mapa_cobertura", { variables: ["M5_district"] });
    pintar(Mapa, b, r, ctx({ errorDeGeo: "Ninguna opción tiene contorno en la cartografía disponible para este nivel." }));
    expect(host.textContent).toContain("No se pudo dibujar el mapa");
    expect(host.textContent).toContain("Ninguna opción tiene contorno");
    expect(host.textContent).not.toContain("Cargando el mapa");
  });
});

describe("filtro del lector sobre la pregunta territorial", () => {
  const cuadro = (x: number, y: number) => [x, y, x + 0.05, y, x + 0.05, y + 0.05, x, y + 0.05];
  const geo = {
    nivel: "distrito" as const,
    procedencia: null,
    vista: [-77.2, -12.2, -76.8, -11.9] as [number, number, number, number],
    areas: [
      { ubigeo: "150103", nombre: "ATE", estudio: true, codigo: "ate", contorno: "limite" as const, centro: [-76.92, -12.02] as [number, number], anillos: [cuadro(-76.95, -12.05)] },
      { ubigeo: "150117", nombre: "LOS OLIVOS", estudio: true, codigo: "olivos", contorno: "limite" as const, centro: [-77.07, -11.97] as [number, number], anillos: [cuadro(-77.1, -12.0)] },
    ],
    territorio: null,
    avisos: [],
  };
  const territorio = { variable: "M5_district", nivel: "distrito" as const, ambitos: [{ codigo: "ate", ubigeo: "150103" }, { codigo: "olivos", ubigeo: "150117" }] };
  const mapa = normalizarResultado({
    medida: "cruce", variables: ["C1_negative"], cruce: "M5_district", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 640, avisos: [], celdas: [],
    territorio: {
      variable: "M5_district", nivel: "distrito", cifra: { tipo: "codigo", codigo: "1" },
      areas: [
        { codigo: "ate", etiqueta: "Ate (Vitarte)", ubigeo: "150103", valor: 0.52, n: null, base: 210, estado: "publicable", base_pequena: false, centro: null },
        { codigo: "olivos", etiqueta: "Los Olivos", ubigeo: "150117", valor: 0.41, n: null, base: 204, estado: "publicable", base_pequena: false, centro: null },
      ],
      sin_area: [],
    },
  });
  const b = bloqueDePrueba("mapa_resultado", { variables: ["C1_negative"] }, {
    titulo: "En comparación con el año pasado, ¿cree que los mensajes negativos sobre personas refugiadas han aumentado?",
    codigo: "1",
  });
  it("marca el área del filtro aunque el motor no lo reciba (el mapa muestra todas las áreas)", () => {
    pintar(Mapa, b, mapa, ctx({ geo, territorio, filtro: [{ variable: "M5_district", codigo: "olivos" }] }));
    expect(host.querySelector('path[aria-label^="Los Olivos"]')?.classList.contains("is-marcada")).toBe(true);
    expect(host.querySelector('path[aria-label^="Ate"]')?.classList.contains("is-marcada")).toBe(false);
  });
  it("la medida del mapa nombra la pregunta con el recorte de su enunciado, no con la palabra Resultado", () => {
    pintar(Mapa, b, mapa, ctx({ geo, territorio }));
    const radios = [...host.querySelectorAll('.tb-mapa-medida [role="radio"]')].map((x) => x.textContent);
    expect(radios[0]).toBe("Casos");
    expect(radios[1]).not.toBe("Resultado");
  });
});

describe("rótulos del mapa", () => {
  // Dos áreas vecinas, a 60 unidades de lienzo en horizontal y 20 en vertical (Ate y Santa Anita, por ejemplo).
  const candidatos = [
    { clave: "a", numero: 1, x: 300, y: 200, nombre: "San Juan de Lurigancho", texto: "52.4 %" },
    { clave: "b", numero: 2, x: 360, y: 220, nombre: "Santa Anita", texto: "41.0 %" },
  ];
  it("en un mapa ancho los dos se escriben; en uno angosto el segundo va numerado", () => {
    expect([...rotulosSinPisarse(candidatos, 1200, 600).values()]).toEqual([null, null]);
    expect([...rotulosSinPisarse(candidatos, 330, 600).values()]).toEqual([null, 2]);
  });
  it("el número de un rótulo que no cabe baja si en el centro de su área taparía un rótulo escrito", () => {
    const numeros = rotulosSinPisarse(candidatos, 330, 600);
    const centros = new Map([["a", { x: 300, y: 200 }], ["b", { x: 310, y: 205 }]]);
    const y = alturasDeLosNumeros(candidatos, numeros, centros, 330, 600).get("b") ?? 0;
    const caja = cajaDeRotulo(candidatos[0].nombre, candidatos[0].texto, 330, 600);
    expect(y).toBeGreaterThan(200 + caja.alto / 2);
  });
  it("la caja del rótulo crece en el lienzo cuando el mapa se dibuja más angosto", () => {
    expect(cajaDeRotulo("Ate", "52 %", 300, 600).ancho).toBeGreaterThan(cajaDeRotulo("Ate", "52 %", 600, 600).ancho);
  });
});
