// @vitest-environment happy-dom
// El catálogo de plataforma de Carga > Bases. Segunda pasada de Procesamiento,
// X12 (a): la conexión se nombra entera (el servidor solo cuando dos conexiones
// se llaman igual) y el completo va en el title. El catálogo se lee solo al
// entrar, una vez, y nada queda elegido hasta que la persona elige.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PlatformImportPanel, type PlatformImportPanelProps } from "./PanelPlataforma";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const nada = () => undefined;
const BASE: PlatformImportPanelProps = {
  provider: "kobo",
  connectionsLoading: false,
  koboConnection: { provider: "kobo", has_token: true } as never,
  smProfiles: [],
  koboProfiles: [{ id: "p1", alias: "PERFILACNUR", base_url: "https://kobo.unhcr.org" }],
  selectedSmProfileId: "",
  selectedKoboProfileId: "p1",
  onSmProfileChange: nada,
  onKoboProfileChange: nada,
  query: "",
  onQueryChange: nada,
  catalogLoading: false,
  catalogoPedido: true,
  onLoadCatalog: nada,
  onRevisarConexiones: nada,
  smSurveys: [],
  koboAssets: [
    { uid: "a1", name: "Hogares 2026", date_modified: "2026-02-01T09:00:00", deployment_active: true },
    { uid: "a2", name: "Evaluación de línea base", date_modified: null, deployment_active: false },
  ],
  selectedSurveyId: "",
  selectedAssetUid: "",
  onSurveySelect: nada,
  onAssetSelect: nada,
  includePartials: false,
  onIncludePartialsChange: nada,
  busy: false,
  importando: false,
  error: "",
  message: "",
  detectedKoboSource: null,
  onImportDetectedKoboSource: nada,
  onImport: nada,
};

async function pintar(cambios: Partial<PlatformImportPanelProps> = {}) {
  await act(async () => {
    root.render(<MemoryRouter><PlatformImportPanel {...BASE} {...cambios} /></MemoryRouter>);
  });
}

const filas = () => Array.from(host.querySelectorAll(".pulso-catalogo-fila strong")).map((e) => e.textContent);
const importar = () => Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Importar") as HTMLButtonElement;

describe("catálogo de plataforma: la conexión", () => {
  test("una conexión se dice con su nombre entero y el servidor queda en el title", async () => {
    await pintar();
    const dato = host.querySelector<HTMLElement>(".pulso-catalogo-conteo > span");
    expect(dato?.textContent).toBe("Conexión PERFILACNUR");
    expect(dato?.title).toBe("PERFILACNUR (kobo.unhcr.org)");
    expect(host.querySelector(".pulso-catalogo-conexion")).toBeNull();
  });

  test("con varias se elige, y dos que se llaman igual se distinguen por su servidor", async () => {
    await pintar({
      koboProfiles: [
        { id: "p1", alias: "Principal", base_url: "https://kf.kobotoolbox.org" },
        { id: "p2", alias: "Principal", base_url: "https://kobo.unhcr.org/" },
      ],
      selectedKoboProfileId: "p2",
    });
    expect(host.querySelector(".pulso-catalogo-conexion")?.textContent).toContain("Principal (kobo.unhcr.org)");
  });

  test("sin conexión lleva a Configuración y no pide el catálogo", async () => {
    const onLoadCatalog = vi.fn();
    const onRevisarConexiones = vi.fn();
    await pintar({ koboConnection: undefined, catalogoPedido: false, onLoadCatalog, onRevisarConexiones });
    expect(host.textContent).toContain("KoboToolbox sin conexión");
    expect(host.textContent).toContain("Abrir Cuentas conectadas");
    expect(onLoadCatalog).not.toHaveBeenCalled();
    expect(onRevisarConexiones).toHaveBeenCalledTimes(1);
  });
});

describe("catálogo de plataforma: lectura y elección", () => {
  test("se lee al entrar y, pedido una vez, no se vuelve a pedir solo aunque haya fallado", async () => {
    const onLoadCatalog = vi.fn();
    await pintar({ catalogoPedido: false, koboAssets: [], onLoadCatalog });
    expect(onLoadCatalog).toHaveBeenCalledWith(false);
    await pintar({ catalogoPedido: true, koboAssets: [], onLoadCatalog, error: "Sin respuesta" });
    expect(onLoadCatalog).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Sin respuesta");
    expect(host.textContent).not.toContain("La cuenta no tiene proyectos");
  });

  test("nada queda elegido de antemano: Importar espera y dice qué falta", async () => {
    await pintar();
    expect(host.querySelectorAll("input[type='radio']:checked")).toHaveLength(0);
    expect(importar().disabled).toBe(true);
    expect(host.textContent).toContain("Elige un proyecto");
    await pintar({ selectedAssetUid: "a2" });
    expect(importar().disabled).toBe(false);
    expect(host.textContent).not.toContain("Elige un proyecto");
  });

  test("la búsqueda filtra lo leído sin mirar tildes y sin coincidencias ofrece borrarla", async () => {
    await pintar({ query: "evaluacion base" });
    expect(filas()).toEqual(["Evaluación de línea base"]);
    expect(host.querySelector(".pulso-catalogo-conteo")?.textContent).toContain("1 de 2 proyectos");
    const onQueryChange = vi.fn();
    await pintar({ query: "nada que ver", onQueryChange });
    expect(host.textContent).toContain('Sin proyectos con "nada que ver"');
    await act(async () => { (Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Borrar la búsqueda") as HTMLButtonElement).click(); });
    expect(onQueryChange).toHaveBeenCalledWith("");
  });

  test("no vuelve a preguntar la plataforma: solo se listan las fuentes de la elegida", async () => {
    await pintar();
    expect(host.textContent).not.toContain("SurveyMonkey");
    expect(filas()).toHaveLength(2);
  });
});
