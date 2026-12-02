import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import { AsignacionTelefonica } from "./AsignacionTelefonica";

// Telefónica › Entrega › Asignación a operadores: el vacío va dentro del panel y dice su causa (C3, C5).
describe("Telefónica › Asignación a operadores", () => {
  const pintar = (responsables: string[]) => renderToStaticMarkup(
    <MemoryRouter>
      <AsignacionTelefonica
        config={normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código", responsables })}
        hrefOperadores="/material-campo?modo=telefonica&seccion=origen&pestana=operadores"
      />
    </MemoryRouter>,
  );

  it("sin operadores, lo dice y ofrece abrir Operadores", () => {
    const html = pintar([]);
    expect(html).toContain("Sin operadores");
    expect(html).toContain("Abrir Operadores");
    expect(html).not.toContain("Sin reparto por cuota");
  });

  it("con operadores y sin reparto, el vacío es el del reparto", () => {
    const html = pintar(["Ana Flores", "Bruno Salazar"]);
    expect(html).toContain("Sin reparto por cuota");
    expect(html).not.toContain("Abrir Operadores");
    expect(html).toContain("data-qa-geometry-member");
    expect(html).toContain('data-estado-vacio="compacto"');
  });
});
