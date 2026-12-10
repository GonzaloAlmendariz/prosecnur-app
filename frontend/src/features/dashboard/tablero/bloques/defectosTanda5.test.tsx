// @vitest-environment happy-dom
/**
 * Defectos que el lead vio en las capturas de la tanda 4 de los bloques (2026-11-25): radar con cruce (ejes con el
 * tronco común repetido), tabla comparada partida (rótulos distintos en cada bloque y cortada callada), cruce apilado
 * que no usaba el alto de su celda, leyenda de la dona que sacaba el bloque de su caja, umbral de la base pequeña del
 * motor, mapa de calor con preguntas sin grupos, causa de una medida que no se parte por grupos, rótulos diminutos en
 * los mapas por grupo y clases de color con menos de dos áreas suficientes.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import type { AreaDelMapa, GeoDelTablero } from "../modelo/geo";
import { normalizarResultado } from "../modelo/normalizar";
import { proyectar } from "../modelo/proyeccion";
import type { Bloque, Resultado, TerritorioDelResultado } from "../modelo/tipos";
import { causaDeMedidaSinSegmento } from "./causas";
import { armarBateria } from "./comparado/bateria";
import { TablaComparada } from "./comparado/TablaComparada";
import { rotulosDelPanel } from "./comparado/MapasPorGrupo";
import { ROTULOS_DE_FILA } from "./cortePorPalabra";
import { FILA_SIN_GRUPOS, MapaCalor } from "./MapaCalor";
import { Mapa, sinEscalaDeColor, textoSinEscala } from "./Mapa";
import { umbralDeBasePequena } from "./mapaClases";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { Radar } from "./Radar";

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

const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado, contexto: ContextoDeBloque = contextoDePrueba()) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={null} />));
const hoja = (nombre: string) => readFileSync(resolve(__dirname, nombre), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const CONFIANZA = [
  ["A1", "¿Cuánta confianza tiene usted en la policía nacional para atender una denuncia en la comisaría de su distrito?"],
  ["A2", "¿Cuánta confianza tiene usted en la municipalidad de su distrito para resolver los problemas del barrio?"],
  ["A3", "¿Cuánta confianza tiene usted en el poder judicial para resolver los conflictos de manera imparcial y oportuna?"],
  ["A4", "¿Cuánta confianza tiene usted en las juntas vecinales para organizar la seguridad de las calles de noche?"],
  ["A5", "¿Cuánta confianza tiene usted en los medios de comunicación locales para informar sin favorecer a nadie?"],
] as const;
const GRUPOS: [string, string, number][] = [["1", "Hombre", 640], ["2", "Mujer", 643]];

/** Una parte por pregunta; con `grupos`, partida por ellos; `sinGrupos` deja esas partes sin partir. */
function partes(grupos: [string, string, number][] | null, sinGrupos: readonly string[] = []): Resultado {
  const parte = (v: string, k: number) => {
    const partida = grupos && !sinGrupos.includes(v);
    return {
      medida: partida ? "cruce" : "frecuencia", variables: [v], cruce: partida ? "SEG" : null, corte: [], ponderado: false, escala: "proporcion",
      orden_filas: "cuestionario", proporciones_suman_uno: !partida, base: 1283, avisos: [],
      celdas: partida
        ? grupos.flatMap(([sc, se, base], j) => [["3", "Algo"], ["4", "Bastante"]].map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: i ? 0.3 + j / 10 + k / 100 : 0.2, n: null, denominador: base, estado: "publicable" })))
        : [["3", "Algo"], ["4", "Bastante"]].map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: null, segmento_etiqueta: null, valor: i ? 0.3 + k / 100 : 0.2, n: null, denominador: 1283, estado: "publicable" })),
    };
  };
  const r = normalizarResultado({
    ...parte("A1", 0), medida: grupos ? "cruce" : "frecuencia", variables: CONFIANZA.map(([v]) => v), base: null, celdas: [],
    partes: CONFIANZA.map(([v, e], k) => ({ clave: v, etiqueta: e, resultado: parte(v, k) })),
  });
  if (!r) throw new Error("vacío");
  return r;
}

describe("B1, radar con cruce", () => {
  it("cada eje y cada fila de la lista llevan la parte que distingue a su pregunta, con el enunciado entero en title", () => {
    const b = bloqueDePrueba("radar", { medida: "cruce", variables: CONFIANZA.map(([v]) => v), cruce: "SEG" }, { codigo: "4" });
    pintar(Radar, b, partes(GRUPOS));
    const ejes = [...host.querySelectorAll(".tb-radar-rot > span")].map((e) => e.textContent);
    expect(ejes).toEqual(["Policía nacional", "Municipalidad de su distrito", "Poder judicial", "Juntas vecinales", "Medios de comunicación locales"]);
    expect(ejes.some((t) => t?.startsWith("Confianza tiene"))).toBe(false);
    const lista = [...host.querySelectorAll(".tb-radar-valores > li > span")];
    expect(lista.map((e) => e.textContent)).toEqual(ejes);
    expect(lista[0].getAttribute("title")).toBe(CONFIANZA[0][1]);
  });

  it("la hoja: la lista cede (a lo sumo un tercio) y en angosto va debajo con el dibujo primero", () => {
    const css = hoja("bloques.css");
    expect(css).toMatch(/\.tb-radar \{[^}]*grid-template-columns: minmax\(180px, 1fr\) fit-content\(min\(30%, 280px\)\)/);
    expect(css).toMatch(/@container tbcuerpo \(max-width: 560px\) \{\s*\.tb-radar \{ grid-template-columns: minmax\(0, 1fr\); grid-template-rows: minmax\(160px, 1fr\) minmax\(64px, max-content\)/);
  });
});

describe("B2, tabla comparada partida", () => {
  it("cada fila lleva la parte que distingue a su pregunta, la misma en los dos bloques, y el marco se desplaza a la vista", () => {
    const b = bloqueDePrueba("tabla", { medida: "cruce", variables: CONFIANZA.map(([v]) => v), cruce: "SEG" }, { codigo: "4" });
    const cruce = partes(GRUPOS);
    const bat = armarBateria(cruce, partes(null), b, { insuficiente: 30 }, {});
    if (!bat) throw new Error("sin batería");
    act(() => root.render(<TablaComparada bloque={b} carga={{ estado: "listo", resultado: cruce }} contexto={contextoDePrueba()} resaltado={null} datos={bat.datos} r={bat.r} />));
    const filas = [...host.querySelectorAll(".tb-tabla-cmp-rot")];
    expect(filas.map((f) => f.textContent)).toEqual(["Policía nacional", "Municipalidad de su distrito", "Poder judicial", "Juntas vecinales", "Medios de comunicación locales"]);
    expect(filas[0].getAttribute("title")).toBe(CONFIANZA[0][1]);
    expect(host.querySelector(".tb-tabla-cmp-marco")?.hasAttribute("data-tb-lista")).toBe(true);
    // Cada tabla reparte su ancho entre sus propias columnas.
    expect(host.querySelector<HTMLElement>("table.tb-tabla-cmp")?.style.getPropertyValue("--tb-cols")).toBe("3");
  });
});

describe("B3, cruce apilado en una celda", () => {
  it("las filas se reparten el alto con su ritmo hasta un tope, como la escala", () => {
    const css = hoja("bloques.css");
    expect(css).toMatch(/:where\(\.tb-celda, \.tablero-celda-contenido\) \.tb-cruce \{[^}]*flex: 100 1 auto;[^}]*max-height: calc\(var\(--tb-filas, 4\) \* 80px\);[^}]*grid-auto-rows: minmax\(min-content, 1fr\);/);
  });
});

describe("B4, leyenda de la dona", () => {
  it("va en dos líneas con el recorte que distingue a cada opción, también en la página", () => {
    expect(ROTULOS_DE_FILA).toContain(".tb-dona-ley-rot");
    const css = hoja("bloques.css");
    const desbloqueo = /\.tb-celda :is\(([^)]*)\) \{\s*display: block;\s*-webkit-line-clamp: unset;/.exec(css);
    expect(desbloqueo?.[1]).toBeDefined();
    expect(desbloqueo?.[1]).not.toContain("tb-dona-ley-rot");
  });
});

const TERRITORIO = (extra: Record<string, unknown>, areas: [string, string, number | null, number, boolean][]) => {
  const r = normalizarResultado({
    medida: "cruce", variables: ["C1"], cruce: "M5", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 640, avisos: [], celdas: [],
    territorio: {
      variable: "M5", nivel: "distrito", cifra: { tipo: "codigo", codigo: "1" },
      areas: areas.map(([codigo, ubigeo, valor, base, chica]) => ({ codigo, etiqueta: codigo.toUpperCase(), ubigeo, valor, n: null, base, estado: "publicable", base_pequena: chica, centro: null })),
      sin_area: [],
      ...extra,
    },
  });
  if (!r?.territorio) throw new Error("vacío");
  return r;
};
const CUENTAS = { opciones: 3, opciones_en_mapa: 3, opciones_fuera: 0, areas_territorio: 3, areas_dibujadas: 3, areas_con_casos: 3, areas_con_cifra: 3, areas_base_pequena: 3 };

describe("B5, umbral de la base pequeña del motor", () => {
  it("normalizar conserva cuentas.umbral_base_pequena y la leyenda lo usa antes que el del documento", () => {
    const r = TERRITORIO({ umbral: null, cuentas: { ...CUENTAS, umbral_base_pequena: 50 } }, [["a", "150101", 0.4, 20, true]]);
    const t = r.territorio as TerritorioDelResultado;
    expect(t.cuentas?.umbral_base_pequena).toBe(50);
    expect(umbralDeBasePequena(t, 30)).toBe(50);
    const anterior = TERRITORIO({ cuentas: CUENTAS }, [["a", "150101", 0.4, 20, true]]).territorio as TerritorioDelResultado;
    expect(anterior.cuentas && "umbral_base_pequena" in anterior.cuentas).toBe(false);
    expect(umbralDeBasePequena(anterior, 30)).toBe(30);
  });
});

describe("B6, mapa de calor con preguntas sin grupos", () => {
  it("la fila de la pregunta que llegó sin partir lo dice en lugar de quedar en blanco", () => {
    const b = bloqueDePrueba("mapa_calor", { medida: "cruce", variables: CONFIANZA.map(([v]) => v), cruce: "SEG" }, { codigo: "4" });
    pintar(MapaCalor, b, partes(GRUPOS, ["A2"]));
    const avisos = [...host.querySelectorAll(".tb-calor-celda.is-sin-grupos")];
    expect(avisos.map((a) => a.textContent)).toEqual([FILA_SIN_GRUPOS]);
    expect(avisos[0].closest(".tb-calor-fila")?.querySelector(".tb-calor-rot")?.textContent).toContain("municipalidad");
  });
});

describe("B7, una medida que no se parte por grupos", () => {
  it("dice su causa en llano, por medida", () => {
    expect(causaDeMedidaSinSegmento({ medida: "media" })).toBe("Un promedio no se parte por grupos en este bloque.");
    expect(causaDeMedidaSinSegmento({ medida: "conteo" })).toBe("Un conteo de casos no se parte por grupos en este bloque.");
    expect(causaDeMedidaSinSegmento({ variable: "M5" })).toBe("El mapa de cobertura cuenta los casos por área y no se parte por grupos.");
    expect(causaDeMedidaSinSegmento({})).toBe("Esta cifra no se parte por grupos en este bloque.");
  });
});

describe("B8, rótulos de los mapas por grupo", () => {
  const cuadro = (x: number, y: number, l: number) => [x, y, x + l, y, x + l, y + l, x, y + l];
  const areas: AreaDelMapa[] = [
    { ubigeo: "1", nombre: "GRANDE", estudio: true, codigo: "g", contorno: "limite", centro: [-77.0, -12.0], anillos: [cuadro(-77.1, -12.1, 0.2)] },
    { ubigeo: "2", nombre: "VECINA", estudio: true, codigo: "v", contorno: "limite", centro: [-77.0, -12.0], anillos: [cuadro(-77.05, -12.05, 0.1)] },
    { ubigeo: "3", nombre: "LEJANA", estudio: true, codigo: "l", contorno: "limite", centro: [-76.6, -12.0], anillos: [cuadro(-76.7, -12.1, 0.2)] },
  ];
  const t = TERRITORIO({}, [["g", "1", 0.4, 200, false], ["v", "2", 0.5, 200, false], ["l", "3", 0.6, 200, false]]).territorio as TerritorioDelResultado;
  const porUbigeo = new Map(t.areas.map((a) => [a.ubigeo, a]));
  const p = proyectar([-77.2, -12.2, -76.4, -11.8], 600, 300);
  it("dos rótulos que se pisarían dejan solo el del área mayor", () => {
    const r = rotulosDelPanel(areas, porUbigeo, t, [], p, 600, false);
    expect(r.map((x) => x.ubigeo).sort()).toEqual(["1", "3"]);
  });
  it("en un panel chico, donde la letra no llega a leerse, el mapa va sin rótulos", () => {
    expect(rotulosDelPanel(areas, porUbigeo, t, [], p, 120, true)).toEqual([]);
  });
});

describe("B9, clases del mapa con menos de dos áreas suficientes", () => {
  const cuadro = (x: number, y: number) => [x, y, x + 0.05, y, x + 0.05, y + 0.05, x, y + 0.05];
  const geo: GeoDelTablero = {
    nivel: "distrito", procedencia: null, vista: [-77.2, -12.2, -76.8, -11.9], territorio: null, avisos: [],
    areas: [
      { ubigeo: "150101", nombre: "A", estudio: true, codigo: "a", contorno: "limite", centro: [-77.0, -12.0], anillos: [cuadro(-77.0, -12.0)] },
      { ubigeo: "150102", nombre: "B", estudio: true, codigo: "b", contorno: "limite", centro: [-76.9, -12.0], anillos: [cuadro(-76.9, -12.0)] },
      { ubigeo: "150103", nombre: "C", estudio: true, codigo: "c", contorno: "limite", centro: [-77.1, -12.0], anillos: [cuadro(-77.1, -12.0)] },
    ],
  };
  const r = TERRITORIO({ umbral: 30, cuentas: { ...CUENTAS, areas_base_pequena: 2, umbral_base_pequena: 30 } }, [["a", "150101", 0.4, 120, false], ["b", "150102", 0.9, 4, true], ["c", "150103", 0.2, 12, true]]);
  it("sin escala de color: todas las áreas con trama y la leyenda dice por qué", () => {
    const t = r.territorio as TerritorioDelResultado;
    expect(sinEscalaDeColor(t, "cifra", 30)).toBe(1);
    pintar(Mapa, bloqueDePrueba("mapa_resultado", { variables: ["C1"] }, { titulo: "Mensajes", codigo: "1" }), r, { ...contextoDePrueba(), geo });
    const conTono = [...host.querySelectorAll<SVGElement>("path.tb-mapa-area")].filter((a) => a.style.getPropertyValue("--tb-mapa-tono"));
    expect(conTono).toHaveLength(0);
    expect(host.querySelector(".tb-mapa-ley-sin-escala")?.textContent).toBe(textoSinEscala(1, 30));
    expect(textoSinEscala(1, 30)).toBe("Sin escala de color: solo 1 área llega a 30 casos");
    expect(textoSinEscala(0, 30)).toBe("Sin escala de color: ningún área llega a 30 casos");
  });
  it("con dos áreas suficientes o más, las clases siguen", () => {
    const dos = TERRITORIO({ umbral: 30 }, [["a", "150101", 0.4, 120, false], ["b", "150102", 0.9, 80, false], ["c", "150103", 0.2, 12, true]]);
    expect(sinEscalaDeColor(dos.territorio as TerritorioDelResultado, "cifra", 30)).toBeNull();
  });
});
