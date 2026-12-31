import { describe, expect, it } from "vitest";

import { normalizarCampana, normalizarRegistroDeCampanas, type RegistroDeCampanas } from "../../../api/materialCampanas";
import { REGISTRO_CRUDO } from "../../../api/materialCampanas.fixture";
import { hrefDeCampana } from "../campanas/direccionDeCampanas";
import { resolverVistaDeCampanas, type EntradaDeCampanas } from "../campanas/redirecciones";
import { PESTANAS_TELEFONICAS, SECCIONES_TELEFONICAS, resolverSeccionTelefonica } from "./navegacionTelefonica";

const TELEFONICA = normalizarCampana({ id: "telefonica.principal", tipo: "telefonica", name: "Barrido de usuarios", archived: false, persisted: true })!;
const BASE = normalizarRegistroDeCampanas(REGISTRO_CRUDO);
const REGISTRO: RegistroDeCampanas = { ...BASE, campaigns: [...BASE.campaigns.filter((c) => c.tipo !== "telefonica"), TELEFONICA] };

function reescribe(entrada: EntradaDeCampanas) {
  return resolverVistaDeCampanas(entrada, REGISTRO).reescribir;
}

describe("Telefónica: las cinco etapas (ADR 0161)", () => {
  it("el manifiesto declara las etapas y pestañas, con sus rótulos", () => {
    expect(SECCIONES_TELEFONICAS.map((s) => ({ id: s.id, label: s.label, tabs: (s.tabs ?? []).map((t) => [t.id, t.label]) }))).toEqual([
      { id: "preparacion", label: "Preparación", tabs: [["casos", "Casos"], ["operadores", "Operadores"], ["estados", "Estados del barrido"], ["plantilla", "Libro de barrido"], ["guion", "Guion de llamada"]] },
      { id: "revision", label: "Revisión", tabs: [["comprobaciones", "Comprobaciones"]] },
      { id: "salida", label: "Salida a campo", tabs: [["asignacion", "Asignación a operadores"], ["entrega", "Entrega al equipo"]] },
      { id: "seguimiento", label: "Seguimiento", tabs: [["cortes", "Cortes de supervisión"], ["columnas", "Base del supervisor"]] },
      { id: "cierre", label: "Cierre", tabs: [["traspaso", "Traspaso a Monitoreo"]] },
    ]);
    // La tabla del resolvedor y el manifiesto no divergen.
    for (const s of SECCIONES_TELEFONICAS) {
      expect(PESTANAS_TELEFONICAS[s.id as keyof typeof PESTANAS_TELEFONICAS]).toEqual((s.tabs ?? []).map((t) => t.id));
    }
  });

  it("la campaña abre en Preparación › Casos", () => {
    expect(hrefDeCampana(TELEFONICA)).toBe("/material-campo?modo=telefonica&campana=telefonica.principal&seccion=preparacion&pestana=casos");
  });

  it("una dirección vigente no se reescribe", () => {
    for (const [seccion, pestanas] of Object.entries(PESTANAS_TELEFONICAS)) {
      for (const pestana of pestanas) {
        expect(reescribe({ modo: "telefonica", campana: TELEFONICA.id, seccion, pestana })).toBeNull();
      }
    }
  });

  it("las direcciones de antes se leen y se reescriben a la vista de hoy", () => {
    const casos = [
      [{ seccion: "casos", pestana: "configuracion" }, { seccion: "preparacion", pestana: "casos" }],
      [{ seccion: "casos" }, { seccion: "preparacion", pestana: "casos" }],
      [{ seccion: "barrido", pestana: "status" }, { seccion: "preparacion", pestana: "estados" }],
      [{ seccion: "barrido", pestana: "plantilla" }, { seccion: "preparacion", pestana: "plantilla" }],
      [{ seccion: "barrido" }, { seccion: "preparacion", pestana: "plantilla" }],
      [{ seccion: "entrega", pestana: "monitoreo" }, { seccion: "cierre", pestana: "traspaso" }],
      [{ pestana: "configuracion" }, { seccion: "preparacion", pestana: "casos" }],
      [{ pestana: "monitoreo" }, { seccion: "cierre", pestana: "traspaso" }],
      // ADR 0155: Origen, Material, Entrega y Supervisión.
      [{ seccion: "origen", pestana: "estados" }, { seccion: "preparacion", pestana: "estados" }],
      [{ seccion: "material", pestana: "guion" }, { seccion: "preparacion", pestana: "guion" }],
      [{ seccion: "material" }, { seccion: "preparacion", pestana: "plantilla" }],
      [{ seccion: "entrega", pestana: "asignacion" }, { seccion: "salida", pestana: "asignacion" }],
      [{ seccion: "entrega", pestana: "traspaso" }, { seccion: "cierre", pestana: "traspaso" }],
      [{ seccion: "entrega" }, { seccion: "salida", pestana: "asignacion" }],
      [{ seccion: "supervision", pestana: "columnas" }, { seccion: "seguimiento", pestana: "columnas" }],
      [{ seccion: "supervision" }, { seccion: "seguimiento", pestana: "cortes" }],
    ] as const;
    for (const [vieja, nueva] of casos) {
      expect(resolverSeccionTelefonica("seccion" in vieja ? vieja.seccion : null, "pestana" in vieja ? vieja.pestana : null)).toEqual(nueva);
      expect(reescribe({ modo: "telefonica", campana: TELEFONICA.id, ...vieja })).toEqual({ modo: "telefonica", campana: TELEFONICA.id, ...nueva });
    }
  });

  it("sin campaña en la URL, la única telefónica abre con la dirección canónica", () => {
    expect(reescribe({ modo: "telefonica", seccion: "barrido", pestana: "status" })).toEqual({
      modo: "telefonica", campana: TELEFONICA.id, seccion: "preparacion", pestana: "estados",
    });
  });

  it("lo desconocido cae en la primera pestaña de su nivel", () => {
    expect(resolverSeccionTelefonica("salida", "otra")).toEqual({ seccion: "salida", pestana: "asignacion" });
    expect(resolverSeccionTelefonica("seguimiento", null)).toEqual({ seccion: "seguimiento", pestana: "cortes" });
    expect(resolverSeccionTelefonica("seguimiento", "otra")).toEqual({ seccion: "seguimiento", pestana: "cortes" });
    expect(resolverSeccionTelefonica("otra", null)).toEqual({ seccion: "preparacion", pestana: "casos" });
  });
});
