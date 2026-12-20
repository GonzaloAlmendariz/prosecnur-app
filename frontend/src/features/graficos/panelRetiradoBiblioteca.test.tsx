// @vitest-environment happy-dom
// G10 (decisión de Gonzalo, 2026-11-14): la Biblioteca de modelos (`panel=biblioteca-slides`) se retiró. Un enlace
// guardado con ese panel abre el selector de Tipo de lámina en Láminas, en modo insertar; el id viejo no se declara,
// no se monta y no se escribe.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PANELES_POR_MODULO } from "../../lib/navegacion/manifiesto";
import { PANELES_GRAFICOS, PANELES_RETIRADOS_GRAFICOS, searchDePanelRetirado } from "./panelesGraficos";
import { useSelectoresUi } from "./laminas/selectores/selectoresStore";

vi.mock("./useGraficosRegistry", () => ({ useGraficosRegistry: () => ({ slidesById: {} }) }));
vi.mock("./avisosPlan", () => ({ useAnuncioAvisosPlan: () => undefined }));

const { GraficosLibrariesHost } = await import("./GraficosLibrariesHost");

const featureDir = path.dirname(fileURLToPath(import.meta.url));

function archivosDeProduccion(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) return archivosDeProduccion(ruta);
    if (!/\.tsx?$/.test(entrada.name) || /\.test\.tsx?$/.test(entrada.name)) return [];
    return [ruta];
  });
}

describe("searchDePanelRetirado", () => {
  it("lleva la Biblioteca de modelos al selector de Tipo de lámina en Láminas y conserva lo demás", () => {
    expect(searchDePanelRetirado("?seccion=graficos&pestana=reglas&panel=biblioteca-slides&foco=s-1"))
      .toBe("?seccion=graficos&pestana=laminas&panel=tipo-lamina&foco=s-1");
    expect(searchDePanelRetirado("?seccion=graficos&panel=biblioteca-slides"))
      .toBe("?seccion=graficos&panel=tipo-lamina&pestana=laminas");
  });

  it("lleva la Biblioteca de graficadores a Tipo de gráfico y el resumen ejecutivo a Tipo de lámina (19-12)", () => {
    expect(searchDePanelRetirado("?seccion=graficos&panel=biblioteca-graficadores"))
      .toBe("?seccion=graficos&panel=tipo-grafico&pestana=laminas");
    expect(searchDePanelRetirado("?seccion=graficos&pestana=laminas&panel=resumen-ejecutivo&foco=s-2"))
      .toBe("?seccion=graficos&pestana=laminas&panel=tipo-lamina&foco=s-2");
  });

  it("no toca una dirección sin panel retirado", () => {
    expect(searchDePanelRetirado("?seccion=graficos&pestana=laminas&panel=tipo-lamina")).toBeNull();
    expect(searchDePanelRetirado("?seccion=graficos&pestana=laminas&panel=tipo-grafico")).toBeNull();
    expect(searchDePanelRetirado("")).toBeNull();
  });

  it("los ids retirados no se declaran en Gráficos ni en el manifiesto de Procesamiento", () => {
    const retirados = ["biblioteca-slides", "biblioteca-graficadores", "resumen-ejecutivo"];
    expect(Object.keys(PANELES_RETIRADOS_GRAFICOS)).toEqual(retirados);
    for (const id of retirados) {
      expect(PANELES_GRAFICOS.map((p) => p.id)).not.toContain(id);
      expect((PANELES_POR_MODULO.procesamiento ?? []).map((p) => p.id)).not.toContain(id);
    }
  });

  it("ningún archivo de producción escribe ni monta la Biblioteca de modelos", () => {
    // Centinela: el barrido tiene que ver el feature y el árbol; si el filtro deja de casar, no pasa en verde.
    expect(archivosDeProduccion(featureDir).length).toBeGreaterThan(100);
    expect(archivosDeProduccion(path.resolve(featureDir, "../..")).length).toBeGreaterThan(1000);
    const conElId = archivosDeProduccion(featureDir)
      .filter((ruta) => fs.readFileSync(ruta, "utf8").includes("biblioteca-slides"))
      .map((ruta) => path.relative(featureDir, ruta));
    expect(conElId).toEqual(["panelesGraficos.ts"]);
    const montajes = archivosDeProduccion(path.resolve(featureDir, "../.."))
      .filter((ruta) => /<SlidePicker\b|<SlidePickerTrigger\b|openSlidesLibrary/.test(fs.readFileSync(ruta, "utf8")))
      .map((ruta) => path.relative(featureDir, ruta));
    expect(montajes).toEqual([]);
  });
});

describe("GraficosLibrariesHost con un enlace viejo", () => {
  let contenedor: HTMLDivElement;
  let raiz: Root;
  let ubicacion = "";

  function Ubicacion() {
    const location = useLocation();
    ubicacion = location.search;
    return null;
  }

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    contenedor = document.createElement("div");
    document.body.appendChild(contenedor);
    raiz = createRoot(contenedor);
    useSelectoresUi.getState().prepararLamina("cambiar");
  });

  afterEach(() => {
    act(() => raiz.unmount());
    contenedor.remove();
  });

  it("reescribe la dirección al selector en modo insertar y sólo entonces monta las pestañas", async () => {
    const montadas = vi.fn();
    function Pestanas() {
      montadas(useLocation().search);
      return null;
    }
    await act(async () => {
      raiz.render(
        <MemoryRouter initialEntries={["/procesamiento?seccion=graficos&pestana=reglas&panel=biblioteca-slides"]}>
          <GraficosLibrariesHost><Pestanas /></GraficosLibrariesHost>
          <Ubicacion />
        </MemoryRouter>,
      );
    });
    expect(ubicacion).toBe("?seccion=graficos&pestana=laminas&panel=tipo-lamina");
    expect(useSelectoresUi.getState().modoLamina).toBe("insertar");
    expect(montadas.mock.calls.map(([search]) => search)).not.toContain(
      "?seccion=graficos&pestana=reglas&panel=biblioteca-slides",
    );
    expect(montadas).toHaveBeenLastCalledWith("?seccion=graficos&pestana=laminas&panel=tipo-lamina");
  });
});
