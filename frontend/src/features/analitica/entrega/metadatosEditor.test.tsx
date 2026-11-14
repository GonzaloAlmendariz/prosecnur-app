// @vitest-environment happy-dom
/**
 * H18: la lectura para SPSS ya no es una tabla de `select` nativos con estilos en
 * línea, columna "Tipo XLSForm" con `calculate` y la frase "Inferencia automática
 * activa...". Usa el select y el buscador del kit y nombra el tipo como el analista.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { BasesMetadataVariable } from "../../../api/analitica";
import { MetadatosEditor } from "../MetadatosEditor";

const variable = (name: string, tipo_xlsform: string | null): BasesMetadataVariable => ({
  name, label: `Etiqueta ${name}`, tipo_xlsform, inferred_measure: "nominal", inferred_format_spss: "auto", has_labels: false,
});

describe("MetadatosEditor", () => {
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

  it("mientras lee no dibuja la tabla", () => {
    act(() => root.render(<MetadatosEditor lectura={{ estado: "leyendo" }} />));
    expect(host.querySelector("table")).toBeNull();
  });

  it("muestra el tipo con su nombre, el select del kit y ningún estilo en línea", () => {
    act(() => root.render(
      <MetadatosEditor lectura={{ estado: "listo", writer: null, variables: [variable("total", "calculate"), variable("sexo", "select_one s")] }} />,
    ));
    const texto = host.textContent ?? "";
    expect(texto).toContain("Calculada");
    expect(texto).toContain("Única");
    expect(texto).not.toMatch(/calculate|select_one|Inferencia automática|Tipo XLSForm/);
    expect(host.querySelectorAll("select")).toHaveLength(0);
    // El único estilo en línea es el que Radix pone dentro del disparador del select del kit.
    const enLinea = [...host.querySelectorAll("[style]")].filter((e) => !e.closest('button[aria-label^="Medida en SPSS de"]'));
    expect(enLinea).toHaveLength(0);
    expect(host.querySelectorAll('button[aria-label^="Medida en SPSS de"]')).toHaveLength(2);
    expect(host.querySelector('input[type="search"]')?.getAttribute("placeholder")).toBe("Buscar variable, etiqueta o tipo");
  });
});
