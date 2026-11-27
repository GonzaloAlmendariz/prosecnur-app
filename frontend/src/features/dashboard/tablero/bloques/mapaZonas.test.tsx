// @vitest-environment happy-dom
/**
 * Mapa por zonas (`MapaZonas.tsx`): cada área con el tono de su zona, las de fuera en gris y sin leyenda, y una barra
 * por zona con su conteo y su porcentaje. Los datos son inventados.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { normalizarGeo } from "../modelo/geo";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque } from "../modelo/tipos";
import { Mapa } from "./Mapa";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";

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
const area = (ubigeo: string, nombre: string, zona: string | null, x: number, y: number) => ({ ubigeo, nombre, estudio: zona !== null, zona, contorno: "limite", centro: [x, y], anillos: [cuadro(x, y)] });
const geo = normalizarGeo({
  nivel: "departamento",
  vista: [-77.2, -12.2, -76.8, -11.9],
  areas: [],
  avisos: [],
  zonas: {
    nivel: "distrito",
    vista: [-77.2, -12.2, -76.8, -11.9],
    grupos: [{ id: "centro", etiqueta: "Centro" }, { id: "este", etiqueta: "Este" }],
    areas: [area("150101", "LIMA", "centro", -77.05, -12.05), area("150103", "ATE", "este", -76.95, -12.05), area("150132", "SAN JUAN DE LURIGANCHO", "este", -77.0, -11.97), area("150117", "LOS OLIVOS", null, -77.1, -11.97)],
  },
});

const resultado = (zonas: Record<string, unknown> | null) => {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["nacimiento"], corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 400,
    avisos: [{ codigo: "categorias_sin_area", mensaje: "2 categorías de 'nacimiento' sin ubigeo declarado." }],
    celdas: [],
    territorio: { variable: "nacimiento", nivel: "departamento", cifra: { tipo: "cobertura" }, areas: [], sin_area: [], ...(zonas ? { zonas } : {}) },
  });
  if (!r) throw new Error("vacío");
  return r;
};
const zonas = {
  nivel: "distrito",
  base: 400,
  grupos: [
    { id: "centro", etiqueta: "Centro", valor: 0.44, n: 176, estado: "publicable" },
    { id: "este", etiqueta: "Este", valor: 0.56, n: 224, estado: "publicable" },
  ],
  avisos: [],
};

const bloque = (aspecto: Record<string, unknown> = {}): Bloque =>
  bloqueDePrueba("mapa_cobertura", { medida: "frecuencia", variables: ["nacimiento"] }, { modo_mapa: "zonas", formato: { decimales: 0 }, ...aspecto } as Bloque["aspecto"]);
const contexto = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba(), geo, ...extra });

function dibujar(z: Record<string, unknown> | null, ctx = contexto(), b = bloque()) {
  const carga: CargaDeBloque = { estado: "listo", resultado: resultado(z) };
  act(() => root.render(<Mapa bloque={b} carga={carga} contexto={ctx} resaltado={null} />));
}
const tono = (el: Element | null) => (el as HTMLElement | SVGElement | null)?.style.getPropertyValue("--tb-zona-color") ?? "";

describe("mapa por zonas", () => {
  it("cada área lleva el tono de su zona y la barra de la zona, el mismo", () => {
    dibujar(zonas);
    const areas = [...host.querySelectorAll("path.tb-zonas-area:not(.is-fuera)")];
    expect(areas.map((p) => [p.getAttribute("data-zona"), tono(p)])).toEqual([["centro", "var(--pulso-tablero-cat-1)"], ["este", "var(--pulso-tablero-cat-2)"], ["este", "var(--pulso-tablero-cat-2)"]]);
    const filas = [...host.querySelectorAll("li.tb-zonas-fila")];
    expect(filas.map((f) => [f.getAttribute("data-zona"), tono(f)])).toEqual([["centro", "var(--pulso-tablero-cat-1)"], ["este", "var(--pulso-tablero-cat-2)"]]);
  });

  it("el área fuera de las zonas va en gris, sin tono de zona, sin nombre y sin leyenda propia", () => {
    dibujar(zonas);
    const fuera = [...host.querySelectorAll("path.tb-zonas-area.is-fuera")];
    expect(fuera).toHaveLength(1);
    expect(tono(fuera[0])).toBe("");
    expect(fuera[0].querySelector("title")).toBeNull();
    expect(host.textContent).not.toMatch(/fuera de las zonas|sin zona|Los Olivos/i);
    expect(host.querySelectorAll("li.tb-zonas-fila")).toHaveLength(2);
  });

  it("la fila escribe conteo y porcentaje juntos y la barra no lleva pista ni texto", () => {
    dibujar(zonas);
    const cifras = [...host.querySelectorAll(".tb-zonas-cifra")].map((c) => c.textContent);
    expect(cifras).toEqual([`176 (44${E}%)`, `224 (56${E}%)`]);
    const barras = [...host.querySelectorAll<HTMLElement>(".tb-zonas-barra > s")];
    expect(barras.map((b) => b.textContent)).toEqual(["", ""]);
    // La más larga llena su lugar; la otra guarda la proporción.
    expect(barras.map((b) => Number(b.style.getPropertyValue("--tb-zona-ancho")))).toEqual([expect.closeTo(0.7857, 3), 1]);
    expect(host.querySelector(".tb-zonas-pista")).toBeNull();
  });

  it("sin conteo publicado la fila dice solo el porcentaje, con los decimales del bloque", () => {
    dibujar({ ...zonas, grupos: zonas.grupos.map((g) => ({ ...g, n: null })) }, contexto(), bloque({ formato: { decimales: 1 } }));
    expect([...host.querySelectorAll(".tb-zonas-cifra")].map((c) => c.textContent)).toEqual([`44.0${E}%`, `56.0${E}%`]);
  });

  it("los casos fuera de las zonas se dicen en una fila gris al final, y el aviso del motor llega al bloque en el editor", () => {
    const aviso = { codigo: "casos_sin_zona", mensaje: "8 casos en un área que no está en ninguna zona: Los Olivos. Siguen en la base." };
    dibujar({ ...zonas, sin_zona: { valor: 0.02, n: 8, estado: "publicable" }, avisos: [aviso] });
    const filas = [...host.querySelectorAll("li.tb-zonas-fila")];
    expect(filas).toHaveLength(3);
    expect(filas[2].classList.contains("is-fuera")).toBe(true);
    expect(filas[2].textContent).toContain(`8 (2${E}%)`);
    expect(tono(filas[2])).toBe("var(--pulso-tablero-cat-residual)");
  });

  it("los avisos del mapa por áreas no pasan a la forma por zonas", async () => {
    const { avisosDeLasZonas } = await import("./MapaZonas");
    const r = resultado({ ...zonas, avisos: [{ codigo: "casos_sin_zona", mensaje: "Hay casos." }] });
    expect(avisosDeLasZonas(r, r.territorio?.zonas ?? null).map((a) => a.codigo)).toEqual(["casos_sin_zona"]);
  });

  it("sin zonas declaradas el bloque dice qué falta y no dibuja", () => {
    dibujar(null);
    expect(host.querySelector(".tb-zonas")).toBeNull();
    expect(host.textContent).toContain("Sin zonas");
  });

  it("sin título propio el bloque no toma el nombre de la pregunta territorial; con título, manda el suyo", () => {
    dibujar(zonas);
    expect(host.textContent).toContain("Zonas por distrito");
    dibujar(zonas, contexto(), bloque({ titulo: "Zona de residencia" }));
    expect(host.textContent).toContain("Zona de residencia");
    expect(host.textContent).not.toContain("Zonas por distrito");
  });

  it("otra forma del mapa no pasa por aquí", () => {
    dibujar(zonas, contexto(), bloque({ modo_mapa: "burbujas" }));
    expect(host.querySelector(".tb-zonas")).toBeNull();
  });
});
