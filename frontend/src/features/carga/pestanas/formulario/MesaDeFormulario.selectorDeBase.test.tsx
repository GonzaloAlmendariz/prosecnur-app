// @vitest-environment happy-dom
// Segunda pasada de Procesamiento, X12 (b): el selector de base de Formulario
// nombra la base como Bases. En un estudio de varias bases (la principal y sus
// grupos repetidos) la principal no se llama "Base única", y un grupo repetido
// se nombra por la etiqueta de su `begin_repeat` cuando se conoce.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { EstudioBase } from "../../../../api/estudio";
import { MesaDeFormulario } from "./MesaDeFormulario";

const bases: Record<string, EstudioBase> = {
  default: { nombre: "default" } as EstudioBase,
  rpt_hhmnames: { nombre: "rpt_hhmnames", repeat_group: "rpt_hhmnames", parent_base: "default" } as EstudioBase,
  S1: { nombre: "S1", repeat_group: "S1", parent_base: "default" } as EstudioBase,
};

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

async function pintar(grupos?: Record<string, string>, elegida = "default") {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/procesamiento?seccion=carga&pestana=formulario"]}>
        <MesaDeFormulario
          estructura={{ secciones: [], preguntas: [] }}
          varias
          bases={bases}
          grupos={grupos}
          baseDelEsquema={elegida}
          onCambiarBaseDelEsquema={() => undefined}
        />
      </MemoryRouter>,
    );
  });
}

function textoDelSelector(): string {
  const selector = host.querySelector(".pulso-carga-selector-base");
  if (!selector) throw new Error("No hay selector de base");
  return selector.textContent ?? "";
}

describe("Formulario, selector de base (X12 b)", () => {
  test("con varias bases la principal no se llama Base única", async () => {
    await pintar();
    const texto = textoDelSelector();
    expect(texto).not.toContain("Base única");
    expect(texto).toContain("Base principal");
    expect(host.querySelector(".pulso-carga-selector-base")?.getAttribute("title")).toBe("Base principal");
  });

  test("un grupo repetido se nombra por la etiqueta de su grupo, como en Bases", async () => {
    await pintar({ rpt_hhmnames: "Miembros del hogar" }, "rpt_hhmnames");
    expect(textoDelSelector()).toContain("Miembros del hogar");
  });
});
