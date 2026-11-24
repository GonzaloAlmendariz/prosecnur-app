// @vitest-environment happy-dom
/** El botón de la sección en la biblioteca: qué dice, qué añade y cuándo no está. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { tableroVacio } from "../../modelo/normalizar";
import type { Tablero, VariableDeFuente } from "../../modelo/tipos";
import { BibliotecaPreguntas } from "./BibliotecaPreguntas";

vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const v = (variable: string, etiqueta: string, raiz: string): VariableDeFuente => ({
  variable, etiqueta, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: { id: raiz, etiqueta: raiz === "g1" ? "Datos generales" : "Otros datos" },
  lista: null, ordinal: null, contexto: null, bateria: 1,
});
const variables = [v("q1", "Primera", "g1"), v("q2", "Segunda", "g1"), v("q3", "Tercera", "g1"), v("q4", "Única de su sección", "g2")];
const t0: Tablero = {
  ...tableroVacio(),
  paginas: [
    { id: "p1", nombre: "Inicio", icono: "", base_datos: null, filtro: null, bloques: [] },
    { id: "p2", nombre: "Detalle", icono: "", base_datos: null, filtro: null, bloques: [bloqueDePrueba("barras", { variables: ["q2"] }, {}, "b1")] },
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
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useSeleccionStore.getState().reiniciar();
});

function Zona() {
  const t = useTableroStore((s) => s.documento)!;
  return <BibliotecaPreguntas tablero={t} variables={variables} busqueda="" alAnadir={() => undefined} alBorrarBusqueda={() => undefined} alBuscarEnBloques={() => undefined} />;
}
const pintar = (pagina: string | null) => {
  useSeleccionStore.getState().recordarPagina(pagina);
  act(() => root.render(<Zona />));
};
const botones = () => [...host.querySelectorAll<HTMLButtonElement>(".tablero-bib-grupo-anadir")];

describe("añadir la sección entera", () => {
  it("añade a la página abierta las que faltan y después dice que están todas; la otra página no cambia", () => {
    pintar("p2");
    // Solo la sección con varias preguntas: con una, su fila ya hace lo mismo.
    expect(botones().map((b) => b.textContent)).toEqual(["Añadir las 2 que faltan"]);
    expect(botones()[0].getAttribute("aria-label")).toBe("Añadir las 2 que faltan, sección Datos generales");
    act(() => botones()[0].click());
    const doc = useTableroStore.getState().documento!;
    expect(doc.paginas[1].bloques.map((b) => b.consulta?.variables[0])).toEqual(["q2", "q1", "q3"]);
    expect(doc.paginas[0]).toBe(t0.paginas[0]);
    expect(botones()[0].textContent).toBe("Todas en la página");
    expect(botones()[0].disabled).toBe(true);
  });

  it("en una página vacía añade todas", () => {
    pintar("p1");
    expect(botones()[0].textContent).toBe("Añadir las 3 preguntas");
  });

  it("sin saber qué página está abierta no se ofrece", () => {
    pintar(null);
    expect(botones()).toEqual([]);
  });
});
