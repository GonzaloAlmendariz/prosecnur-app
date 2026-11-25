// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useTableroStore } from "../../estado/useTableroStore";
import { tableroVacio } from "../../modelo/normalizar";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { ColoresPorLista } from "./ColoresPorLista";
import { useColoresStore } from "./useColoresStore";

const v = (variable: string, lista: string, etiquetas: string[]): VariableDeFuente => ({
  variable, etiqueta: `Pregunta ${variable}`, tipo: "unica", opciones: etiquetas.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta })),
  sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista, ordinal: null, contexto: null, bateria: 1,
});
const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 10, con_peso: 10 }, ponderado: false, avisos: [],
  variables: [v("S", "sexo", ["Hombre", "Mujer"]), v("A", "acuerdo", ["Nada", "Poco", "Algo", "Mucho"])],
};
const conEscalas: FuenteDelTablero = {
  ...fuente,
  variables: [
    v("S", "sexo", ["Hombre", "Mujer"]),
    { ...v("A", "acuerdo", ["Nada", "Poco", "Algo", "Mucho"]), escala_detectada: true },
    { ...v("B", "satisf", ["Nada", "Poco", "Algo", "Mucho"]), escala_detectada: true },
    { ...v("F", "frec", ["Nunca", "A veces", "Siempre"]), escala_detectada: true },
  ],
};

function montar(f: FuenteDelTablero) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const t: Tablero = { ...tableroVacio(), revision: 1 };
  useTableroStore.setState({ documento: t, guardado: t, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const pintar = () => act(() => root.render(
    <MemoryRouter initialEntries={["/tablero?seccion=diseno&panel=paletas"]}>
      <ColoresPorLista tablero={useTableroStore.getState().documento!} fuente={f} />
    </MemoryRouter>,
  ));
  pintar();
  return { pintar, cerrar: () => { act(() => root.unmount()); host.remove(); } };
}

const boton = (texto: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim() === texto);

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
    // Cada opción lleva su muestra y su selector: el de "Hombre" abre los colores de datos de la casa.
    const abrir = () => act(() => document.querySelector<HTMLButtonElement>("button[aria-label^='Color de Hombre']")?.click());
    abrir();
    const arena = document.querySelector<HTMLButtonElement>("button[aria-label='Arena']");
    expect(arena, "el selector de color de la opción").not.toBeNull();
    act(() => arena?.click());
    expect(useTableroStore.getState().documento?.paletas).toEqual({ default: { sexo: { "1": "#ddcc77" } } });
    pintar();
    expect(document.querySelector("button[aria-label^='Color de Hombre']")?.getAttribute("aria-label")).toBe("Color de Hombre: Arena");
    expect(document.querySelectorAll(".tablero-colores-maqueta circle"), "la vista previa lleva un arco por opción").toHaveLength(2);
    act(() => root.unmount());
    host.remove();
  });

  it("con alcance Mismo tipo, una paleta llega a las escalas del mismo número de puntos y a ninguna otra", () => {
    useColoresStore.setState({ elegida: "acuerdo", alcance: "tipo", herramienta: "biblioteca", vista: "normal" });
    const m = montar(conEscalas);
    expect(document.querySelector(".tablero-colores-alcance")?.textContent).toBe("Se aplica a 2 escalas de 4 puntos");
    act(() => document.querySelector<HTMLButtonElement>("button[aria-label='Aplicar la paleta Secuencial']")?.click());
    const p = useTableroStore.getState().documento?.paletas.default ?? {};
    expect(Object.keys(p).sort()).toEqual(["acuerdo", "satisf"]);
    expect(p.acuerdo).toEqual(p.satisf);
    m.cerrar();
  });

  it("un color libre se escribe en HEX, se usa y queda guardado tal cual", () => {
    useColoresStore.setState({ elegida: "sexo", alcance: "lista", vista: "normal" });
    const m = montar(conEscalas);
    act(() => document.querySelector<HTMLButtonElement>("button[aria-label^='Color de Mujer']")?.click());
    const hex = document.querySelector<HTMLInputElement>("input[aria-label='Otro color, código HEX']");
    expect(hex, "el campo HEX del selector").not.toBeNull();
    const fijar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => {
      fijar?.call(hex, "bf3e26");
      hex?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => hex?.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
    act(() => boton("Usar")?.click());
    expect(useTableroStore.getState().documento?.paletas).toEqual({ default: { sexo: { "2": "#bf3e26" } } });
    m.pintar();
    expect(document.querySelector("button[aria-label^='Color de Mujer']")?.getAttribute("aria-label")).toBe("Color de Mujer: #BF3E26");
    m.cerrar();
  });

  it("la vista en escala de grises pinta las muestras con su gris; el degradado no se ofrece en una lista sin orden", () => {
    useColoresStore.setState({ elegida: "sexo", alcance: "lista", vista: "grises", herramienta: "degradado" });
    const m = montar(conEscalas);
    const estilo = document.querySelector<HTMLElement>("button[aria-label^='Color de Hombre']")?.getAttribute("style") ?? "";
    const gris = /#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/.exec(estilo);
    expect(gris?.[1]).toBe(gris?.[2]);
    expect(gris?.[2]).toBe(gris?.[3]);
    expect(document.querySelector(".tablero-colores-zona")?.textContent).toContain("Lista sin orden");
    useColoresStore.setState({ elegida: "frec", vista: "normal" });
    m.pintar();
    expect(document.querySelectorAll(".tablero-colores-franja.is-pasos i"), "un paso por punto de la escala").toHaveLength(3);
    act(() => boton("Aplicar degradado")?.click());
    expect(Object.keys(useTableroStore.getState().documento?.paletas.default?.frec ?? {})).toEqual(["1", "2", "3"]);
    m.cerrar();
    useColoresStore.setState({ elegida: null, alcance: "lista", vista: "normal", herramienta: "biblioteca", degradado: null });
  });
});
