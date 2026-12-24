// @vitest-environment happy-dom
/** Versión para papel del tablero: todas las páginas, los filtros en una línea y el diálogo recién con las cifras. */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BotonImprimir, ESPERA_ANTES_DE_IMPRIMIR_EL_TABLERO_MS, ImpresionDelTablero, lineaDeFiltros, usePedidoDeImpresion } from "./ImpresionDelTablero";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let caja: HTMLDivElement;
let raiz: Root;
const pintar = (nodo: ReactNode) => act(() => raiz.render(nodo));
beforeEach(() => {
  vi.useFakeTimers();
  caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
});
afterEach(() => {
  act(() => raiz.unmount());
  caja.remove();
  vi.useRealTimers();
});

const paginas = [
  { id: "p1", nombre: "Perfil", contenido: "uno" },
  { id: "p2", nombre: "Satisfacción", contenido: "dos" },
];
const copia = (lista: boolean, imprimir = vi.fn(), alTerminar = vi.fn()) => (
  <ImpresionDelTablero titulo="Estudio" filtros={[{ pregunta: "Público", opcion: "Docentes" }]} tema={{}} paginas={paginas} lista={lista} imprimir={imprimir} alTerminar={alTerminar} />
);

describe("impresión del tablero", () => {
  it("trae todas las páginas, cada una con el estudio y los filtros", () => {
    pintar(copia(false));
    expect([...document.querySelectorAll(".tb-papel-nombre")].map((h) => h.textContent)).toEqual(["Perfil", "Satisfacción"]);
    expect([...document.querySelectorAll(".tb-papel-filtros")].map((h) => h.textContent)).toEqual(["Público: Docentes", "Público: Docentes"]);
  });

  it("abre el diálogo cuando todas las páginas tienen sus cifras y avisa al cerrarse", () => {
    const imprimir = vi.fn();
    const alTerminar = vi.fn();
    pintar(copia(false, imprimir, alTerminar));
    vi.advanceTimersByTime(5000);
    expect(imprimir).not.toHaveBeenCalled();
    pintar(copia(true, imprimir, alTerminar));
    vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_EL_TABLERO_MS);
    expect(imprimir).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event("afterprint"));
    expect(alTerminar).toHaveBeenCalled();
  });

  it("el atajo del navegador pide la misma versión que el botón", () => {
    function Prueba() {
      const { pedida, pedir } = usePedidoDeImpresion(true);
      return <BotonImprimir preparando={pedida} alImprimir={pedir} />;
    }
    pintar(<Prueba />);
    const evento = new KeyboardEvent("keydown", { key: "p", ctrlKey: true, bubbles: true, cancelable: true });
    act(() => void document.dispatchEvent(evento));
    expect(evento.defaultPrevented).toBe(true);
    expect(caja.querySelector("button")?.textContent).toBe("Preparando");
  });

  it("junta las opciones de una misma pregunta", () => {
    expect(lineaDeFiltros([{ pregunta: "Sexo", opcion: "Mujer" }, { pregunta: "Público", opcion: "Docentes" }, { pregunta: "Sexo", opcion: "Hombre" }])).toBe("Sexo: Mujer, Hombre. Público: Docentes");
  });
});
