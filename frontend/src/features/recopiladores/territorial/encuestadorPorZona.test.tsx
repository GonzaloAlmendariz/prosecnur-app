/** Entrega › Encuestador por zona (etapa 10): selector en la zona que lleva una sola persona; la repartida, por Excel. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { normalizarAsignacionTerritorial, type ZonaDeCuotas } from "../../../api/materialTerritorial";
import { ZonasAsignadas } from "./ZonasAsignadas";

const zona = (id: string, nombre: string): ZonaDeCuotas => ({ id_zona: id, nombre, ubigeo: "", tipo_unidad: "sede", sede: null, n: 20, cuotas: [], dimensiones: [] });
const asignacion = normalizarAsignacionTerritorial({
  equipo: [{ codigo: "P1", nombre: "Uno" }, { codigo: "P2", nombre: "Dos" }],
  asignacion: [{ id_manzana: "Z01", role: "zona", codigo: "P1" }, { id_manzana: "Z02", role: "zona", codigo: "P1", parte: 8 }, { id_manzana: "Z02", role: "zona", codigo: "P2", parte: 12 }],
});
const zonas = [zona("Z01", "Cercado"), zona("Z02", "Cayma"), zona("Z03", "Yanahuara")];

describe("Encuestador por zona", () => {
  it("con selector, cada zona de una persona o sin nadie lo tiene; la repartida muestra los nombres", () => {
    const html = renderToStaticMarkup(<ZonasAsignadas zonas={zonas} asignacion={asignacion} asignar={{ equipo: asignacion.equipo, guardando: false, onAsignar: () => undefined }} />);
    expect(html).toContain('aria-label="Encuestador de Cercado"');
    expect(html).toContain('aria-label="Encuestador de Yanahuara"');
    expect(html).not.toContain('aria-label="Encuestador de Cayma"');
    expect(html).toContain("Uno (P1), Dos (P2)");
    // En el orden del envío: elegir no hace saltar la fila.
    expect(html.indexOf("Cercado")).toBeLessThan(html.indexOf("Yanahuara"));
  });

  it("sin selector sigue siendo la tabla de lectura, con las pendientes primero", () => {
    const html = renderToStaticMarkup(<ZonasAsignadas zonas={zonas} asignacion={asignacion} />);
    expect(html).not.toContain('aria-label="Encuestador de Cercado"');
    expect(html.indexOf("Yanahuara")).toBeLessThan(html.indexOf("Cercado"));
  });
});
