// "Cómo funciona": los nueve experimentos tienen su guion de cinco pasos y una escena que se dibuja en cada uno. Mata:
// un tipo sin explicación, un término marcado que no aparece en su frase y una escena que se rompe en algún paso.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ESCENAS } from "./escenas";
import { GUIONES, type TipoExperimento } from "./guiones";

const TIPOS: TipoExperimento[] = ["pares", "vinetas", "versiones", "lista", "respaldo", "orden", "tratamiento", "maxdiff", "aleatorizada"];

describe("Cómo funciona", () => {
  it.each(TIPOS)("%s: cinco pasos, con el término definido dentro de su frase", (tipo) => {
    const g = GUIONES[tipo];
    expect(g.pasos).toHaveLength(5);
    for (const p of g.pasos) {
      expect(p.titulo.trim()).not.toBe("");
      if (p.termino) expect(p.texto).toContain(p.termino);
    }
  });

  it.each(TIPOS)("%s: la escena se dibuja en cada paso y el resultado aparece al final", (tipo) => {
    for (let paso = -1; paso < 5; paso++) expect(() => renderToStaticMarkup(<>{ESCENAS[tipo](paso)}</>)).not.toThrow();
    const final = renderToStaticMarkup(<>{ESCENAS[tipo](4)}</>);
    expect(final).toMatch(/xfx-cf-zona[^"]*is-on/);
  });
});
