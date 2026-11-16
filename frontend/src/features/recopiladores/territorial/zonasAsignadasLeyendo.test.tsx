import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ZonaDeCuotas } from "../../../api/materialTerritorial";
import { ZonasAsignadas } from "./ZonasAsignadas";

const zona = (id: string, nombre: string): ZonaDeCuotas => ({ id_zona: id, nombre, ubigeo: id, n: 200, cuotas: [], tipo_unidad: "zona" } as unknown as ZonaDeCuotas);
const ZONAS = [zona("150103", "ATE"), zona("150108", "CHORRILLOS")];

describe("quién cubre cada zona mientras se lee la asignación", () => {
  it("leyendo: dice que lee y no pinta ninguna zona como pendiente", () => {
    const html = renderToStaticMarkup(<ZonasAsignadas zonas={ZONAS} asignacion={null} leyendo />);
    expect(html).toContain("Leyendo la asignación guardada");
    expect(html).not.toContain("Sin encuestador");
    expect(html).not.toContain("sin encuestador");
  });

  it("con la lectura fallida: lo dice y no afirma que falte encuestador", () => {
    const html = renderToStaticMarkup(<ZonasAsignadas zonas={ZONAS} asignacion={null} sinLectura />);
    expect(html).toContain("No se pudo leer la asignación guardada");
    expect(html).not.toContain("Sin encuestador");
    expect(html).not.toContain("sin encuestador");
  });

  it("leída y vacía: cada zona dice que no tiene encuestador", () => {
    const html = renderToStaticMarkup(<ZonasAsignadas zonas={ZONAS} asignacion={null} />);
    expect(html).toContain("2 de 2 zonas sin encuestador");
    expect(html.match(/Sin encuestador/g)?.length).toBe(2);
  });
});
