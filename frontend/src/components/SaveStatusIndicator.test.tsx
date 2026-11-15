import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { SaveStatusIndicator, type SaveState } from "./SaveStatusIndicator";

const ESTADOS: SaveState[] = ["idle", "dirty", "saving", "saved", "loading", "error"];

describe("SaveStatusIndicator (A10)", () => {
  test("los rótulos van en castellano normal: sin forzar mayúsculas en ninguna variante", () => {
    for (const state of ESTADOS) {
      for (const variant of ["inline", "badge"] as const) {
        const html = renderToStaticMarkup(<SaveStatusIndicator state={state} variant={variant} />);
        expect(html, `${state} ${variant}`).not.toMatch(/text-transform/i);
        expect(html, `${state} ${variant}`).not.toMatch(/letter-spacing/i);
      }
    }
    expect(renderToStaticMarkup(<SaveStatusIndicator state="saved" savedLabel="Aplicado" />)).toContain(">Aplicado</span>");
  });

  test('"Cambios sin guardar" lleva ícono: sin rótulo visible no queda una píldora vacía', () => {
    for (const variant of ["inline", "badge"] as const) {
      const html = renderToStaticMarkup(<SaveStatusIndicator state="dirty" variant={variant} showLabel={false} />);
      expect(html, variant).toContain("<svg");
      expect(html, variant).toContain('aria-label="Cambios sin guardar"');
    }
  });

  test("todos los estados llevan ícono, así que sin rótulo ninguno queda vacío", () => {
    for (const state of ESTADOS) {
      expect(renderToStaticMarkup(<SaveStatusIndicator state={state} variant="badge" showLabel={false} />), state).toContain("<svg");
    }
  });
});
