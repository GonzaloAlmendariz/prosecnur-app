// @vitest-environment happy-dom
/**
 * Cabecera compacta (R18): la entrada a los recorridos va al final de la fila de las pestañas, la pase quien monta (el
 * tablero publicado) o el contexto (la Vista previa de la app, donde las pestañas las monta el editor). Y el título
 * recortado conserva su texto entero para el lector de pantalla.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ConExtremoDePestanas } from "./ExtremoDePestanas";
import { recortarPorPalabra } from "./recortarNombre";
import { PestanasDelTablero } from "./PestanasDelTablero";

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

const PAGINAS = [
  { id: "p1", nombre: "Panorama" },
  { id: "p2", nombre: "Territorio" },
];
const props = { paginas: PAGINAS, activa: "p1", alElegir: () => undefined, idDePestana: (id: string) => `t-${id}`, idDelPanel: "panel" };

describe("fila de las pestañas", () => {
  it("sin extremo, la franja de navegación lleva solo la lista de pestañas", () => {
    act(() => root.render(<PestanasDelTablero {...props} />));
    expect(host.querySelector(".tb-env-nav")?.children).toHaveLength(1);
    expect(host.querySelector(".tb-env-nav-extremo")).toBeNull();
    expect(host.querySelectorAll("[role=tab]")).toHaveLength(2);
  });

  it("con el extremo del publicado, va al final de la misma fila", () => {
    act(() => root.render(<PestanasDelTablero {...props} extremo={<button type="button">Recorrido</button>} />));
    const fila = host.querySelector(".tb-env-nav");
    expect(fila?.children[0].className).toBe("tb-env-fila");
    expect(fila?.children[0].querySelector("[role=tablist]")).not.toBeNull();
    expect(fila?.children[1].className).toBe("tb-env-nav-extremo");
    expect(fila?.children[1].textContent).toBe("Recorrido");
  });

  it("en la app llega por el contexto; con una sola página la entrada sigue a la vista", () => {
    act(() =>
      root.render(
        <ConExtremoDePestanas extremo={<button type="button">Recorrido</button>}>
          <PestanasDelTablero {...props} paginas={[PAGINAS[0]]} />
        </ConExtremoDePestanas>,
      ),
    );
    expect(host.querySelector("[role=tablist]")).toBeNull();
    expect(host.querySelector(".tb-env-nav-extremo")?.textContent).toBe("Recorrido");
  });

  it("un nombre largo se recorta por palabra y conserva su nombre completo", () => {
    const largo = "Actitudes centrales y percepción de las personas refugiadas";
    act(() => root.render(<PestanasDelTablero {...props} paginas={[PAGINAS[0], { id: "p3", nombre: largo }]} />));
    const pestana = host.querySelector<HTMLElement>("#t-p3");
    expect(pestana?.getAttribute("aria-label")).toBe(largo);
    expect(pestana?.textContent?.length).toBeLessThan(largo.length);
    expect(largo.startsWith(pestana?.textContent ?? "x")).toBe(true);
  });

  it("recortarPorPalabra no parte palabras ni toca un nombre corto", () => {
    expect(recortarPorPalabra("Panorama")).toEqual({ texto: "Panorama", recortado: false });
    expect(recortarPorPalabra("Convivencia y contacto cotidiano con vecinos", 26)).toEqual({ texto: "Convivencia y contacto", recortado: true });
    expect(recortarPorPalabra("Supercalifragilisticoespialidosoextra", 10).texto).toBe("Supercalif");
  });
});
