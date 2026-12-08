// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OpcionDePregunta } from "./modeloSelector";
import { SelectorDePregunta } from "./SelectorDePregunta";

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

const opciones: OpcionDePregunta[] = [
  { valor: "sexo", rotulo: "Sexo", enunciado: "¿Cuál es su sexo?", tipo: "unica", seccion: "Datos generales" },
  { valor: "edad", rotulo: "Edad", enunciado: "¿Cuál es su edad?", tipo: "numerica", seccion: "Datos generales" },
  { valor: "a1", rotulo: "Huyen por violencia", enunciado: "Las personas refugiadas suelen huir de su país debido a violencia", tipo: "escala", seccion: "Actitudes" },
  { valor: "a2", rotulo: "Contribución positiva", enunciado: "Las personas refugiadas pueden hacer una contribución positiva", tipo: "escala", seccion: "Actitudes", causa: "Ya es el segmento del bloque." },
];
const muchas: OpcionDePregunta[] = [...opciones, ...Array.from({ length: 6 }, (_, i) => ({ valor: `p${i}`, rotulo: `Pregunta ${i}`, enunciado: `Enunciado de la pregunta ${i}`, tipo: "unica" as const, seccion: "Otras" }))];

const disparador = () => host.querySelector<HTMLButtonElement>("button[aria-haspopup='listbox']")!;
const lista = () => document.querySelector<HTMLElement>("[role='listbox']");
const tecla = (el: Element | null, key: string) => act(() => el?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));

describe("SelectorDePregunta", () => {
  it("el disparador muestra el rótulo corto en una línea y lleva el enunciado completo en title", () => {
    act(() => root.render(<SelectorDePregunta ariaLabel="Pregunta" valor="a1" opciones={opciones} alElegir={() => undefined} />));
    expect(disparador().textContent).toBe("Huyen por violencia");
    expect(disparador().title).toBe("Las personas refugiadas suelen huir de su país debido a violencia");
    expect(disparador().getAttribute("aria-expanded")).toBe("false");
    expect(host.querySelector("select"), "no es un desplegable nativo").toBeNull();
  });

  it("abierta, agrupa por sección, muestra el enunciado entero y el tipo de cada pregunta", () => {
    act(() => root.render(<SelectorDePregunta ariaLabel="Pregunta" valor="sexo" opciones={opciones} alElegir={() => undefined} />));
    act(() => disparador().click());
    expect(disparador().getAttribute("aria-expanded")).toBe("true");
    expect([...document.querySelectorAll(".tablero-selpreg-seccion")].map((s) => s.textContent)).toEqual(["Datos generales", "Actitudes"]);
    const filas = [...document.querySelectorAll<HTMLElement>("[role='option']")];
    expect(filas.map((f) => f.querySelector(".tablero-selpreg-rotulo")?.textContent)).toEqual(opciones.map((o) => o.enunciado));
    expect(filas.map((f) => f.querySelector(".tablero-icono-tipo")?.getAttribute("aria-label"))).toEqual(["Una opción", "Numérica", "Escala", "Escala"]);
    expect(filas[0].getAttribute("aria-selected")).toBe("true");
    // Con pocas opciones no hace falta buscador.
    expect(document.querySelector("[role='combobox']")).toBeNull();
  });

  it("una opción con causa sale apagada, dice por qué y no se elige", () => {
    const alElegir = vi.fn();
    act(() => root.render(<SelectorDePregunta ariaLabel="Segmento" valor={undefined} opciones={opciones} alElegir={alElegir} />));
    expect(disparador().textContent).toBe("Elegir una pregunta");
    act(() => disparador().click());
    const apagada = [...document.querySelectorAll<HTMLElement>("[role='option']")].find((f) => f.getAttribute("aria-disabled") === "true");
    expect(apagada?.textContent).toContain("Ya es el segmento del bloque.");
    act(() => apagada?.click());
    expect(alElegir).not.toHaveBeenCalled();
    expect(lista(), "la lista sigue abierta").not.toBeNull();
  });

  it("con ocho opciones o más ofrece buscador; filtra, y Enter elige la primera coincidencia", () => {
    const alElegir = vi.fn();
    act(() => root.render(<SelectorDePregunta ariaLabel="Pregunta" valor={undefined} opciones={muchas} alElegir={alElegir} />));
    act(() => disparador().click());
    const campo = document.querySelector<HTMLInputElement>("input[role='combobox']");
    expect(campo, "lista larga: con buscador").not.toBeNull();
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(campo, "edad");
      campo?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect([...document.querySelectorAll("[role='option']")].map((f) => f.querySelector(".tablero-selpreg-rotulo")?.textContent)).toEqual(["¿Cuál es su edad?"]);
    tecla(campo, "Enter");
    expect(alElegir).toHaveBeenCalledWith("edad");
    expect(lista(), "elegir cierra la lista").toBeNull();
  });

  it("\"Comparar por\" con más de 8 preguntas: el buscador es el de Datos > Preguntas (pregunta, tipo o sección, sin tildes)", () => {
    const sin: OpcionDePregunta = { valor: "__sin", rotulo: "Sin comparar" };
    const nueve = [sin, ...muchas.slice(0, 9)];
    expect(nueve.length - 1).toBeGreaterThan(8);
    act(() => root.render(<SelectorDePregunta boton="Elegir" ariaLabel="Comparar por" valor="__sin" opciones={nueve} alElegir={() => undefined} />));
    act(() => disparador().click());
    const campo = document.querySelector<HTMLInputElement>("input[role='combobox']");
    expect(campo?.getAttribute("aria-label")).toBe("Buscar pregunta, tipo o sección");
    expect(campo?.placeholder).toBe("Buscar pregunta, tipo o sección");
    const buscar = (texto: string) => {
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(campo, texto);
        campo?.dispatchEvent(new Event("input", { bubbles: true }));
      });
      return [...document.querySelectorAll("[role='option']")].map((f) => f.querySelector(".tablero-selpreg-rotulo")?.textContent);
    };
    // Por tipo, sin tilde: "numerica" encuentra la pregunta numérica.
    expect(buscar("numerica")).toEqual(["¿Cuál es su edad?"]);
    // Por sección.
    expect(buscar("actitudes")).toHaveLength(2);
    // Por el enunciado, sin tildes.
    expect(buscar("pais debido")).toEqual(["Las personas refugiadas suelen huir de su país debido a violencia"]);
  });

  it("las flechas saltan la opción apagada, Escape cierra y devuelve el foco al disparador", () => {
    const alElegir = vi.fn();
    act(() => root.render(<SelectorDePregunta ariaLabel="Pregunta" valor="a1" opciones={opciones} alElegir={alElegir} />));
    act(() => disparador().click());
    tecla(lista(), "ArrowDown");
    // Después de "a1" viene "a2", apagada: el cursor da la vuelta a la primera.
    expect(document.querySelector("[role='option'][data-activa]")?.querySelector(".tablero-selpreg-rotulo")?.textContent).toBe("¿Cuál es su sexo?");
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(lista()).toBeNull();
    expect(document.activeElement).toBe(disparador());
    expect(alElegir).not.toHaveBeenCalled();
  });

  it("como botón: el disparador dice la acción y nombra su rol; el valor lo muestra quien lo monta", () => {
    const alElegir = vi.fn();
    act(() => root.render(<SelectorDePregunta boton="Elegir" ariaLabel="Comparar por" valor={undefined} opciones={opciones} alElegir={alElegir} />));
    expect(disparador().textContent).toBe("Elegir");
    expect(disparador().getAttribute("aria-label")).toBe("Elegir: Comparar por");
    act(() => disparador().click());
    act(() => document.querySelector<HTMLElement>("[role='option']")?.click());
    expect(alElegir).toHaveBeenCalledWith("sexo");
  });

  it("sin opciones dice que no hay preguntas que ofrecer", () => {
    act(() => root.render(<SelectorDePregunta ariaLabel="Pregunta" valor={undefined} opciones={[]} alElegir={() => undefined} vacio="No quedan preguntas con las mismas opciones" />));
    act(() => disparador().click());
    expect(lista()?.textContent).toContain("No quedan preguntas con las mismas opciones");
  });
});
