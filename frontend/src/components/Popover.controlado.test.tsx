// @vitest-environment happy-dom
// Opciones del Popover que usa la ayuda del armador por piezas: estado controlado (`open` + `onOpenChange`), ubicación
// propia que el Popover no pisa al desplazarse, y foco en el panel que vuelve al disparador con Escape.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Popover, type PosicionarPopover } from "./Popover";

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

const esperar = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const panel = () => document.querySelector<HTMLElement>(".pulso-popover");
const disparador = () => host.querySelector<HTMLButtonElement>("button[data-disparador]")!;
const tecla = (el: Element, key: string) =>
  act(() => { el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });

function Controlado({ posicionar, onCambio }: { posicionar?: PosicionarPopover; onCambio?: (abierto: boolean) => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Popover open={abierto} onOpenChange={(a) => { onCambio?.(a); setAbierto(a); }} posicionar={posicionar} enfocarPanel
        ariaLabel="Ayuda" trigger={<button type="button" data-disparador="">?</button>}>
        <p>Contenido</p>
      </Popover>
      <button type="button" data-externo="" onClick={() => setAbierto(false)}>cerrar desde fuera</button>
    </>
  );
}

describe("Popover controlado, con ubicación propia y foco", () => {
  test("el clic solo pide abrir; el panel sigue al valor de `open` y un cierre externo lo quita", async () => {
    const onCambio = vi.fn();
    act(() => root.render(<Controlado onCambio={onCambio} />));
    act(() => disparador().click());
    expect(onCambio).toHaveBeenLastCalledWith(true);
    expect(panel()).not.toBeNull();
    expect(disparador().getAttribute("aria-expanded")).toBe("true");
    act(() => host.querySelector<HTMLButtonElement>("button[data-externo]")!.click());
    await esperar(150);
    expect(panel()).toBeNull();
  });

  test("sin `onOpenChange` que lo acepte, el gesto no abre un Popover controlado", () => {
    act(() => root.render(
      <Popover open={false} onOpenChange={() => undefined} trigger={<button type="button" data-disparador="">?</button>}>
        <p>Contenido</p>
      </Popover>,
    ));
    act(() => disparador().click());
    expect(panel()).toBeNull();
  });

  test("la ubicación propia escribe top y left y el Popover no los pisa al desplazarse", () => {
    const posicionar = vi.fn<PosicionarPopover>((m) => { m.style.top = "40px"; m.style.left = "70px"; });
    act(() => root.render(<Controlado posicionar={posicionar} />));
    act(() => disparador().click());
    const p = panel()!;
    expect(posicionar).toHaveBeenCalledWith(p, disparador());
    expect(p.style.top).toBe("40px");
    expect(p.style.left).toBe("70px");
    expect(p.style.maxWidth).toBe("");
    posicionar.mockImplementation((m) => { m.style.top = "12px"; });
    act(() => { window.dispatchEvent(new Event("scroll")); });
    expect(p.style.top).toBe("12px");
    expect(p.style.left).toBe("70px");
  });

  test("si la ubicación propia devuelve false, el Popover pide cerrarse", async () => {
    let fuera = false;
    act(() => root.render(<Controlado posicionar={() => (fuera ? false : undefined)} />));
    act(() => disparador().click());
    expect(panel()).not.toBeNull();
    fuera = true;
    act(() => { window.dispatchEvent(new Event("scroll")); });
    await esperar(150);
    expect(panel()).toBeNull();
  });

  test("con enfocarPanel, el foco entra al panel y Escape lo devuelve al disparador", async () => {
    act(() => root.render(<Controlado />));
    act(() => disparador().click());
    const p = panel()!;
    expect(p.getAttribute("role")).toBe("dialog");
    expect(p.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(p);
    tecla(p, "Escape");
    expect(document.activeElement).toBe(disparador());
    await esperar(150);
    expect(panel()).toBeNull();
  });

  test("con enfocarPanel, un Escape que nace fuera del panel no lo cierra", () => {
    act(() => root.render(<Controlado />));
    act(() => disparador().click());
    tecla(host.querySelector("button[data-externo]")!, "Escape");
    expect(panel()?.dataset.state).toBe("open");
  });
});

describe("Popover sin control: el comportamiento de siempre", () => {
  function SinControl({ clave }: { clave: number }) {
    return (
      <Popover openOn="hover" hoverOpenDelay={10} hoverCloseDelay={10} cerrarAlCambiar={clave}
        trigger={<button type="button" data-disparador="">?</button>}>
        <p>Contenido</p>
      </Popover>
    );
  }
  const raton = (el: Element, tipo: "mouseover" | "mouseout") =>
    act(() => { el.dispatchEvent(new MouseEvent(tipo, { bubbles: true })); });

  test("hover abre y cierra con sus retardos, y cerrarAlCambiar lo cierra", async () => {
    act(() => root.render(<SinControl clave={1} />));
    raton(disparador(), "mouseover");
    expect(panel()).toBeNull();
    await esperar(30);
    expect(panel()?.dataset.state).toBe("open");
    raton(disparador(), "mouseout");
    await esperar(160);
    expect(panel()).toBeNull();
    raton(disparador(), "mouseover");
    await esperar(30);
    expect(panel()).not.toBeNull();
    act(() => root.render(<SinControl clave={2} />));
    await esperar(150);
    expect(panel()).toBeNull();
  });

  test("clic abre; Escape desde cualquier sitio y clic fuera cierran", async () => {
    act(() => root.render(
      <Popover trigger={<button type="button" data-disparador="">?</button>}><p>Contenido</p></Popover>,
    ));
    act(() => disparador().click());
    expect(panel()).not.toBeNull();
    expect(panel()!.hasAttribute("tabindex")).toBe(false);
    tecla(document.body, "Escape");
    await esperar(150);
    expect(panel()).toBeNull();
    act(() => disparador().click());
    act(() => { document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); });
    await esperar(150);
    expect(panel()).toBeNull();
  });
});
