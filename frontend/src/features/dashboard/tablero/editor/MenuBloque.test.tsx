// @vitest-environment happy-dom
/** Copiar y mover a otra página desde el menú del bloque: la lista de páginas, el paso que avisa y la causa de no mover. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useToasterStore } from "../../../../components/toasterStore";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Tablero } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { reiniciarGaleria, useGaleriaStore } from "./galeria/panelDeTipos";
import { usePestanaDelInspector } from "./inspector/usePestanaDelInspector";
import { MenuBloque, tieneGaleriaDeTipos } from "./MenuBloque";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const t0 = tableroDePrueba();
let host: HTMLDivElement;
let root: Root;
const cerrar = vi.fn();
const nada = () => undefined;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  cerrar.mockReset();
  useToasterStore.getState().limpiar();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useSeleccionStore.getState().reiniciar();
});

function abrir(ids: string[], documento: Tablero = t0) {
  useTableroStore.setState({ documento, guardado: documento, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] }, fuente: null, baseActiva: null });
  useSeleccionStore.getState().seleccionarVarios(ids);
  const bloques = documento.paginas.flatMap((p) => p.bloques).filter((b) => ids.includes(b.id));
  act(() => root.render(
    <MenuBloque lugar={{ x: 10, y: 10 }} bloques={bloques} alCerrar={cerrar} alEditarTitulo={nada} alFormato={nada} alCambiarTipo={nada} alAlinear={nada} alDuplicar={nada} alBorrar={nada} />,
  ));
}
const menu = () => document.querySelector<HTMLElement>("[role='menu']")!;
const opciones = () => [...menu().querySelectorAll<HTMLButtonElement>("[role='menuitem']")];
const opcion = (texto: string) => opciones().find((b) => b.textContent?.trim() === texto);
const elegir = (texto: string) => act(() => opcion(texto)?.click());
const documento = () => useTableroStore.getState().documento!;

describe("menú del bloque: otra página", () => {
  it("con una sola página no ofrece ni copiar ni mover", () => {
    abrir(["b_legitimidad"], { ...t0, paginas: t0.paginas.filter((p) => p.id === "p_comparaciones"), vistas: [], recorridos: [] });
    expect(opciones().some((b) => b.textContent?.startsWith("Duplicar"))).toBe(true);
    expect(opcion("Copiar a otra página")).toBeUndefined();
    expect(opcion("Mover a otra página")).toBeUndefined();
  });

  it("lista las demás páginas; donde nada cambia, elegirla termina en un solo paso de deshacer", () => {
    abrir(["b_nota"]);
    elegir("Mover a otra página");
    expect(menu().getAttribute("aria-label")).toBe("Mover a otra página");
    expect(opciones().map((b) => b.textContent)).toEqual(["Mover a otra página", "Panorama"]);
    elegir("Panorama");
    expect(documento().paginas.find((p) => p.id === "p_panorama")!.bloques.some((b) => b.id === "b_nota")).toBe(true);
    expect(useTableroStore.getState().historial.atras).toHaveLength(1);
    expect(useSeleccionStore.getState().ids).toEqual([]);
    const [aviso] = useToasterStore.getState().toasts;
    expect(aviso.mensaje).toBe('Bloque movido a "Panorama"');
    aviso.accion?.onSelect();
    expect(documento()).toEqual(t0);
  });

  it("con otro filtro fijo avisa antes: hasta confirmar no cambia nada", () => {
    abrir(["b_legitimidad"]);
    elegir("Copiar a otra página");
    elegir("Panorama");
    expect(documento()).toBe(t0);
    expect(cerrar).not.toHaveBeenCalled();
    const grupo = menu().querySelector("[role='group'][aria-label]");
    expect(grupo?.getAttribute("aria-label")).toBe("El bloque pierde el filtro fijo de su página.");
    expect(menu().textContent).toContain("El bloque pierde el filtro fijo de su página.");
    elegir("Copiar");
    expect(documento().paginas.find((p) => p.id === "p_panorama")!.bloques).toHaveLength(t0.paginas[0].bloques.length + 1);
    expect(useToasterStore.getState().toasts[0].mensaje).toBe('Bloque copiado a "Panorama"');
    expect(useSeleccionStore.getState().ids).toEqual(["b_legitimidad"]);
  });

  it("con otra base dice con cuál sigue, por su rótulo", () => {
    abrir(["b_informacion"], { ...t0, paginas: t0.paginas.map((p) => (p.id === "p_comparaciones" ? { ...p, base_datos: "Segunda ola" } : p)) });
    elegir("Copiar a otra página");
    elegir("Comparaciones");
    expect(menu().textContent).toContain("La página es de otra base: el bloque sigue con la base Monitoreo.");
  });

  it("un bloque que usa una escena no se mueve: la acción sale apagada con su causa y solo se copia", () => {
    abrir(["b_mapa"]);
    expect(opcion("Mover a otra página")?.getAttribute("aria-disabled")).toBe("true");
    expect(opcion("Copiar a otra página")?.hasAttribute("aria-disabled")).toBe(false);
    expect(menu().textContent).toContain("No se puede mover: 2 escenas usan este bloque.");
    expect([...menu().querySelectorAll("[role='group']")].map((g) => g.getAttribute("aria-label"))).toContain("No se puede mover: 2 escenas usan este bloque.");
  });

  it("con varios bloques la causa y el aviso concuerdan", () => {
    abrir(["b_mapa", "b_sexo"]);
    expect(menu().textContent).toMatch(/No se puede mover: \d+ escenas usan estos bloques\./);
    elegir("Copiar a otra página");
    elegir("Comparaciones");
    elegir("Copiar");
    expect(useToasterStore.getState().toasts[0].mensaje).toBe('2 bloques copiados a "Comparaciones"');
    expect(documento().recorridos).toBe(t0.recorridos);
  });
});

describe("menú del bloque: tipo de gráfico", () => {
  afterEach(() => reiniciarGaleria());

  it("en un bloque con pregunta es una sola opción, con su atajo, que pide abrir el panel de tipos", () => {
    abrir(["b_sexo"]);
    const tipo = opciones().find((b) => b.textContent?.startsWith("Tipo de gráfico"));
    expect(tipo?.textContent).toBe("Tipo de gráficoT");
    expect(useGaleriaStore.getState().pedido).toBeNull();
    act(() => tipo?.click());
    // Ya no hay una lista de tipos en texto: el tipo se elige en el panel, con sus cifras y sus límites.
    expect(cerrar).toHaveBeenCalledWith(true);
    expect(useGaleriaStore.getState().pedido).toBe("abrir");
    expect(usePestanaDelInspector.getState().pestana).toBe("datos");
  });

  it("un bloque sin pregunta no la ofrece", () => {
    abrir(["b_nota"]);
    expect(opciones().some((b) => b.textContent?.startsWith("Tipo de gráfico"))).toBe(false);
    expect(tieneGaleriaDeTipos({ tipo: "barras", consulta: null })).toBe(false);
    expect(tieneGaleriaDeTipos({ tipo: "fila_cifras", consulta: t0.paginas.flatMap((p) => p.bloques).find((b) => b.id === "b_sexo")!.consulta })).toBe(false);
  });

  it("con varios bloques no se ofrece", () => {
    abrir(["b_mapa", "b_sexo"]);
    expect(opciones().some((b) => b.textContent?.startsWith("Tipo de gráfico"))).toBe(false);
  });
});
