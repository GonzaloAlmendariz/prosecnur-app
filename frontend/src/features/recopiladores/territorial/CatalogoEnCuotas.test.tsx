import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarUnidadesTerritoriales } from "../../../api/materialTerritorial";
import { CatalogoEnCuotas } from "./CatalogoEnCuotas";
import { UNIDADES_DECLARADAS } from "./unidadesDeclaradas.fixture";

const unidades = normalizarUnidadesTerritoriales(UNIDADES_DECLARADAS);
const render = (pestana: "fichas" | "zonas" | "ruteo" | "consolidados") => renderToStaticMarkup(
  <MemoryRouter>
    <CatalogoEnCuotas pestana={pestana} unidades={unidades} hrefZonas="/z" hrefPaquetes="/p" hrefCodigos="/c" />
  </MemoryRouter>,
);

describe("CatalogoEnCuotas", () => {
  it("dice por qué la pieza no aplica, sin mandar a reenviar la muestra", () => {
    const html = render("fichas");
    expect(html).toContain("La ficha por UMP no aplica en una muestra por cuotas");
    expect(html).toContain("1 unidad de cuota y 16 entrevistas");
    expect(html).not.toContain("Vuelve a enviarla");
    expect(render("ruteo")).toContain("La hoja de ruteo no aplica");
  });

  it("lleva a las piezas que sí se imprimen en cuotas", () => {
    const html = render("zonas");
    for (const t of ["Hoja de conteo", "Comas", "Hojas de conteo de todas", "1 hoja para 2 fichas", "Códigos de resultado"]) expect(html).toContain(t);
    for (const href of ['href="/z"', 'href="/p"', 'href="/c"']) expect(html).toContain(href);
  });
});
