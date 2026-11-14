// @vitest-environment happy-dom
// Inspector de Preguntas, segunda pasada (H8 y H9): la decisión va arriba y lo que escribieron debajo; una
// pregunta con todas sus respuestas distintas se señala como identificador y se cierra en un clic.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { InspectorUnidad, MOTIVO_IDENTIFICADOR, type InspectorUnidadProps } from "./InspectorUnidad";
import { armarUnidades } from "./modeloUnidades";
import { pregunta } from "./unidadesDePrueba";

const nada = () => undefined;
const [codigo] = armarUnidades([
  pregunta("Intro01", "text", { parent_label: "Código proGres", col_efectiva: "Intro01", n_respuestas: 413, n_unicas: 413, preview: ["cgu-19-00255"] }),
]);
const [nombres] = armarUnidades([
  pregunta("nombre", "text", { col_efectiva: "nombre", n_respuestas: 413, n_unicas: 28, preview: ["Ana"] }),
]);

function pinta(extra: Partial<InspectorUnidadProps>): string {
  return renderToStaticMarkup(
    <InspectorUnidad
      unidad={codigo}
      ocupada={false}
      incluir={<span>INTERRUPTOR</span>}
      onEmparejar={nada}
      onCambiar={nada}
      onDesemparejar={nada}
      onElegirModo={nada}
      onElegirOtros={nada}
      onNoCodificar={nada}
      {...extra}
    />,
  );
}

describe("inspector, segunda pasada", () => {
  it('"Se codifica" va antes que lo que escribieron', () => {
    const html = pinta({ unidad: nombres });
    expect(html.indexOf("Se codifica")).toBeGreaterThan(-1);
    expect(html.indexOf("Se codifica")).toBeLessThan(html.indexOf("Lo que escribieron"));
  });

  it("un identificador se señala arriba, con su causa y la acción de no codificarlo", () => {
    const html = pinta({});
    expect(html).toContain("Parece un identificador");
    expect(html).toContain("413 respuestas, todas distintas");
    expect(html.indexOf("Parece un identificador")).toBeLessThan(html.indexOf("Se codifica"));
    expect(pinta({ unidad: nombres })).not.toContain("Parece un identificador");
  });

  it("la acción registra el motivo en un clic", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const onNoCodificar = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(
      <InspectorUnidad
        unidad={codigo}
        ocupada={false}
        incluir={null}
        onEmparejar={nada}
        onCambiar={nada}
        onDesemparejar={nada}
        onElegirModo={nada}
        onElegirOtros={nada}
        onNoCodificar={onNoCodificar}
      />,
    ));
    const boton = Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.trim() === "No se codifica");
    act(() => boton?.click());
    expect(onNoCodificar).toHaveBeenCalledTimes(1);
    expect(onNoCodificar).toHaveBeenCalledWith(codigo, MOTIVO_IDENTIFICADOR);
    act(() => root.unmount());
    host.remove();
  });

  it("en el lateral no repite el título: lo pone el lateral", () => {
    const html = pinta({ enLateral: true });
    expect(html).not.toContain("pulso-preg-insp-cab");
    expect(html).toContain('data-lateral=""');
    expect(html).toContain("pulso-preg-insp-cuerpo");
  });
});
