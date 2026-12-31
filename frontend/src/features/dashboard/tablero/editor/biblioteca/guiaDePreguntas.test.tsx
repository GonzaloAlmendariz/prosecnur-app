// @vitest-environment happy-dom
/** Lo que guía la elección en la biblioteca: marcas de la tarjeta, acción de mapa, filtros por clase e índice. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { capasDe } from "../../modelo/bases";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { tableroVacio } from "../../modelo/normalizar";
import { declararTerritorio } from "../../modelo/operaciones";
import type { Tablero, VariableDeFuente } from "../../modelo/tipos";
import { conTerritorioSiFalta } from "./accionesBiblioteca";
import { BibliotecaPreguntas } from "./BibliotecaPreguntas";
import { ClasesActivas, MenuDeClases } from "./FiltrosDeClase";
import { IndiceDeSecciones, SECCION_DE_LA_BIBLIOTECA } from "./IndiceDeSecciones";
import { useBibliotecaStore } from "./useBibliotecaStore";

vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const v = (variable: string, etiqueta: string, raiz: string | null, extra: Partial<VariableDeFuente> = {}): VariableDeFuente => {
  const seccion = raiz ? { id: raiz, etiqueta: raiz === "g1" ? "MÓDULO A. INFORMACIÓN GENERAL" : "VARIABLES DEL MARCO MUESTRAL" } : null;
  return { variable, etiqueta, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion, seccion_raiz: seccion, lista: null, ordinal: null, contexto: null, bateria: 1, ...extra };
};
const variables: VariableDeFuente[] = [
  v("A1", "Ciclo", "g1"),
  v("A1_recod", "Ciclo", "g1"),
  v("A4", "¿Cuál es tu edad?", "g1", { tipo: "numerica" }),
  v("A5", "Lugar de nacimiento", "g1", { territorial: { nivel: "departamento", coinciden: 24, opciones: 27 } }),
  v("B16", "¿Trabajas?", "g1", { seccion: { id: "laboral", etiqueta: "EXPERIENCIA LABORAL" } }),
  v("sexo_marco", "Sexo (padrón de matrícula)", "g2"),
  v("zona", "Zona de residencia", null),
];
const t0: Tablero = {
  ...tableroVacio(),
  paginas: [
    { id: "p1", nombre: "Perfil", icono: "", base_datos: null, filtro: null, bloques: [] },
    { id: "p2", nombre: "Detalle", icono: "", base_datos: null, filtro: null, bloques: [bloqueDePrueba("barras", { variables: ["A4"] }, {}, "b1")] },
  ],
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useTableroStore.setState({ documento: t0, guardado: t0, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] }, fuente: null, baseActiva: null });
  useSeleccionStore.getState().recordarPagina("p1");
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useSeleccionStore.getState().reiniciar();
  useBibliotecaStore.getState().reiniciar();
});

function Zona({ busqueda = "" }: { busqueda?: string }) {
  const t = useTableroStore((s) => s.documento)!;
  const capas = capasDe(t, "default");
  return (
    <>
      <IndiceDeSecciones variables={variables} excluidas={capas.excluidas} rotulos={capas.rotulos} territorio={capas.territorio} busqueda={busqueda} />
      <MenuDeClases variables={variables} excluidas={capas.excluidas} territorio={capas.territorio} />
      <ClasesActivas variables={variables} excluidas={capas.excluidas} territorio={capas.territorio} />
      <BibliotecaPreguntas tablero={t} variables={variables} busqueda={busqueda} alAnadir={() => undefined} alBorrarBusqueda={() => undefined} alBuscarEnBloques={() => undefined} />
    </>
  );
}
const pintar = (busqueda = "") => act(() => root.render(<Zona busqueda={busqueda} />));
const tarjeta = (variable: string) => host.querySelector<HTMLElement>(`.tablero-bib-pregunta[data-variable="${variable}"]`)!;
const listadas = () => [...host.querySelectorAll<HTMLElement>(".tablero-bib-pregunta")].map((li) => li.dataset.variable);

describe("marcas de la tarjeta", () => {
  it("una pregunta territorial dice su nivel y ofrece armar el mapa; las demás no", () => {
    pintar();
    expect(tarjeta("A5").querySelector(".tablero-bib-territorial")?.textContent).toBe("Departamento");
    expect(tarjeta("A5").querySelector(".tablero-bib-mapa")?.textContent).toBe("Armar mapa");
    expect(tarjeta("A5").querySelector(".tablero-bib-mapa")?.getAttribute("aria-label")).toBe("Armar mapa de Lugar de nacimiento");
    expect(tarjeta("A1_recod").querySelector(".tablero-bib-territorial")).toBeNull();
    expect(host.querySelectorAll(".tablero-bib-mapa")).toHaveLength(1);
  });

  it("armar el mapa deja declarada la pregunta con su nivel cuando el estudio no tenía ninguna", () => {
    pintar();
    act(() => tarjeta("A5").querySelector<HTMLButtonElement>(".tablero-bib-mapa")!.click());
    expect(capasDe(useTableroStore.getState().documento!, "default").territorio).toEqual({ variable: "A5", nivel: "departamento", ambitos: [] });
  });

  it("con otra pregunta territorial ya declarada no la reemplaza", () => {
    const declarado = declararTerritorio(t0, "default", "zona", "distrito");
    expect(conTerritorioSiFalta(declarado, "p1", null, "A5", "departamento")).toBe(declarado);
    expect(capasDe(conTerritorioSiFalta(t0, "p1", null, "A5", "departamento"), "default").territorio?.variable).toBe("A5");
  });

  it("la pregunta territorial del estudio ofrece añadir su mapa y lo añade a la página", () => {
    const declarado = declararTerritorio(t0, "default", "A5", "departamento");
    useTableroStore.setState({ documento: declarado, guardado: declarado });
    pintar();
    const boton = tarjeta("A5").querySelector<HTMLButtonElement>(".tablero-bib-mapa")!;
    expect(boton.textContent).toBe("Añadir mapa");
    act(() => boton.click());
    expect(useTableroStore.getState().documento!.paginas[0].bloques.map((b) => b.tipo)).toEqual(["mapa_cobertura"]);
  });

  it("la recodificada lleva su marca y el rótulo no la repite; el nombre accesible sigue distinguiéndolas", () => {
    pintar();
    expect(tarjeta("A1_recod").querySelector(".tablero-bib-recodificada")?.textContent).toBe("Recodificada");
    expect(tarjeta("A1_recod").querySelector(".tablero-bib-pregunta-rot")?.textContent).toBe("Ciclo");
    expect(tarjeta("A1_recod").querySelector(".tablero-bib-pregunta-accion")?.getAttribute("aria-label")).toBe("Ciclo (recodificada)");
    expect(tarjeta("A4").querySelector(".tablero-bib-recodificada")).toBeNull();
  });

  it("de una pregunta recodificada se lista una sola tarjeta; la original se añade desde ella", () => {
    const anadidas: string[] = [];
    act(() => root.render(<BibliotecaPreguntas tablero={t0} variables={variables} busqueda="" alAnadir={(p) => anadidas.push(p.variable)} alBorrarBusqueda={() => undefined} alBuscarEnBloques={() => undefined} />));
    expect(listadas()).not.toContain("A1");
    act(() => tarjeta("A1_recod").querySelector<HTMLButtonElement>(".tablero-bib-pregunta-accion")!.click());
    const botones = [...tarjeta("A1_recod").querySelectorAll<HTMLButtonElement>(".tablero-bib-pregunta-agregar button")];
    expect(botones.map((b) => b.textContent)).toEqual(["Agregar a la página", "Agregar la original"]);
    act(() => botones[1].click());
    expect(anadidas).toEqual(["A1"]);
  });

  it("dice el gráfico con que nace y si otra página del tablero ya la usa", () => {
    pintar();
    expect(tarjeta("A1_recod").querySelector(".tablero-bib-grafico")?.textContent).toBe("Barras");
    expect(tarjeta("A4").querySelector(".tablero-bib-grafico")?.textContent).toBe("Cifra destacada");
    const marca = tarjeta("A4").querySelector<HTMLElement>(".tablero-bib-enpagina")!;
    expect([marca.textContent, marca.title]).toEqual(["En el tablero", "En Detalle"]);
    expect(tarjeta("A1_recod").querySelector(".tablero-bib-enpagina")).toBeNull();
  });
});

describe("secciones", () => {
  it("van con nombre de título; un grupo dentro de la sección se anuncia antes de su pregunta y las construidas tienen su grupo", () => {
    pintar();
    expect([...host.querySelectorAll(".tablero-bib-grupo-nombre")].map((x) => x.textContent)).toEqual(["Módulo A. Información general", "Variables del marco muestral", "Variables construidas"]);
    expect([...host.querySelectorAll(".tablero-bib-subseccion")].map((x) => x.textContent)).toEqual(["Experiencia laboral"]);
    expect(host.querySelector(".tablero-bib-subseccion")?.nextElementSibling).toBe(tarjeta("B16"));
  });

  it("el índice lista las secciones con su cuenta, salta a la elegida y la despliega", () => {
    pintar();
    const scroll = vi.fn();
    for (const s of host.querySelectorAll<HTMLElement>(`[${SECCION_DE_LA_BIBLIOTECA}]`)) s.scrollIntoView = scroll;
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => { f(0); return 0; });
    act(() => useBibliotecaStore.getState().alternar("g2"));
    act(() => host.querySelector<HTMLButtonElement>(".tablero-bib-indice")!.click());
    const opciones = [...document.querySelectorAll<HTMLButtonElement>('.tablero-menu [role="menuitem"]')];
    expect(opciones.map((o) => o.textContent)).toEqual(["Módulo A. Información general (4)", "Variables del marco muestral (1)", "Variables construidas (1)", "Plegar todas", "Desplegar todas"]);
    act(() => opciones[1].click());
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(useBibliotecaStore.getState().plegadas).toEqual({});
    expect(document.querySelector(".tablero-menu")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("desde el índice se pliegan y se despliegan todas", () => {
    pintar();
    const elegir = (texto: string) => {
      act(() => host.querySelector<HTMLButtonElement>(".tablero-bib-indice")!.click());
      act(() => [...document.querySelectorAll<HTMLButtonElement>('.tablero-menu [role="menuitem"]')].find((o) => o.textContent === texto)!.click());
    };
    elegir("Plegar todas");
    expect(listadas()).toEqual([]);
    expect(host.querySelectorAll(".tablero-bib-grupo")).toHaveLength(3);
    elegir("Desplegar todas");
    expect(listadas()).toHaveLength(variables.length - 1);
  });
});

describe("filtros por clase", () => {
  const abrir = () => act(() => host.querySelector<HTMLButtonElement>(".tablero-bib-boton-guia:not(.tablero-bib-indice)")!.click());
  const opciones = () => [...document.querySelectorAll<HTMLButtonElement>(".tablero-bib-opcion-clase")];
  const alternar = (clase: string) => act(() => opciones().find((o) => o.dataset.clase === clase)!.click());

  it("el menú ofrece solo las clases que el estudio tiene, con su cuenta; sin filtro no hay fichas", () => {
    pintar();
    expect(host.querySelector(".tablero-bib-clases")).toBeNull();
    abrir();
    expect(opciones().map((o) => [o.querySelector(".tablero-menu-texto")?.textContent, o.querySelector(".tablero-bib-opcion-cuenta")?.textContent, o.getAttribute("aria-label")])).toEqual([
      ["Una opción", "5", "Una opción, 5 preguntas"],
      ["Numérica", "1", "Numérica, 1 pregunta"],
      ["Territorial", "1", "Territorial, 1 pregunta"],
      ["Del marco o construidas", "2", "Del marco o construidas, 2 preguntas"],
    ]);
  });

  it("marcar una clase deja sus preguntas y pone su ficha; marcar otra las suma; la x de la ficha la quita", () => {
    pintar();
    abrir();
    alternar("territorial");
    expect(listadas()).toEqual(["A5"]);
    expect(opciones().find((o) => o.dataset.clase === "territorial")?.getAttribute("aria-pressed")).toBe("true");
    expect([...host.querySelectorAll(".tablero-bib-clase .pulso-chip-seleccion__texto")].map((c) => c.textContent)).toEqual(["Territorial"]);
    expect(host.querySelector(".tablero-bib-boton-guia:not(.tablero-bib-indice)")?.getAttribute("aria-label")).toBe("Clase de pregunta, 1 filtro puesto");
    alternar("construida");
    expect(listadas()).toEqual(["A5", "sexo_marco", "zona"]);
    act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Quitar el filtro Territorial"]')!.click());
    expect(listadas()).toEqual(["sexo_marco", "zona"]);
    alternar("construida");
    expect(listadas()).toHaveLength(variables.length - 1);
    expect(host.querySelector(".tablero-bib-clases")).toBeNull();
  });

  it("una clase sin coincidencias con la búsqueda lo dice y ofrece quitar el filtro", () => {
    act(() => useBibliotecaStore.getState().filtrar("numerica", true));
    pintar("nacimiento");
    expect(host.querySelector(".tablero-bib-vacio")?.textContent).toContain('Ninguna pregunta coincide con "nacimiento"');
    expect(host.querySelector(".tablero-bib-vacio")?.textContent).toContain("Filtro puesto: Numérica.");
    const quitar = [...host.querySelectorAll<HTMLButtonElement>(".tablero-bib-vacio button")].find((b) => b.textContent === "Quitar filtro")!;
    act(() => quitar.click());
    expect(listadas()).toEqual(["A5"]);
  });
});
