// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { ProveedorDeTooltips, RELEVO_TOOLTIP_MS, RETARDO_TOOLTIP_MS, Tooltip } from "./Tooltip";
import { PulsoButton } from "./PulsoButton";
import { BotonCerrar } from "./BotonCerrar";
import { ChromeOverflowMenu } from "./ChromeOverflowMenu";
import { ModuleCommandBar } from "./ModuleCommandBar";
import { Download } from "../vendor/lucide-react";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hoja = fs.readFileSync(path.join(__dirname, "kit-tooltip.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

let raiz: Root | null = null;

function montar(nodo: React.ReactElement): HTMLElement {
  const contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  act(() => raiz!.render(<ProveedorDeTooltips>{nodo}</ProveedorDeTooltips>));
  return contenedor;
}

function globo(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>(".pulso-tooltip");
}

afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = "";
});

describe("Tooltip", () => {
  it("el foco de teclado lo abre sin retardo y el blur lo cierra", () => {
    const c = montar(
      <Tooltip texto="Deshacer">
        <button type="button" aria-label="Deshacer cambio">x</button>
      </Tooltip>,
    );
    const boton = c.querySelector("button")!;
    expect(globo()).toBeNull();
    act(() => boton.focus());
    expect(globo()?.textContent).toContain("Deshacer");
    // Radix describe al disparador con el globo; el nombre accesible se conserva.
    const descrito = boton.getAttribute("aria-describedby");
    expect(descrito).toBeTruthy();
    expect(document.getElementById(descrito!)?.textContent).toContain("Deshacer");
    expect(boton.getAttribute("aria-label")).toBe("Deshacer cambio");
    act(() => boton.blur());
    expect(globo()).toBeNull();
    expect(boton.hasAttribute("aria-describedby")).toBe(false);
  });

  it("un foco que no es visible (puesto por código tras un clic) no lo abre", () => {
    const c = montar(
      <Tooltip texto="Deshacer">
        <button type="button" aria-label="Deshacer">x</button>
      </Tooltip>,
    );
    const boton = c.querySelector("button")!;
    const original = boton.matches.bind(boton);
    boton.matches = ((selector: string) => (selector === ":focus-visible" ? false : original(selector))) as typeof boton.matches;
    act(() => boton.focus());
    expect(globo()).toBeNull();
  });

  it("Escape cierra el globo sin quedarse con la tecla: sigue hasta la superficie de abajo", () => {
    const c = montar(
      <Tooltip texto="Cerrar propuesta">
        <button type="button" aria-label="Cerrar propuesta">x</button>
      </Tooltip>,
    );
    const boton = c.querySelector("button")!;
    act(() => boton.focus());
    expect(globo()).not.toBeNull();
    let vistoAbajo: boolean | null = null;
    const abajo = (e: KeyboardEvent) => { vistoAbajo = e.defaultPrevented; };
    document.addEventListener("keydown", abajo);
    act(() => {
      boton.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    document.removeEventListener("keydown", abajo);
    expect(globo()).toBeNull();
    // Radix marcaba el Escape como atendido por el globo; ahora llega intacto.
    expect(vistoAbajo).toBe(false);
    // Y el globo vuelve a salir en el siguiente foco.
    act(() => boton.blur());
    act(() => boton.focus());
    expect(globo()).not.toBeNull();
  });

  it("dibuja el atajo como tecla", () => {
    const c = montar(
      <Tooltip texto="Deshacer" atajo="⌘Z">
        <button type="button" aria-label="Deshacer">x</button>
      </Tooltip>,
    );
    act(() => c.querySelector("button")!.focus());
    const tecla = globo()?.querySelector("kbd.pulso-tooltip-atajo");
    expect(tecla?.textContent).toBe("⌘Z");
  });

  it("con texto vacío devuelve el disparador sin envolver", () => {
    const solo = renderToStaticMarkup(<button type="button" aria-label="Deshacer">x</button>);
    const conVacio = renderToStaticMarkup(
      <Tooltip texto="  ">
        <button type="button" aria-label="Deshacer">x</button>
      </Tooltip>,
    );
    expect(conVacio).toBe(solo);
    expect(conVacio).not.toContain("data-state");
  });

  it("funciona fuera del proveedor de la raíz (trae uno propio)", () => {
    const contenedor = document.createElement("div");
    document.body.appendChild(contenedor);
    raiz = createRoot(contenedor);
    act(() =>
      raiz!.render(
        <Tooltip texto="Exportar">
          <button type="button" aria-label="Exportar">x</button>
        </Tooltip>,
      ),
    );
    act(() => contenedor.querySelector("button")!.focus());
    expect(globo()?.textContent).toContain("Exportar");
  });

  it("los tiempos del proveedor: 450 ms el primero y relevo de 300 ms", () => {
    expect(RETARDO_TOOLTIP_MS).toBe(450);
    expect(RELEVO_TOOLTIP_MS).toBe(300);
  });
});

describe("kit-tooltip.css", () => {
  it("superficie con tokens, sin hex, sin flecha y sin capturar el puntero", () => {
    expect(hoja).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(hoja).toMatch(/\.pulso-tooltip\s*\{[^}]*pointer-events:\s*none/);
    expect(hoja).toMatch(/z-index:\s*calc\(var\(--pulso-z-modal\)\s*\+\s*\d+\)/);
    expect(hoja).toMatch(/box-shadow:\s*var\(--pulso-shadow-popover\)/);
  });

  it("anima la apertura con espera y deja el relevo entre vecinos sin animación", () => {
    expect(hoja).toMatch(/\[data-state="delayed-open"\]\s*\{\s*animation:/);
    expect(hoja).not.toMatch(/\[data-state="instant-open"\]/);
    expect(hoja).toMatch(/\[data-state="closed"\]\s*\{\s*animation:/);
  });
});

describe("adopción en el kit", () => {
  it("PulsoButton con ayuda describe al botón y no lleva title", () => {
    const c = montar(
      <PulsoButton variant="icon" aria-label="Descargar" ayuda="Descargar base" title="viejo">
        <Download size={16} aria-hidden />
      </PulsoButton>,
    );
    const boton = c.querySelector("button")!;
    expect(boton.hasAttribute("title")).toBe(false);
    act(() => boton.focus());
    const descrito = boton.getAttribute("aria-describedby");
    expect(document.getElementById(descrito!)?.textContent).toBe("Descargar base");
  });

  it("PulsoButton sin ayuda no cambia: ni envoltura ni globo", () => {
    const html = renderToStaticMarkup(
      <PulsoButton variant="secondary" title="Detalle">Exportar</PulsoButton>,
    );
    expect(html).toBe('<button title="Detalle" type="button" class="pulso-button pulso-button--secondary pulso-button--md">Exportar</button>');
  });

  it("BotonCerrar muestra su nombre y, si se le pide, la tecla Esc", () => {
    const c = montar(<BotonCerrar aria-label="Cerrar propuesta" atajo="Esc" />);
    const boton = c.querySelector("button")!;
    expect(boton.hasAttribute("title")).toBe(false);
    act(() => boton.focus());
    expect(globo()?.querySelector(".pulso-tooltip-texto")?.textContent).toBe("Cerrar propuesta");
    expect(globo()?.querySelector("kbd")?.textContent).toBe("Esc");
    expect(boton.getAttribute("aria-label")).toBe("Cerrar propuesta");
  });

  it("el menú de desborde y la acción de solo ícono de la barra usan el globo, no title", () => {
    const c = montar(
      <ModuleCommandBar
        modulo="procesamiento"
        ariaLabel="Acciones"
        densidad="tight"
        acciones={[
          { id: "a", label: "Descargar", icon: Download, rank: 1, onSelect: () => undefined },
          { id: "b", label: "Otra", rank: 2, onSelect: () => undefined },
        ]}
      />,
    );
    const iconos = [...c.querySelectorAll<HTMLButtonElement>("button.pulso-button--icon")];
    expect(iconos.map((b) => b.getAttribute("aria-label"))).toEqual(["Descargar", "Más acciones (1)"]);
    for (const b of iconos) expect(b.hasAttribute("title")).toBe(false);
    act(() => iconos[1].focus());
    expect(globo()?.textContent).toContain("Más acciones (1)");
  });

  it("ChromeOverflowMenu sigue abriendo su menú con el globo puesto", () => {
    const c = montar(
      <ChromeOverflowMenu acciones={[{ id: "x", label: "Exportar", rank: 2, onSelect: () => undefined }]} estado={[]} />,
    );
    const boton = c.querySelector("button")!;
    act(() => boton.click());
    expect(boton.getAttribute("aria-expanded")).toBe("true");
    expect(document.body.querySelector(".pulso-popover")?.textContent).toContain("Exportar");
  });
});
