// @vitest-environment happy-dom
/**
 * El aviso de la lista puede preparar su destino antes de navegar: "La muestra ya se envió … Crear la campaña"
 * abre el diálogo de nueva campaña con Territorial ya elegido (MaterialCampoShell pasa `alAbrir`).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarRegistroDeCampanas } from "../../../api/materialCampanas";
import { REGISTRO_VACIO_CRUDO } from "../../../api/materialCampanas.fixture";
import { accionesDeCampana } from "./accionesDeCampana";
import { hrefDeCampana } from "./direccionDeCampanas";
import { ListaDeCampanas } from "./ListaDeCampanas";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("aviso de la lista con acción", () => {
  it("el enlace del aviso llama a alAbrir al pulsarlo", () => {
    const alAbrir = vi.fn();
    act(() => {
      root.render(
        <MemoryRouter>
          <ListaDeCampanas
            registro={normalizarRegistroDeCampanas(REGISTRO_VACIO_CRUDO)}
            carga="lista"
            error=""
            fuente="registro"
            aviso={{ tono: "ok", texto: "La muestra ya se envió desde Hojas de ruta: falta crear su campaña territorial.", enlace: { href: "/material-campo?panel=nueva-campana", texto: "Crear la campaña", alAbrir } }}
            onCerrarAviso={() => undefined}
            hrefDe={hrefDeCampana}
            accionesDe={(c) => accionesDeCampana(c, { fuente: "registro", correos: 0 })}
            onAccion={() => undefined}
            onNueva={() => undefined}
            onReintentar={() => undefined}
          />
        </MemoryRouter>,
      );
    });
    const enlace = [...host.querySelectorAll("a")].find((a) => a.textContent === "Crear la campaña");
    expect(enlace).toBeTruthy();
    act(() => { enlace?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    expect(alAbrir).toHaveBeenCalledTimes(1);
  });
});
