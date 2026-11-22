// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useTableroStore } from "../../estado/useTableroStore";
import { tableroVacio } from "../../modelo/normalizar";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { ColoresPorLista } from "./ColoresPorLista";

const v = (variable: string, lista: string, etiquetas: string[]): VariableDeFuente => ({
  variable, etiqueta: `Pregunta ${variable}`, tipo: "unica", opciones: etiquetas.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta })),
  sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista, ordinal: null, contexto: null, bateria: 1,
});
const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], casos: { cuentan: 10, con_peso: 10 }, ponderado: false, avisos: [],
  variables: [v("S", "sexo", ["Hombre", "Mujer"]), v("A", "acuerdo", ["Nada", "Poco", "Algo", "Mucho"])],
};

describe("colores por lista", () => {
  it("lista las listas, elige un color del catálogo para una opción y lo guarda en la lista", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const t: Tablero = { ...tableroVacio(), revision: 1 };
    useTableroStore.setState({ documento: t, guardado: t, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const pintar = () => act(() => root.render(
      <MemoryRouter initialEntries={["/tablero?seccion=diseno&panel=paletas"]}>
        <ColoresPorLista tablero={useTableroStore.getState().documento!} fuente={fuente} />
      </MemoryRouter>,
    ));
    pintar();
    const listas = [...document.querySelectorAll(".tablero-colores-lista strong")].map((e) => e.textContent);
    expect(listas).toEqual(["Pregunta S", "Pregunta A"]);
    const arena = document.querySelector<HTMLButtonElement>("button[aria-label='Arena']");
    act(() => arena?.click());
    expect(useTableroStore.getState().documento?.paletas).toEqual({ sexo: { "1": "#ddcc77" } });
    pintar();
    expect(document.querySelector("button[aria-label='Arena']")?.getAttribute("aria-pressed")).toBe("true");
    act(() => root.unmount());
    host.remove();
  });
});
