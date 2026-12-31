// @vitest-environment happy-dom
// "Abrir Cuentas conectadas" desde Publicación llega con la tarjeta de Cloudflare a la vista y con el foco en ella
// (revisión del 2026-11-23: abría Conexiones arriba de todo y había que buscarla).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../api/client")>();
  return { ...real, apiConnectionsList: vi.fn(() => new Promise(() => {})) };
});

import { GlobalSettingsDialog } from "./GlobalSettingsDialog";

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

describe("Configuración abierta en una tarjeta", () => {
  test("con tarjetaInicial=cloudflare, la tarjeta de Cloudflare se desplaza a la vista y recibe el foco", async () => {
    const vistas: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      vistas.push(this);
    };
    try {
      act(() => root.render(<GlobalSettingsDialog open notes={[]} pulsoName="Prosecnur" onClose={() => {}} seccionInicial="connections" tarjetaInicial="cloudflare" />));
      await act(async () => new Promise((r) => setTimeout(r, 60)));
      const tarjeta = document.querySelector('[data-tarjeta-de-configuracion="cloudflare"]');
      expect(tarjeta).not.toBeNull();
      expect(document.activeElement).toBe(tarjeta);
      expect(vistas).toContain(tarjeta);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  test("sin tarjeta, el foco no salta a Cloudflare", async () => {
    act(() => root.render(<GlobalSettingsDialog open notes={[]} pulsoName="Prosecnur" onClose={() => {}} seccionInicial="connections" />));
    await act(async () => new Promise((r) => setTimeout(r, 60)));
    expect(document.activeElement?.getAttribute("data-tarjeta-de-configuracion")).toBeNull();
  });
});
