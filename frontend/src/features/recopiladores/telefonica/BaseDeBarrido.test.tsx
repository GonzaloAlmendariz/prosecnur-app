import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarConfigTelefonica, normalizarResumenBaseDeBarrido } from "../../../api/materialTelefonica";
import { AccionBaseDeBarrido, textoBaseDeBarrido } from "./BaseDeBarrido";
import { DocumentoDelBarrido } from "./DocumentoDelBarrido";

const lista = (r: Record<string, unknown>) => {
  const n = normalizarResumenBaseDeBarrido({ disponible: true, ...r });
  if (!n.disponible) throw new Error("se esperaba un resumen disponible");
  return n;
};

describe("la base de barrido con la selección de Cálculo", () => {
  it("dice cuántos casos salen y cómo se reparten", () => {
    expect(textoBaseDeBarrido(lista({ casos: 1401, muestra: 1001, respaldo: 400, responsables: 10 })))
      .toBe("1,401 casos: 1,001 de muestra repartidos entre 10 operadores y 400 de respaldo sin asignar");
  });

  it("concuerda con el número y avisa cuando el respaldo queda fuera", () => {
    expect(textoBaseDeBarrido(lista({ casos: 1, muestra: 1, responsables: 1 }))).toBe("1 caso: 1 de muestra asignados a 1 operador");
    expect(textoBaseDeBarrido(lista({ casos: 1001, muestra: 1001, respaldo_fuera: 400, responsables: 0 })))
      .toBe("1,001 casos: 1,001 de muestra sin operador. La campaña no usa reemplazo: 400 de respaldo quedan fuera");
  });

  it("con la selección, la acción se ofrece con su conteo", () => {
    const html = renderToStaticMarkup(
      <AccionBaseDeBarrido resumen={lista({ casos: 1401, muestra: 1001, respaldo: 400, responsables: 10 })} enCurso={false} onGenerar={() => undefined} />,
    );
    expect(html).toContain("Base de barrido con la selección");
    expect(html).toContain("1,401 casos");
    expect(html).not.toContain("disabled");
  });

  it("sin selección, la acción queda deshabilitada con la causa", () => {
    const resumen = normalizarResumenBaseDeBarrido({ disponible: false, motivo: "Faltan los casos del barrido: sube la base del cliente en Origen › Casos o corre la selección de Cálculo de muestra." });
    const html = renderToStaticMarkup(<AccionBaseDeBarrido resumen={resumen} enCurso={false} onGenerar={() => undefined} />);
    expect(html).toContain("disabled");
    expect(html).toContain("Faltan los casos del barrido");
    expect(html).toContain('data-estado="bloqueada"');
  });

  it("mientras se lee el resumen, la acción no se ofrece ni muestra un conteo", () => {
    const html = renderToStaticMarkup(<AccionBaseDeBarrido resumen={null} enCurso={false} onGenerar={() => undefined} />);
    expect(html).toContain("disabled");
    expect(html).not.toContain("rec-tel-base-conteo");
  });

  it("en el documento del barrido va junto a la plantilla vacía", () => {
    const config = normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código", muestra: 1001, backup: 400, telefonos: 3 });
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DocumentoDelBarrido config={config} campaignId="telefonica.principal" hrefCasos="/c" hrefFuentes="/f" onCambio={() => undefined} />
      </MemoryRouter>,
    );
    expect(html).toContain("Base de barrido con la selección");
    expect(html).toContain("Plantilla vacía (1,401 filas)");
    expect(html.indexOf("Base de barrido con la selección")).toBeLessThan(html.indexOf("Plantilla vacía"));
  });
});
