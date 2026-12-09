// @vitest-environment happy-dom
/**
 * "Marcar como cerrada" vive en el menú de la campaña abierta (decisión de Gonzalo, 09-12): primera opción,
 * con el nombre de la sección, y el menú se pinta aunque no haya otras acciones.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CampanaMaterial } from "../../../api/materialCampanas";
import { MenuDeCampana } from "./MenuDeCampana";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const CAMPANA = {
  id: "tel-1", tipo: "telefonica", name: "Barrido", actor: "", created_at: null, archived: false,
  persisted: true, ref: "principal", estado: null,
} as CampanaMaterial;

function abrir() {
  const boton = host.querySelector<HTMLButtonElement>("button.rec-campana-menu-boton");
  act(() => {
    boton?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
    boton?.click();
  });
}

const items = () => Array.from(document.body.querySelectorAll<HTMLButtonElement>(".rec-campana-menu-item"));

describe("MenuDeCampana con cierre", () => {
  it("lleva el cierre como primera opción y llama al shell", () => {
    const onAlternar = vi.fn();
    act(() => {
      root.render(
        <MenuDeCampana
          campana={CAMPANA}
          acciones={[{ id: "renombrar", label: "Renombrar", motivo: null, peligrosa: false }]}
          onAccion={() => undefined}
          cierre={{ seccion: "Origen", cerrada: false, onAlternar }}
        />,
      );
    });
    abrir();
    expect(items().map((b) => b.textContent)).toEqual(["Marcar Origen como cerrada", "Renombrar"]);
    act(() => { items()[0].click(); });
    expect(onAlternar).toHaveBeenCalledTimes(1);
  });

  it("dice Reabrir cuando la sección ya está cerrada y se pinta sin otras acciones", () => {
    act(() => {
      root.render(
        <MenuDeCampana campana={CAMPANA} acciones={[]} onAccion={() => undefined} cierre={{ seccion: "Entrega", cerrada: true, onAlternar: () => undefined }} />,
      );
    });
    abrir();
    expect(items().map((b) => [b.textContent, b.getAttribute("aria-pressed")])).toEqual([["Reabrir Entrega", "true"]]);
  });

  it("sin acciones ni cierre no pinta el menú", () => {
    act(() => { root.render(<MenuDeCampana campana={CAMPANA} acciones={[]} onAccion={() => undefined} />); });
    expect(host.querySelector("button")).toBeNull();
  });
});
