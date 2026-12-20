// @vitest-environment happy-dom
/**
 * El estilo del bloque se pinta igual en el lienzo, en la vista previa, en el tablero publicado y en una lámina: el
 * marco lleva `data-estilo` y la hoja compartida hace el resto. El título de sección es un texto sin caja.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ModoDeVista } from "../modelo/contratoVista";
import { Cifra } from "./Cifra";
import { Texto } from "./Texto";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";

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

const CIFRAS = resultadoDePrueba("frecuencia", 400, [["1", "Sí", 0.6, 240, "publicable"], ["2", "No", 0.4, 160, "publicable"]]);
const hojaDeEstilos = () => readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "estilos.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const MODOS: ModoDeVista[] = ["editor", "lector", "lamina"];
const marco = () => host.querySelector<HTMLElement>(".tb-bloque");

describe("estilo del bloque en el marco", () => {
  it.each(MODOS)("el destacado llega al marco en modo %s", (modo) => {
    for (const estilo of ["destacado"]) {
      const b = bloqueDePrueba("cifra", {}, { estilo });
      act(() => root.render(<Cifra bloque={b} carga={{ estado: "listo", resultado: CIFRAS }} contexto={{ ...contextoDePrueba(), modo }} resaltado={null} />));
      expect(marco()?.dataset.estilo).toBe(estilo);
    }
  });

  it("todo bloque de datos va en tarjeta: la hoja no quita el fondo más que al título de sección", () => {
    const sinFondo = [...hojaDeEstilos().matchAll(/([^{}]+)\{[^}]*background:\s*transparent[^}]*\}/g)].map((m) => m[1].trim());
    expect(sinFondo).toHaveLength(1);
    expect(sinFondo[0]).toContain(".tb-seccion");
    expect(hojaDeEstilos()).not.toContain("sin_marco");
  });

  it("la tarjeta de siempre no lleva marca", () => {
    act(() => root.render(<Cifra bloque={bloqueDePrueba("cifra")} carga={{ estado: "listo", resultado: CIFRAS }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(marco()?.hasAttribute("data-estilo")).toBe(false);
  });
});

describe("color del bloque", () => {
  it("el tono elegido llega al marco; el de partida y un tipo sin serie única no llevan marca", () => {
    const pintarCifra = (aspecto: Record<string, number>) =>
      act(() => root.render(<Cifra bloque={bloqueDePrueba("cifra", {}, aspecto)} carga={{ estado: "listo", resultado: CIFRAS }} contexto={contextoDePrueba()} resaltado={null} />));
    pintarCifra({ color: 3 });
    expect(marco()?.dataset.color).toBe("3");
    pintarCifra({ color: 1 });
    expect(marco()?.hasAttribute("data-color")).toBe(false);
    pintarCifra({ color: 9 });
    expect(marco()?.hasAttribute("data-color")).toBe(false);
    act(() => root.render(<Texto bloque={bloqueDePrueba("texto", {}, { texto: "Nota", color: 3 })} carga={{ estado: "listo", resultado: null }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(marco()?.hasAttribute("data-color")).toBe(false);
  });
});

describe("título de sección", () => {
  const seccion = (aspecto: Record<string, string>) => bloqueDePrueba("texto", {}, { estilo: "seccion", ...aspecto });
  const pintar = (aspecto: Record<string, string>, modo: ModoDeVista = "lector") =>
    act(() => root.render(<Texto bloque={seccion(aspecto)} carga={{ estado: "listo", resultado: null }} contexto={{ ...contextoDePrueba(), modo }} resaltado={null} />));

  it("pinta el título como encabezado y el subtítulo debajo, sin cabecera de tarjeta ni pie", () => {
    pintar({ titulo: "Vida universitaria", subtitulo: "Uso del campus y actividades" });
    expect(marco()?.dataset.estilo).toBe("seccion");
    expect(host.querySelector("h2.tb-seccion-titulo")?.textContent).toBe("Vida universitaria");
    expect(host.querySelector(".tb-seccion-apoyo")?.textContent).toBe("Uso del campus y actividades");
    expect(host.querySelector(".tb-bloque-cab")).toBeNull();
    expect(host.querySelector(".tb-bloque-pie")).toBeNull();
    expect(marco()?.getAttribute("aria-labelledby")).toBe(host.querySelector("h2")?.id);
  });

  it("sin subtítulo no deja un párrafo vacío", () => {
    pintar({ titulo: "Perfil" });
    expect(host.querySelector(".tb-seccion-apoyo")).toBeNull();
  });

  it("sin título dice que falta, y dónde se escribe solo en el editor", () => {
    pintar({}, "editor");
    expect(host.textContent).toContain("Sin título");
    expect(host.textContent).toContain("El título se escribe en el panel.");
    pintar({}, "lector");
    expect(host.textContent).toContain("Sin título");
    expect(host.textContent).not.toContain("en el panel");
  });

  it("un texto sin ese estilo sigue siendo un texto", () => {
    act(() => root.render(<Texto bloque={bloqueDePrueba("texto", {}, { texto: "Una nota." })} carga={{ estado: "listo", resultado: null }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(host.querySelector(".tb-seccion-titulo")).toBeNull();
    expect(host.querySelector(".tb-texto")?.textContent).toBe("Una nota.");
  });
});

describe("hoja de estilos", () => {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const hoja = readFileSync(path.join(aqui, "estilos.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("la cargan la app y el visor publicado", () => {
    expect(readFileSync(path.join(aqui, "../TableroModulo.tsx"), "utf8")).toContain('import "./bloques/estilos.css";');
    expect(readFileSync(path.join(aqui, "../../../../visor-tablero/main.tsx"), "utf8")).toContain("tablero/bloques/estilos.css");
  });

  it("no trae colores propios ni franjas, degradados o sombras nuevas", () => {
    expect(hoja).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(hoja).not.toMatch(/gradient|border-left|border-inline-start/);
    expect(hoja).not.toMatch(/box-shadow:(?!\s*none)/);
  });

  it("el destacado no lleva fondo propio, y el tono del bloque sale solo de la categórica del tablero", () => {
    expect(hoja).not.toMatch(/--tb-destacado|--pulso-data-|--pulso-surface-2/);
    expect(/data-estilo="destacado"\][^{]*\{[^}]*background/.test(hoja)).toBe(false);
    for (const n of [2, 3, 4, 5, 6]) expect(hoja).toContain(`.tb-bloque[data-color="${n}"] { --tb-barra: var(--pulso-tablero-cat-${n}); }`);
  });

  it("ninguna variante cambia el tamaño de la celda", () => {
    expect(hoja).not.toMatch(/(^|[\s;{])(min-|max-)?(height|width)\s*:/);
    expect(hoja).not.toMatch(/grid-(row|column|area)|margin\s*:/);
  });
});
