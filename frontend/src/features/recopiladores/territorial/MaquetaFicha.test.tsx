import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { MaquetaFicha, parejaDeUnidad } from "./MaquetaFicha";

const unidad = (role: "titular" | "reemplazo"): UnidadTerritorial => ({
  unit_id: "150117032000320", label: role === "titular" ? "UMP 71" : "R 71", role, titular_id: role === "reemplazo" ? "x" : null,
  distrito: "LOS OLIVOS", ubigeo: "150117", zona: "03200", manzana: "0320", rango_inicio: 561, rango_fin: 568, viviendas: 0,
});

describe("MaquetaFicha", () => {
  it("muestra la estructura de la ficha con los datos de la UMP, sin pedir nada al servidor", () => {
    const html = renderToStaticMarkup(<MaquetaFicha unidad={unidad("titular")} />);
    for (const t of ["Ficha de trabajo de campo", "UMP 71", "Encuestas 561 a 568", "Los Olivos, zona 032, manzana 0320", "A. Datos generales", "B. Cuota de la hoja", "C. Selección de hogares", "Procedimiento ante la no respuesta", "Cara 2", "Mapa de la manzana"]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain("<img");
  });
  it("una de reemplazo se titula como tal", () => {
    expect(renderToStaticMarkup(<MaquetaFicha unidad={unidad("reemplazo")} />)).toContain("Ficha de reemplazo");
  });
  it("la sección A nombra la pareja: el reemplazo de la titular o la titular del reemplazo", () => {
    const tit = { ...unidad("titular"), unit_id: "T" };
    const ree = { ...unidad("reemplazo"), unit_id: "R", titular_id: "T", manzana: "0080" };
    const otra = { ...unidad("titular"), unit_id: "O", label: "UMP 72" };
    expect(parejaDeUnidad([tit, ree, otra], tit)?.unit_id).toBe("R");
    expect(parejaDeUnidad([tit, ree, otra], ree)?.unit_id).toBe("T");
    expect(parejaDeUnidad([tit, ree, otra], otra)).toBeNull();
    expect(renderToStaticMarkup(<MaquetaFicha unidad={tit} pareja={ree} />)).toContain("R 71, manzana 0080");
    expect(renderToStaticMarkup(<MaquetaFicha unidad={ree} pareja={tit} />)).toContain("Reemplaza a");
    expect(renderToStaticMarkup(<MaquetaFicha unidad={otra} />)).toContain("sin reemplazo");
  });

  it("con el Plan de campo, la sección A trae encuestador y supervisores; lo que falta queda en blanco", () => {
    const html = renderToStaticMarkup(<MaquetaFicha unidad={unidad("titular")} personal={{ encuestador: "Ana (P1)", supervisorMesa: "Rosa", supervisorCampo: "" }} />);
    expect(html).toContain("Ana (P1)");
    expect(html).toContain("Supervisor de mesa");
    expect(html).toContain("Rosa");
    expect(html).toContain("rec-maqueta-en-blanco");
    expect(html).not.toContain("Encuestador, supervisores y fechas");
    expect(html).toContain("Fechas");
  });
  it("sin el Plan de campo leído, encuestador y supervisores se llenan a mano", () => {
    expect(renderToStaticMarkup(<MaquetaFicha unidad={unidad("titular")} />)).toContain("Encuestador, supervisores y fechas");
  });
  it("una sola cara para la miniatura", () => {
    const una = renderToStaticMarkup(<MaquetaFicha unidad={unidad("titular")} cara={1} />);
    expect(una).toContain("A. Datos generales");
    expect(una).not.toContain("Mapa de la manzana");
    expect(renderToStaticMarkup(<MaquetaFicha unidad={unidad("titular")} cara={2} />)).not.toContain("A. Datos generales");
  });
  it("mientras se lee la cartografía la cara 2 no se declara lista; sin ubigeo dice por qué no hay mapa (M20)", () => {
    const leyendo = renderToStaticMarkup(<MaquetaFicha unidad={unidad("titular")} cara={2} />);
    expect(leyendo).toContain("Cargando el mapa");
    expect(leyendo).toContain('data-audit-ready="false"');
    const sinUbigeo = renderToStaticMarkup(<MaquetaFicha unidad={{ ...unidad("titular"), ubigeo: "" }} cara={2} />);
    expect(sinUbigeo).toContain("La UMP no trae ubigeo");
    expect(sinUbigeo).toContain('data-audit-ready="vacio:mapa-sin-cartografia"');
  });
});
