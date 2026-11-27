// @vitest-environment happy-dom
/**
 * La señal de página uniforme sobre los stores reales: aparece con la página uniforme, cada acción se aplica de un clic
 * en un solo paso de deshacer y la señal se va; cerrada, no vuelve en esa página.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { estiloDelBloque } from "../../modelo/estiloDeBloque";
import { tableroVacio } from "../../modelo/normalizar";
import type { Bloque, FuenteDelTablero, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { SenalDeComposicion } from "./SenalDeComposicion";
import { reiniciarComposicion } from "./useComposicion";

vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
  apiTableroResolver: vi.fn(() => new Promise(() => undefined)),
}));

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
  useSeleccionStore.getState().reiniciar();
  reiniciarComposicion();
});

const v = (variable: string, opciones: number): VariableDeFuente =>
  ({
    variable, etiqueta: variable, tipo: "unica", sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1,
    opciones: Array.from({ length: opciones }, (_, i) => ({ codigo: String(i + 1), etiqueta: `Opción ${i + 1}` })),
  }) as VariableDeFuente;
const fuente = (variables: VariableDeFuente[]): FuenteDelTablero => ({ base: "Base limpia", bases: ["Base limpia"], bases_estudio: [], por_base: {}, casos: { cuentan: 400, con_peso: 400 }, ponderado: false, avisos: [], variables });
const barras = (id: string, col: number, variable: string): Bloque => ({ ...bloqueDePrueba("barras", { variables: [variable] }, { titulo: `Pregunta ${id}` }, id), posicion: { col, fila: 0, ancho: 4, alto: 6 } });

function montar(bloques: Bloque[], variables: VariableDeFuente[] = [v("p1", 5), v("p2", 4), v("p3", 3)]) {
  const doc: Tablero = { ...tableroVacio(), paginas: [{ id: "p1", nombre: "Perfil", icono: "", base_datos: null, filtro: null, bloques }] };
  useTableroStore.setState({ documento: doc, guardado: doc, fuente: fuente(variables), carga: "listo", cargaDeFuente: "listo" });
  act(() => root.render(<Zona />));
}
function Zona() {
  const doc = useTableroStore((s) => s.documento)!;
  return <SenalDeComposicion tablero={doc} pagina={doc.paginas[0]} titulo={(b) => String(b.aspecto.titulo)} />;
}
const TRES = [barras("a", 0, "p1"), barras("b", 4, "p2"), barras("c", 8, "p3")];
const senal = () => host.querySelector<HTMLElement>(".tablero-composicion");
const boton = (nombre: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim() === nombre || b.getAttribute("aria-label") === nombre);
const bloques = () => useTableroStore.getState().documento!.paginas[0].bloques;

describe("señal de página uniforme", () => {
  it("aparece con tres bloques iguales, como un grupo con nombre, y dice cuántos son", () => {
    montar(TRES);
    expect(senal()?.getAttribute("role")).toBe("group");
    expect(senal()?.getAttribute("aria-label")).toBe("Página uniforme");
    expect(senal()?.textContent).toContain("3 bloques del mismo tipo y tamaño");
  });

  it("no aparece en una página que no es uniforme", () => {
    montar([TRES[0], TRES[1], { ...TRES[2], tipo: "dona" }]);
    expect(senal()).toBeNull();
  });

  it("destacar se aplica de un clic, deja el bloque seleccionado, se deshace en un paso y la señal se va", () => {
    montar(TRES);
    act(() => boton('Destacar "Pregunta a"')?.click());
    expect(estiloDelBloque(bloques().find((b) => b.id === "a")!)).toBe("destacado");
    expect(useSeleccionStore.getState().ids).toEqual(["a"]);
    expect(senal()).toBeNull();
    act(() => useTableroStore.getState().deshacer());
    expect(estiloDelBloque(bloques().find((b) => b.id === "a")!)).toBe("tarjeta");
    expect(senal()).not.toBeNull();
  });

  it("con una pregunta de 2 opciones ofrece pasarla a dona, y lo hace", () => {
    montar(TRES, [v("p1", 5), v("p2", 2), v("p3", 3)]);
    act(() => boton('Pasar "Pregunta b" a dona')?.click());
    expect(bloques().find((b) => b.id === "b")?.tipo).toBe("dona");
    expect(senal()).toBeNull();
  });

  it("añadir título de sección lo pone arriba y lo deja seleccionado", () => {
    montar(TRES);
    act(() => boton("Añadir título de sección")?.click());
    const nuevo = bloques().find((b) => !["a", "b", "c"].includes(b.id))!;
    expect(nuevo.aspecto).toEqual({ titulo: "Perfil", estilo: "seccion" });
    expect(useSeleccionStore.getState().ids).toEqual([nuevo.id]);
    expect(senal()).toBeNull();
  });

  it("cerrada, no vuelve en esa página", () => {
    montar(TRES);
    act(() => boton("Cerrar")?.click());
    expect(senal()).toBeNull();
    montar(TRES);
    expect(senal()).toBeNull();
  });
});
