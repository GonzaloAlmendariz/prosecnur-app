// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../../api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../api/client")>();
  return { ...real, apiConnectionsList: vi.fn(() => Promise.resolve({ connections: [] })) };
});
vi.mock("../../../api/publicacionCloudflare", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../api/publicacionCloudflare")>();
  return { ...real, apiCloudflareConexion: vi.fn(() => Promise.resolve({ tieneToken: false, tokenEnmascarado: "", cuenta: null, subdominio: null })) };
});

import { GlobalSettingsDialog } from "../GlobalSettingsDialog";
import { RELEASE_NOTES } from "../releaseNotes";
import { normalizarTamano } from "./tamanoInterfaz";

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
});

async function abrir(onClose = vi.fn(), seccion: "connections" | "notes" = "connections") {
  await act(async () => {
    root.render(<GlobalSettingsDialog open notes={RELEASE_NOTES} pulsoName="Prosecnur" onClose={onClose} seccionInicial={seccion} />);
  });
  await act(async () => new Promise((r) => setTimeout(r, 20)));
  return onClose;
}

describe("Ajustes", () => {
  test("el rail nombra las secciones por tarea y las cuentas van agrupadas por lo que se quiere hacer", async () => {
    await abrir();
    const rail = [...document.querySelectorAll('[role="tab"] strong')].map((nodo) => nodo.textContent);
    expect(rail).toEqual(["Cuentas conectadas", "Proyecto", "Pantalla", "Vocabulario", "Novedades", "Acerca de"]);
    const grupos = [...document.querySelectorAll(".ajustes-grupo .pulso-panel-title, .ajustes-grupo h3, .ajustes-grupo [id^='ajustes-grupo-']")]
      .map((nodo) => nodo.textContent)
      .filter((texto, indice, lista) => texto && lista.indexOf(texto) === indice);
    expect(grupos).toEqual(["Traer formularios y respuestas", "Hojas de cálculo compartidas", "Envío de correos", "Publicar tableros en la web"]);
    // Cerradas, las fichas no muestran formularios: solo el estado y "Conectar".
    expect(document.querySelectorAll(".ajustes-cuenta input")).toHaveLength(0);
    expect(document.body.textContent).toContain("Sin conectar");
  });

  test("Esc cierra Ajustes, salvo que un menú de adentro ya lo haya usado", async () => {
    const onClose = await abrir();
    const consumido = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    consumido.preventDefault();
    act(() => { window.dispatchEvent(consumido); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true })); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("Novedades muestra las tres últimas versiones y ofrece las anteriores", async () => {
    await abrir(vi.fn(), "notes");
    expect(document.querySelectorAll(".ajustes-version")).toHaveLength(3);
    expect(document.body.textContent).toContain(`Versión ${RELEASE_NOTES[0].version}`);
    expect(document.body.textContent).toContain(`Ver ${RELEASE_NOTES.length - 3} versiones anteriores`);
  });
});

describe("tamaño de la interfaz", () => {
  test("lleva cualquier valor al tamaño ofrecido más cercano", () => {
    expect(normalizarTamano(1.3)).toBe(1.25);
    expect(normalizarTamano("0.5")).toBe(0.9);
    expect(normalizarTamano("x")).toBe(1);
    expect(normalizarTamano(1.1)).toBe(1.1);
  });
});
