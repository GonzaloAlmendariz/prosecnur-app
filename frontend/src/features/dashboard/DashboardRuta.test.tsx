// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Tablero } from "./tablero/modelo/tipos";
import { tableroVacio } from "./tablero/modelo/normalizar";

const leer = vi.fn<() => Promise<Tablero>>();

vi.mock("../../api/dashboardTablero", () => ({ apiTableroLeer: () => leer() }));
vi.mock("./DashboardPage", () => ({ default: () => <div data-testid="anterior">Tablero anterior</div> }));
vi.mock("./tablero/TableroModulo", () => ({ default: () => <div data-testid="nuevo">Tablero nuevo</div> }));

import DashboardRuta from "./DashboardRuta";
import { necesitaAterrizaje, searchDeAterrizaje } from "./tablero/navegacion/aterrizaje";

function Ubicacion() {
  const l = useLocation();
  return <output data-testid="ubicacion">{`${l.pathname}${l.search}`}</output>;
}

const conPaginas = (bloques: number[]): Tablero => ({
  ...tableroVacio(),
  paginas: bloques.map((n, i) => ({
    id: `p${i}`, nombre: `Página ${i}`, icono: "", base_datos: null, filtro: null,
    bloques: Array.from({ length: n }, () => ({})) as unknown as Tablero["paginas"][number]["bloques"],
  })),
});

let host: HTMLDivElement;
let root: Root;
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const texto = (id: string) => document.querySelector(`[data-testid='${id}']`)?.textContent ?? null;

async function abrir(url: string) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <DashboardRuta />
        <Ubicacion />
      </MemoryRouter>,
    );
  });
  await esperar();
  await esperar();
}

describe("dirección que aterriza", () => {
  it("aterriza la entrada limpia y toda dirección del tablero anterior; el param de proyecto no cuenta", () => {
    expect(necesitaAterrizaje("/tablero", "")).toBe(true);
    expect(necesitaAterrizaje("/tablero", "?pulso=%2Ftmp%2Fa.pulso")).toBe(true);
    expect(necesitaAterrizaje("/tablero", "?seccion=dashboard")).toBe(true);
    for (const p of ["resumen", "relaciones", "base_datos", "dimensiones"]) {
      expect(necesitaAterrizaje("/tablero", `?pestana=${p}`), p).toBe(true);
      expect(necesitaAterrizaje("/tablero", `?seccion=dashboard&pestana=${p}`), p).toBe(true);
    }
    expect(necesitaAterrizaje("/tablero", "?panel=publicar")).toBe(true);
    expect(necesitaAterrizaje("/tablero", "?seccion=datos")).toBe(false);
    expect(necesitaAterrizaje("/tablero", "?seccion=Diseno")).toBe(false);
  });

  it("la llegada descarta la pestaña y el panel viejos y conserva el proyecto", () => {
    expect(searchDeAterrizaje("?seccion=dashboard&pestana=relaciones&panel=publicar", "datos")).toBe("?seccion=datos");
    expect(searchDeAterrizaje("?pulso=a.pulso", "diseno")).toBe("?pulso=a.pulso&seccion=diseno");
  });
});

describe("aterrizaje del Dashboard", () => {
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    leer.mockReset();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("sin sección y con un tablero nuevo con bloques, parte en Diseño sin pasar por el anterior", async () => {
    let soltar: (t: Tablero) => void = () => undefined;
    leer.mockReturnValue(new Promise<Tablero>((r) => { soltar = r; }));
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/tablero"]}>
          <DashboardRuta />
          <Ubicacion />
        </MemoryRouter>,
      );
    });
    // Mientras se lee el documento: carga, nunca el tablero anterior.
    expect(texto("anterior")).toBeNull();
    expect(host.textContent).toContain("Abriendo el tablero");
    await act(async () => { soltar(conPaginas([0, 2])); });
    await esperar();
    await esperar();
    expect(texto("ubicacion")).toBe("/tablero?seccion=diseno");
    expect(texto("nuevo")).toBe("Tablero nuevo");
    expect(texto("anterior")).toBeNull();
  });

  it("sin páginas parte en Datos", async () => {
    leer.mockResolvedValue(conPaginas([]));
    await abrir("/tablero");
    expect(texto("ubicacion")).toBe("/tablero?seccion=datos");
    expect(texto("nuevo")).toBe("Tablero nuevo");
  });

  it("con páginas sin bloques parte en Datos", async () => {
    leer.mockResolvedValue(conPaginas([0, 0]));
    await abrir("/tablero");
    expect(texto("ubicacion")).toBe("/tablero?seccion=datos");
  });

  it("si la lectura falla parte en Datos", async () => {
    leer.mockRejectedValue(new Error("sin red"));
    await abrir("/tablero");
    expect(texto("ubicacion")).toBe("/tablero?seccion=datos");
    expect(texto("anterior")).toBeNull();
  });

  it("la sección del tablero anterior aterriza en el tablero nuevo", async () => {
    leer.mockResolvedValue(conPaginas([3]));
    await abrir("/tablero?seccion=dashboard");
    expect(texto("ubicacion")).toBe("/tablero?seccion=diseno");
    expect(texto("nuevo")).toBe("Tablero nuevo");
    expect(texto("anterior")).toBeNull();
  });

  it("una sección del tablero nuevo se respeta y no lee el documento", async () => {
    leer.mockResolvedValue(conPaginas([]));
    await abrir("/tablero?seccion=datos");
    expect(texto("ubicacion")).toBe("/tablero?seccion=datos");
    expect(texto("nuevo")).toBe("Tablero nuevo");
    expect(leer).not.toHaveBeenCalled();
  });

  it("una pestaña del tablero anterior aterriza sin arrastrarla", async () => {
    for (const p of ["resumen", "relaciones", "base_datos", "dimensiones"]) {
      leer.mockResolvedValue(conPaginas([3]));
      await abrir(`/tablero?pestana=${p}&panel=publicar`);
      expect(texto("ubicacion"), p).toBe("/tablero?seccion=diseno");
      expect(texto("anterior"), p).toBeNull();
    }
  });
});
