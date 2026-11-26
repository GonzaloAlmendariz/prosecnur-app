import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CargaTopologyDecision } from "./CargaTopologyDecision";
import {
  resolveCargaTopology,
  type CargaTopologyInput,
  type CargaTopologyIntent,
} from "./CargaTopologyModel";

function topologyInput(
  overrides: Partial<CargaTopologyInput> = {},
): CargaTopologyInput {
  return {
    intent: null,
    hasStudy: false,
    baseCount: 0,
    hasInstrument: false,
    hasData: false,
    processingMode: null,
    integratedBaseCount: 0,
    ...overrides,
  };
}

function renderDecision({
  input = topologyInput(),
  intent = input.intent,
  disabled = false,
}: {
  input?: CargaTopologyInput;
  intent?: CargaTopologyIntent;
  disabled?: boolean;
} = {}) {
  return renderToStaticMarkup(
    <CargaTopologyDecision
      resolution={resolveCargaTopology(input)}
      intent={intent}
      disabled={disabled}
      onIntentChange={vi.fn()}
    />,
  );
}

function radioTags(html: string) {
  return html.match(/<input\b[^>]*type="radio"[^>]*>/gu) ?? [];
}

function radioByValue(html: string, value: string) {
  return radioTags(html).find((tag) => tag.includes(`value="${value}"`)) ?? "";
}

function optionMarkup(html: string, value: string) {
  const marker = `value="${value}"`;
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) return "";
  const start = html.lastIndexOf("<label", markerIndex);
  const end = html.indexOf("</label>", markerIndex);
  return start >= 0 && end >= 0 ? html.slice(start, end + "</label>".length) : "";
}

function accessibleGroupCount(html: string) {
  return Math.max(
    html.match(/<fieldset\b/gu)?.length ?? 0,
    html.match(/role="radiogroup"/gu)?.length ?? 0,
  );
}

describe("CargaTopologyDecision", () => {
  it("mantiene siempre visibles y agrupadas las decisiones de una o varias bases", () => {
    const html = renderDecision();

    expect(accessibleGroupCount(html)).toBeGreaterThanOrEqual(1);
    expect(radioTags(html)).toHaveLength(2);
    expect(html).toContain("Una base");
    expect(html).toContain("Varias bases");
    expect(radioByValue(html, "single")).toBeTruthy();
    expect(radioByValue(html, "multi")).toBeTruthy();
  });

  it("muestra las tres estrategias profesionales solo al elegir varias bases", () => {
    const singleHtml = renderDecision({
      input: topologyInput({ intent: "single" }),
      intent: "single",
    });
    const multiHtml = renderDecision({
      input: topologyInput({ intent: "separate" }),
      intent: "separate",
    });

    expect(singleHtml).not.toContain("Bases separadas");
    expect(accessibleGroupCount(multiHtml)).toBeGreaterThanOrEqual(2);
    expect(radioTags(multiHtml)).toHaveLength(5);
    expect(multiHtml).toContain("Bases separadas");
    expect(multiHtml).toMatch(/tiene su propio formulario/iu);
    expect(multiHtml).toContain("Una base con varias fuentes");
    expect(multiHtml).toMatch(/se reúnen en una sola base/iu);
    expect(multiHtml).toContain("Bases independientes");
    expect(multiHtml).toMatch(/datos no se mezclan/iu);
  });

  it("las relaciones llevan los nombres de la franja y ninguna dice Hermanas ni Base integrada (2.1)", () => {
    const html = renderDecision({ input: topologyInput({ intent: "multi" }), intent: "multi" });
    for (const nombre of ["Una base", "Bases separadas", "Una base con varias fuentes", "Bases independientes"]) {
      expect(html).toContain(`<strong>${nombre}</strong>`);
    }
    expect(html).not.toMatch(/hermana|Base integrada/iu);
  });

  it("sin nada decidido la franja dice Una base y el radio Una base viene marcado (2.2)", () => {
    const html = renderDecision();
    expect(radioByValue(html, "single")).toContain("checked");
    expect(radioByValue(html, "multi")).not.toContain("checked");
    expect(optionMarkup(html, "single")).toContain("is-selected");
  });

  it("cada opción lleva una sola línea de descripción, sin Úsala ni Resultado (C-06)", () => {
    const html = renderDecision({
      input: topologyInput({ intent: "separate" }),
      intent: "separate",
    });
    for (const value of ["separate", "integrated", "independent", "single", "multi"]) {
      const option = optionMarkup(html, value);
      expect(option.match(/<small\b/gu) ?? []).toHaveLength(1);
    }
    expect(html).not.toMatch(/Úsala|Resultado:/u);
    expect(optionMarkup(html, "separate")).toMatch(/por base o en conjunto/u);
  });

  it("expone la selección en el radio nativo y no solamente mediante color", () => {
    const html = renderDecision({
      input: topologyInput({ intent: "integrated" }),
      intent: "integrated",
    });

    // Una sola marca de selección: el radio (C-06); sin chip "Elegida".
    expect(html).not.toContain("Elegida");

    expect(radioByValue(html, "integrated")).toContain("checked");
    expect(radioByValue(html, "single")).not.toContain("checked");
    expect(radioByValue(html, "multi")).toContain("checked");
  });

  it("deshabilita todas las decisiones cuando el estado duro está bloqueado", () => {
    const hardInput = topologyInput({
      intent: "single",
      hasStudy: true,
      baseCount: 2,
      processingMode: "multibase",
    });
    const html = renderDecision({ input: hardInput, intent: "single", disabled: true });

    const fieldsets = html.match(/<fieldset\b[^>]*>/gu) ?? [];
    expect(fieldsets).toHaveLength(2);
    expect(fieldsets.every((fieldset) => fieldset.includes("disabled"))).toBe(true);
    expect(html).toMatch(/bloque|base|definid/iu);
  });

  it("no convierte Acreditación ni grupos repetidos en una opción ni los anota (C-06)", () => {
    const html = renderDecision({
      input: topologyInput({ intent: "multi" }),
      intent: "multi",
    });

    expect(html).not.toMatch(/acreditación/iu);
    expect(html).not.toMatch(/grupos repetidos/iu);
    expect(radioByValue(html, "repeat")).toBe("");
    expect(radioByValue(html, "accreditation")).toBe("");
    expect(radioTags(html)).toHaveLength(5);
  });
});
