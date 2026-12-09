// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { emptyEditorForm } from "../limpieza/modeloLimpieza";
import { Decision } from "./Decision";
import { PautasDeRevision } from "./PautasDeRevision";
import { opcionesDeTratamiento } from "./modeloHallazgos";
import { pautasDelHallazgo, situacionDeOpcion } from "./pautasDelHallazgo";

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

const pautas = pautasDelHallazgo({ vista: "rango", familia: "rango_num", direccion: null, subtipo: null, tipoRegla: null, semillaOrigen: null });

describe("pautas de revisión del hallazgo (ítem 27)", () => {
  test("van en un botón con su cuenta que abre la lista en orden, como sección nombrada", () => {
    act(() => root.render(<PautasDeRevision pautas={pautas?.revisar ?? []} />));
    const boton = host.querySelector<HTMLButtonElement>("button.pulso-hz-pautas-boton");
    expect(boton?.textContent).toBe(`Pautas de revisión${pautas?.revisar.length}`);
    expect(boton?.getAttribute("aria-expanded")).toBe("false");
    // Cerradas no ocupan la cabecera del hallazgo (V-02 de la segunda pasada).
    expect(document.querySelector("section.pulso-hz-pautas")).toBeNull();
    act(() => boton?.click());
    expect(boton?.getAttribute("aria-expanded")).toBe("true");
    const seccion = document.querySelector("section.pulso-hz-pautas");
    const titulo = seccion?.querySelector("h4");
    expect(titulo?.textContent).toBe("Pautas de revisión");
    expect(seccion?.getAttribute("aria-labelledby")).toBe(titulo?.id);
    expect([...(seccion?.querySelectorAll("li") ?? [])].map((li) => li.textContent)).toEqual(pautas?.revisar);
  });

  test("sin pautas no se pinta nada", () => {
    act(() => root.render(<PautasDeRevision pautas={[]} />));
    expect(host.innerHTML).toBe("");
  });

  test("la situación de la opción elegida va bajo la lista y cada opción la lleva en su título (R4)", () => {
    const opciones = opcionesDeTratamiento({ vista: "rango", etiquetaPregunta: "Edad", prevista: null, seleccionMultiple: false, fueraDeLista: false, especial: null })
      .map((o) => ({ ...o, situacion: situacionDeOpcion(pautas, o) ?? undefined }));
    act(() => root.render(
      <Decision
        opciones={opciones}
        elegida="dejar"
        onElegir={() => {}}
        tituloOpciones="Tratamiento"
        alcance={{ titulo: "Sobre qué casos", todos: "Los 3", marcados: "Los marcados", todosElegido: true, bloqueado: true, onCambiar: () => {}, linea: "" }}
        form={emptyEditorForm()}
        setForm={() => {}}
        variables={["edad"]}
        etiquetas={{ edad: "Edad" }}
        choiceOptions={[]}
        numerica
        avisos={{ decidida: null, noAplicable: null, casosNuevos: null, yaNoMarca: null }}
        efecto={{ texto: "" }}
        efectoOcupado={false}
        causaNoGuardar={null}
        guardando={false}
        onGuardar={() => {}}
        onOmitir={() => {}}
        hayOtro={false}
        decisionLista={null}
        onIncluirCasosNuevos={() => {}}
        onEliminar={() => {}}
        decisiones={[]}
        decisionAbierta={null}
        onAbrirDecision={() => {}}
      />,
    ));
    const situaciones = [...host.querySelectorAll(".pulso-hz-opcion-situacion")].map((s) => s.textContent);
    expect(situaciones).toEqual(["Si el valor es real y el resto del caso lo respalda."]);
    // Las opciones van en una línea; la situación de cada una queda en su título.
    const radios = [...host.querySelectorAll(".pulso-hz-opcion")];
    expect(radios.map((r) => r.getAttribute("title"))).toEqual(opciones.map((o) => [o.detalle, o.situacion].filter(Boolean).join(" ")));
    expect(radios[0]?.querySelector("small")).toBeNull();
  });
});
