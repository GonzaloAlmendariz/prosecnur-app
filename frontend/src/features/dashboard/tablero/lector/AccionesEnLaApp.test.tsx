// @vitest-environment happy-dom
/**
 * La imagen de la página en la app lleva los logos de la identidad arriba, como la del visor (`VisorApp.tsx`,
 * `Encabezado.logos`).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { urlImagenTablero } from "../../../../api/dashboardTablero";
import { normalizarTablero } from "../modelo/normalizar";
import type { Pagina } from "../modelo/tipos";
import { AccionesEnLaApp } from "./AccionesEnLaApp";
import { imagenesDeLogos } from "./logosDeLaImagen";
import type { Encabezado } from "./publicado/ExportarImagen";

const pedidos: Encabezado[] = [];
vi.mock("./publicado/ExportarImagen", async (original) => ({
  ...(await original<typeof import("./publicado/ExportarImagen")>()),
  imagenDeNodo: vi.fn(async (_nodo: HTMLElement, e: Encabezado) => {
    pedidos.push(e);
    return new Blob(["png"], { type: "image/png" });
  }),
}));
vi.mock("../../../../components/entregables/entregaArchivo", () => ({ descargarLocal: vi.fn() }));
// La dirección real lleva la sesión del navegador; aquí basta una por id.
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  urlImagenTablero: (id: string) => `/api/dashboard/tablero/imagenes/${id}`,
}));

const PAGINA: Pagina = { id: "p1", nombre: "Resultados", icono: "", base_datos: null, filtro: null, bloques: [] };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  pedidos.length = 0;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("imagen de la página en la app", () => {
  it("el encabezado lleva los logos de la identidad, en su orden", async () => {
    const tablero = normalizarTablero({ identidad: { titulo: "Estudio", logos: [{ id: "logo-a", alt: "Logo A" }, { id: "logo-b", alt: "Logo B" }] } });
    act(() =>
      root.render(
        <MemoryRouter>
          <div className="tablero-diseno">
            <div className="tb-pagina" />
            <AccionesEnLaApp tablero={tablero} pagina={PAGINA} filtro={[]} rotulo={(v) => v} categoria={() => null} casos="1,283 casos en el estudio" />
          </div>
        </MemoryRouter>,
      ),
    );
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Imagen de la página"));
    expect(boton).toBeDefined();
    await act(async () => {
      boton?.click();
    });
    expect(pedidos).toHaveLength(1);
    const logos = pedidos[0].logos ?? [];
    expect(logos.map((l) => l.getAttribute("src"))).toEqual([urlImagenTablero("logo-a"), urlImagenTablero("logo-b")]);
    expect(logos.map((l) => l.alt)).toEqual(["Logo A", "Logo B"]);
  });

  it("sin logos en la identidad, la imagen va sin ellos", () => {
    expect(imagenesDeLogos([], urlImagenTablero)).toEqual([]);
  });
});
