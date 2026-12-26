import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** Gonzalo (25-12-2026), sobre el círculo de una opción: "este botón se ve muy feo". Una opción única es una tarjeta que
 * se marca con su fondo y su borde (`RadioDeTarjeta`) o un segmentado (`GlidingRadioGroup`). Material tiene su prueba. */
const aqui = path.dirname(fileURLToPath(import.meta.url));
const NATIVO = /<input\b(?:(?!\/>)[\s\S])*?type="radio"(?:(?!\/>)[\s\S])*?\/>/g;
/** Clases que ya ocultan el radio dentro de su tarjeta. */
const OCULTO = /className="(?:pulso-sr-only|pulso-f6-radio-oculto|tablero-rec-formato-radio|xfc-oculto)"/;
/** Radios sin clase cuya hoja los deja en opacidad 0. */
const OCULTOS_POR_SU_HOJA: Record<string, [hoja: string, selector: string]> = {
  "calcMuestra/general/RepartoEstratosGrafico.tsx": ["calcMuestra/general/mesa.css", ".cmg-reparto-escala-opcion input"],
  "carga/CargaUniverseFilter.tsx": ["carga/carga-v2.css", ".pulso-carga-universe-classification input"],
  "carga/SavBundleImportPanel.tsx": ["carga/carga-v2.css", ".pulso-carga-frame .pulso-sav-policy input"],
};

const vistas = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "recopiladores" ? [] : vistas(completo);
    return e.name.endsWith(".tsx") && !e.name.includes(".test.") ? [completo] : [];
  });

const circulos = (fuente: string) => (fuente.match(NATIVO) ?? []).filter((radio) => !OCULTO.test(radio));

describe("opciones únicas sin el círculo del radio", () => {
  it("ninguna vista dibuja el radio nativo", () => {
    const fuentes = vistas(aqui);
    expect(fuentes.length).toBeGreaterThan(200);
    const conCirculo = fuentes.filter((f) => circulos(readFileSync(f, "utf8")).length > 0).map((f) => path.relative(aqui, f));
    expect(conCirculo.sort()).toEqual(Object.keys(OCULTOS_POR_SU_HOJA).sort());
  });

  it.each(Object.entries(OCULTOS_POR_SU_HOJA))("%s lo oculta en su hoja", (_vista, [hoja, selector]) => {
    const css = readFileSync(path.join(aqui, hoja), "utf8");
    const regla = css.slice(css.indexOf(`${selector} {`)).split("}")[0];
    expect(regla).toContain("opacity: 0;");
  });

  it("reconoce el nativo y acepta el oculto", () => {
    expect(circulos('<input\n type="radio"\n onChange={() => elegir()}\n />')).toHaveLength(1);
    expect(circulos('<input type="radio" className="pulso-sr-only" />')).toHaveLength(0);
    expect(circulos('<input type="text" /><RadioDeTarjeta name="a" />')).toHaveLength(0);
  });
});
