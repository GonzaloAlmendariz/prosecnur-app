// @vitest-environment happy-dom
/**
 * M3 (16 nov 2026): el conmutador de subvistas del territorial es un GlidingRadioGroup (la opción elegida se
 * desliza y se recorre con flechas), las subvistas que pinta la página usan el mismo rótulo sin ícono (la cabecera
 * no cambia de forma) y el cuerpo de la mesa entra con un fundido al cambiar de subvista, no al cambiar de pestaña.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CabeceraTerritorial } from "./ChromeTerritorial";
import { esCambioDeSubvista, marcaDeSubvista, RotuloDePestana, RotuloDePestanaProvider, type RotuloDePestanaValor } from "./RotuloDePestana";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SUBVISTAS = [
  { panel: null, etiqueta: "Registro" },
  { panel: "gps", etiqueta: "GPS" },
  { panel: "duracion", etiqueta: "Duración" },
];

const valor = (panel: string | null, onSubvista = vi.fn(), subvistas = SUBVISTAS): RotuloDePestanaValor => ({
  antetitulo: "Control",
  titulo: "Bandeja",
  subvistas,
  panel,
  onSubvista,
});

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

/** La mesa real: `main.mon-workbench-main > .mon-workbench-content`, con el rótulo dentro del cuerpo. */
function Mesa({ v }: { v: RotuloDePestanaValor }) {
  return (
    <main className="mon-workbench-main">
      <div className="mon-workbench-content">
        <RotuloDePestanaProvider valor={v}>
          <RotuloDePestana />
        </RotuloDePestanaProvider>
      </div>
    </main>
  );
}

const cuerpo = () => host.querySelector<HTMLElement>(".mon-workbench-content");

describe("el conmutador de subvistas", () => {
  test("es un radiogroup deslizante con su nombre, cada opción un radio con su estado", () => {
    const html = renderToStaticMarkup(<RotuloDePestanaProvider valor={valor("gps")}><RotuloDePestana /></RotuloDePestanaProvider>);
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Vista de la pestaña"');
    expect(html).toContain("pulso-gliding-tab-list");
    // El segmentado del kit, el mismo de los otros tres modos (SelectorDeSubvistas).
    expect(html).toContain("pulso-segmentado is-compacto");
    expect(html).toContain("pulso-gliding-tab-indicator");
    expect(html.match(/role="radio"/g)).toHaveLength(3);
    expect(html).toMatch(/data-subvista="gps"[^>]*aria-checked="true"|aria-checked="true"[^>]*data-subvista="gps"/);
    // Fuera del botón genérico de monitoreo.css, que pintaba todas las opciones iguales.
    expect(html.match(/data-estilo-propio=""/g)).toHaveLength(3);
  });

  test("las flechas recorren las subvistas y eligen", () => {
    const onSubvista = vi.fn();
    act(() => root.render(<Mesa v={valor(null, onSubvista)} />));
    const elegido = host.querySelector<HTMLButtonElement>('[data-subvista="principal"]')!;
    elegido.focus();
    act(() => {
      elegido.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(onSubvista).toHaveBeenCalledWith("gps");
    act(() => host.querySelector<HTMLButtonElement>('[data-subvista="duracion"]')!.click());
    expect(onSubvista).toHaveBeenLastCalledWith("duracion");
  });

  test("con una sola vista no hay conmutador", () => {
    const html = renderToStaticMarkup(
      <RotuloDePestanaProvider valor={valor(null, vi.fn(), [{ panel: null, etiqueta: "Registro" }])}><RotuloDePestana /></RotuloDePestanaProvider>,
    );
    expect(html).not.toContain("radiogroup");
  });
});

describe("el cuerpo entra con un fundido al cambiar de subvista", () => {
  test("alterna a/b con cada subvista y no se marca al montar", () => {
    act(() => root.render(<Mesa v={valor(null)} />));
    expect(cuerpo()?.getAttribute("data-cambio-subvista")).toBeNull();
    act(() => root.render(<Mesa v={valor("gps")} />));
    expect(cuerpo()?.getAttribute("data-cambio-subvista")).toBe("a");
    act(() => root.render(<Mesa v={valor("duracion")} />));
    expect(cuerpo()?.getAttribute("data-cambio-subvista")).toBe("b");
  });

  test("otra pestaña (otras subvistas) no es un cambio de subvista: esa entrada es de useCambioDeVista", () => {
    act(() => root.render(<Mesa v={valor("gps")} />));
    act(() => root.render(<Mesa v={valor(null, vi.fn(), [{ panel: null, etiqueta: "Resumen" }, { panel: "distritos", etiqueta: "Distritos" }])} />));
    expect(cuerpo()?.getAttribute("data-cambio-subvista")).toBeNull();
  });

  test("la regla pura", () => {
    const ahora = marcaDeSubvista(SUBVISTAS, "gps");
    expect(esCambioDeSubvista(null, ahora)).toBe(false);
    expect(esCambioDeSubvista("principal|gps|duracion#principal", ahora)).toBe(true);
    expect(esCambioDeSubvista("principal|gps|duracion#gps", ahora)).toBe(false);
    expect(esCambioDeSubvista("principal|distritos#principal", ahora)).toBe(false);
    expect(esCambioDeSubvista("#principal", marcaDeSubvista([], null))).toBe(false);
  });
});

describe("la cabecera de las subvistas que pinta la página", () => {
  test("es el mismo rótulo: sin ícono, con el conmutador junto al título", () => {
    const html = renderToStaticMarkup(
      <CabeceraTerritorial
        direccion={{ seccion: "avance", pestana: "resumen", panel: "distritos" }}
        pestanas={[]}
        onSubvista={() => undefined}
      />,
    );
    expect(html).toContain('class="mon-ter-cabecera"');
    expect(html).toContain('class="mon-ter-rotulo"');
    expect(html).toContain('role="radiogroup"');
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("pulso-tab-heading");
    expect(html).toMatch(/data-subvista="distritos"[^>]*aria-checked="true"|aria-checked="true"[^>]*data-subvista="distritos"/);
  });
});
