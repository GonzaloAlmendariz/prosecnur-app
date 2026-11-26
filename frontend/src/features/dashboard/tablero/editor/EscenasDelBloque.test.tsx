// @vitest-environment happy-dom
/**
 * Marca de escenas del bloque y aviso al cambiar un bloque que una escena muestra (auditoría del editor, K2 y K10).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useToasterStore } from "../../../../components/toasterStore";
import { useTableroStore } from "../estado/useTableroStore";
import { cambiarTipo } from "../modelo/operaciones";
import type { Bloque, Tablero } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { EscenasDelBloque } from "./EscenasDelBloque";
import { useAvisoDeBloqueCitado } from "./guion/useAvisoDeBloqueCitado";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const t0 = tableroDePrueba();
let host: HTMLDivElement;
let root: Root;
let direccion = "";

function Direccion() {
  const l = useLocation();
  direccion = `${l.pathname}${l.search}`;
  return null;
}

function ConAviso({ id }: { id: string }) {
  const bloque = useTableroStore((s) => s.documento?.paginas.flatMap((p) => p.bloques).find((b) => b.id === id)) as Bloque;
  useAvisoDeBloqueCitado(bloque);
  return <EscenasDelBloque bloque={bloque} />;
}

function montar(id: string, documento: Tablero = t0) {
  useTableroStore.setState({ documento, guardado: documento, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
  act(() =>
    root.render(
      <MemoryRouter initialEntries={["/tablero?seccion=diseno&pestana=p_panorama"]}>
        <Direccion />
        <ConAviso id={id} />
      </MemoryRouter>,
    ),
  );
}

const marca = () => host.querySelector<HTMLButtonElement>(".tablero-celda-escenas");

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useToasterStore.getState().limpiar();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("marca de escenas en el bloque (K2)", () => {
  it("un bloque que ninguna escena muestra no lleva marca", () => {
    montar("b_legitimidad");
    expect(marca()).toBeNull();
  });

  it("con varias escenas, la marca abre la lista agrupada por recorrido y la elegida se abre en Armar", () => {
    montar("b_cifras");
    const m = marca();
    expect(m?.getAttribute("aria-label")).toBe("Elegir entre las 3 escenas con este bloque");
    expect(m?.getAttribute("aria-haspopup")).toBe("menu");
    expect(m?.textContent).toBe("");
    act(() => m?.click());
    const menu = document.querySelector<HTMLElement>("[role='menu']");
    expect(menu?.getAttribute("aria-label")).toBe("Escenas con este bloque");
    const opciones = [...(menu?.querySelectorAll<HTMLButtonElement>("[role='menuitem']") ?? [])];
    expect(opciones.map((o) => o.textContent?.trim())).toEqual(["Escena 4: Mujeres entrevistadas", "Escena 10: Cobertura", "Escena 11: Panorama"]);
    expect(menu?.textContent).toContain("Para la gerencia");
    act(() => opciones[1].click());
    expect(direccion).toBe("/tablero?seccion=recorridos&pestana=r_gerencia&foco=e_tres_fila");
  });

  it("con una sola escena, la marca la abre directo", () => {
    const solo = { ...t0, recorridos: [{ ...t0.recorridos[0], pasos: t0.recorridos[0].pasos.filter((p) => p.id === "e_tres_fila") }] };
    montar("b_cifras", solo);
    expect(marca()?.getAttribute("aria-label")).toBe("Abrir la escena con este bloque");
    expect(marca()?.hasAttribute("aria-haspopup")).toBe(false);
    act(() => marca()?.click());
    expect(direccion).toBe("/tablero?seccion=recorridos&pestana=r_gerencia&foco=e_tres_fila");
  });
});

describe("aviso al cambiar el tipo de un bloque citado (K10)", () => {
  it("una edición del tipo avisa en cuántas escenas se ve el cambio", () => {
    montar("b_cifras");
    act(() => useTableroStore.getState().editar(cambiarTipo(t0, "b_cifras", "barras")));
    const [aviso] = useToasterStore.getState().toasts;
    expect(aviso?.mensaje).toBe("Este bloque está en 3 escenas");
    expect(aviso?.detalle).toBe("El cambio también se ve en Para la gerencia (escenas 4, 10 y 11).");
    expect(aviso?.accion?.label).toBe("Ver la primera");
  });

  it("deshacer no vuelve a avisar", () => {
    montar("b_cifras");
    act(() => useTableroStore.getState().editar(cambiarTipo(t0, "b_cifras", "barras")));
    useToasterStore.getState().limpiar();
    act(() => useTableroStore.getState().deshacer());
    expect(useToasterStore.getState().toasts).toEqual([]);
  });

  it("un bloque que ninguna escena muestra cambia sin aviso", () => {
    montar("b_legitimidad");
    act(() => useTableroStore.getState().editar(cambiarTipo(t0, "b_legitimidad", "barras")));
    expect(useToasterStore.getState().toasts).toEqual([]);
  });
});
