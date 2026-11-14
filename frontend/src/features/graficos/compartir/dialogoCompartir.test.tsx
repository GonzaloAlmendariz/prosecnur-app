// @vitest-environment happy-dom
// G2 de la segunda pasada de Gráficos (2026-11-14): "Plan portátil" y "Exportar o importar secciones" montan el Dialog
// del kit (capa de modal, no la de la barra del informe) y sus acciones viven en el pie fijo, no bajo el pliegue del
// cuerpo con el pie vacío. Fuera del diálogo (el popover del Editor anterior) las acciones siguen en su lugar.
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PANEL_PLAN_PORTATIL } from "../panelesGraficos";
import { DialogoCompartir } from "./DialogoCompartir";
import { AccionesCompartir } from "./ranuraAcciones";
import { textoResumenPaquete } from "./PlanPortatilContenido";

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
  document.body.innerHTML = "";
});

function Cuerpo() {
  return (
    <div>
      <p>Revisión del paquete</p>
      <AccionesCompartir><button type="button">Exportar plan</button></AccionesCompartir>
    </div>
  );
}

describe("diálogo de compartir", () => {
  it("es el Dialog del kit y lleva las acciones del cuerpo al pie", async () => {
    const retorno = createRef<HTMLButtonElement>();
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/graficos?pestana=laminas&panel=plan-portatil"]}>
          <div className="pulso-graficos-frame">
            <DialogoCompartir panel={PANEL_PLAN_PORTATIL} clave="f6-plan-portatil" titulo="Plan portátil" descripcion="Composición del informe."
              icono={null} size="lg" alto="contenido" retornoRef={retorno} mensaje="" error="">
              <Cuerpo />
            </DialogoCompartir>
          </div>
        </MemoryRouter>,
      );
    });
    const dialogo = document.querySelector<HTMLElement>(".pulso-dialog");
    expect(dialogo).not.toBeNull();
    expect(dialogo?.getAttribute("data-pulso-panel")).toBe("plan-portatil");
    expect(dialogo?.closest(".pulso-graficos-frame")).not.toBeNull();
    expect(dialogo?.querySelector("[data-audit-ready='f6-plan-portatil']")).not.toBeNull();
    const accion = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Exportar plan");
    expect(accion?.closest(".pulso-dialog__foot")).not.toBeNull();
    expect(accion?.closest(".pulso-dialog__body")).toBeNull();
  });

  it("fuera del diálogo las acciones quedan en su lugar", () => {
    expect(renderToStaticMarkup(<Cuerpo />)).toContain("<button type=\"button\">Exportar plan</button>");
  });
});

describe("resumen del paquete importado", () => {
  it("habla de láminas y concuerda en número", () => {
    expect(textoResumenPaquete(2, 3, 52, 1)).toBe("2 de 3 bases compatibles, 52 láminas y 1 advertencia");
    expect(textoResumenPaquete(1, 1, 1, 0)).toBe("1 de 1 base compatible, 1 lámina y 0 advertencias");
  });
});
