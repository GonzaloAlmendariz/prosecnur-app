import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { normalizeMonitoreoMailchimpEstado } from "../../../../api/monitoreoMailchimp";
import { AvanceCorreoGrupoControl } from "./AvanceCorreoGrupoControl";
import { paletaDePublicos } from "./paletaPublicos";

const publicos = (control: unknown) => normalizeMonitoreoMailchimpEstado({
  publicos: [{ actor: "Pregrado", universo: 100, efectivas: 30, ritmo: "seguir", control }],
}).publicos;

describe("AvanceCorreoGrupoControl", () => {
  it("sin grupo en ningún público no dibuja nada", () => {
    expect(renderToStaticMarkup(<AvanceCorreoGrupoControl publicos={publicos(null)} paleta={paletaDePublicos(["Pregrado"])} />)).toBe("");
  });

  it("compara la respuesta del grupo con la del resto, con conteo y porcentaje", () => {
    const html = renderToStaticMarkup(
      <AvanceCorreoGrupoControl
        publicos={publicos({ universo: 20, efectivas: 2, tasa: 0.1, resto_universo: 80, resto_efectivas: 28, resto_tasa: 0.35 })}
        paleta={paletaDePublicos(["Pregrado"])}
      />,
    );
    expect(html).toContain("Grupo de control");
    expect(html).toContain("2 (10 %)");
    expect(html).toContain("28 (35 %)");
    expect(html).toContain("+25.0 puntos");
  });
});
