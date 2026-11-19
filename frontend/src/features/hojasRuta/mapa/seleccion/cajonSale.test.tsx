// @vitest-environment happy-dom
/**
 * Remate M4-7: el cajón "Tablas de la selección" no desaparece en seco. Al cerrarse sigue montado con
 * `data-saliendo` mientras dura su salida y luego se retira; cambiar de pestaña no lo hace salir y volver a entrar;
 * con movimiento reducido se retira de inmediato.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SeleccionCajon } from "./SeleccionPaneles";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let caja: HTMLDivElement;
let ir: (search: string) => void = () => undefined;
function Mando() { const n = useNavigate(); ir = (s) => n({ search: s }); return null; }

function pintar() {
  act(() => {
    raiz.render(
      <MemoryRouter initialEntries={["/hojas-ruta?seccion=seleccion&pestana=cuotas"]}>
        <Mando />
        <SeleccionCajon titulares={[]} reemplazos={[]} cuotas={null} />
      </MemoryRouter>,
    );
  });
}
const cajon = () => caja.querySelector<HTMLElement>(".hr-sel-cajon");
const reducido = (si: boolean) => {
  window.matchMedia = ((q: string) => ({ matches: si && q.includes("reduce"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
};

beforeEach(() => {
  vi.useFakeTimers();
  caja = document.createElement("div");
  document.body.appendChild(caja);
  raiz = createRoot(caja);
});
afterEach(() => { act(() => raiz.unmount()); caja.remove(); vi.useRealTimers(); });

describe("salida del cajón de tablas", () => {
  it("al cerrar sigue montado con data-saliendo y luego se desmonta", () => {
    reducido(false);
    pintar();
    expect(cajon()).not.toBeNull();
    expect(cajon()?.hasAttribute("data-saliendo")).toBe(false);
    act(() => ir("?seccion=seleccion"));
    expect(cajon()).not.toBeNull();
    expect(cajon()?.hasAttribute("data-saliendo")).toBe(true);
    expect(cajon()?.getAttribute("aria-hidden")).toBe("true");
    act(() => { vi.advanceTimersByTime(500); });
    expect(cajon()).toBeNull();
  });

  it("cambiar de pestaña no lo hace salir", () => {
    reducido(false);
    pintar();
    act(() => ir("?seccion=seleccion&pestana=titulares"));
    expect(cajon()).not.toBeNull();
    expect(cajon()?.hasAttribute("data-saliendo")).toBe(false);
  });

  it("con movimiento reducido se desmonta de inmediato", () => {
    reducido(true);
    pintar();
    act(() => ir("?seccion=seleccion"));
    expect(cajon()).toBeNull();
  });
});
