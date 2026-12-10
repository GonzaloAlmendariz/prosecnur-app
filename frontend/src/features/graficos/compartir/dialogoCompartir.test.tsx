// @vitest-environment happy-dom
// G2 de la segunda pasada de Gráficos (2026-11-14): "Plan portátil" y "Exportar o importar secciones" montan el Dialog
// del kit (capa de modal, no la de la barra del informe) y sus acciones viven en el pie fijo, no bajo el pliegue del
// cuerpo con el pie vacío. Fuera del diálogo (el popover del Editor anterior) las acciones siguen en su lugar.
import { act, createRef, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PANEL_PLAN_PORTATIL } from "../panelesGraficos";
import { DialogoCompartir, focoSinElegir, primerControlDelContenido } from "./DialogoCompartir";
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

const cuadros = () => new Promise<void>((r) => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))); });

function abrir(cuerpo: JSX.Element) {
  const retorno = createRef<HTMLButtonElement>();
  root.render(
    <MemoryRouter initialEntries={["/graficos?pestana=laminas&panel=plan-portatil"]}>
      <div className="pulso-graficos-frame">
        <DialogoCompartir panel={PANEL_PLAN_PORTATIL} clave="f6-plan-portatil" titulo="Plan portátil" descripcion="Composición del informe."
          icono={null} size="lg" alto="contenido" retornoRef={retorno} mensaje="" error="">
          {cuerpo}
        </DialogoCompartir>
      </div>
    </MemoryRouter>,
  );
}

// X2 H1 (QA de la oleada 2): el foco caía en la X y un Enter de más cerraba el diálogo.
describe("foco inicial del diálogo de compartir", () => {
  it("con el cuerpo sin controles entra a la primera acción del pie, no a la X", async () => {
    await act(async () => { abrir(<Cuerpo />); });
    await act(async () => { await cuadros(); });
    expect(document.activeElement?.textContent).toBe("Exportar plan");
    expect(document.activeElement?.closest(".pulso-dialog__head")).toBeNull();
  });

  it("con un switch en el cuerpo entra al primero, no a la acción en bloque que lo precede", async () => {
    await act(async () => {
      abrir(
        <div>
          <button type="button" disabled>Todo</button>
          <button type="button">Nada</button>
          <input type="file" hidden tabIndex={-1} aria-hidden="true" />
          <button type="button" role="switch" aria-checked="true">Portada</button>
          <button type="button" role="switch" aria-checked="true">Colores</button>
          <AccionesCompartir><button type="button">Exportar componentes</button></AccionesCompartir>
        </div>,
      );
    });
    await act(async () => { await cuadros(); });
    expect(document.activeElement?.textContent).toBe("Portada");
    expect(document.activeElement?.getAttribute("role")).toBe("switch");
  });

  it("sin campos en el cuerpo entra a su primer botón", async () => {
    await act(async () => {
      abrir(
        <div>
          <button type="button">Revisar paquete</button>
          <AccionesCompartir><button type="button">Exportar plan</button></AccionesCompartir>
        </div>,
      );
    });
    await act(async () => { await cuadros(); });
    expect(document.activeElement?.textContent).toBe("Revisar paquete");
  });

  it("no le quita el foco a un control que ya lo tiene", () => {
    const dialogo = document.createElement("div");
    dialogo.innerHTML = `<header class="pulso-dialog__head"><button>X</button></header><div class="pulso-dialog__body"><input /></div>`;
    document.body.appendChild(dialogo);
    const x = dialogo.querySelector("button");
    const campo = dialogo.querySelector("input");
    expect(focoSinElegir(dialogo, x)).toBe(true);
    expect(focoSinElegir(dialogo, campo)).toBe(false);
    expect(focoSinElegir(dialogo, document.body)).toBe(true);
    expect(primerControlDelContenido(dialogo)).toBe(campo);
  });
});

describe("resumen del paquete importado", () => {
  it("habla de láminas y concuerda en número", () => {
    expect(textoResumenPaquete(2, 3, 52, 1)).toBe("2 de 3 bases compatibles, 52 láminas y 1 advertencia");
    expect(textoResumenPaquete(1, 1, 1, 0)).toBe("1 de 1 base compatible, 1 lámina y 0 advertencias");
  });
});
