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

describe("Telefónica: Origen, Material, Entrega y Supervisión (ADR 0155 §1 y §2)", () => {
  it("el manifiesto declara las secciones y pestañas del prototipo, con sus rótulos", () => {
    expect(SECCIONES_TELEFONICAS.map((s) => ({ id: s.id, label: s.label, tabs: (s.tabs ?? []).map((t) => [t.id, t.label]) }))).toEqual([
      { id: "origen", label: "Origen", tabs: [["casos", "Casos"], ["estados", "Status del barrido"], ["operadores", "Operadores"]] },
      { id: "material", label: "Material", tabs: [["plantilla", "Libro de barrido"], ["guion", "Guion de llamada"]] },
      { id: "entrega", label: "Entrega", tabs: [["asignacion", "Asignación a operadores"], ["traspaso", "Traspaso a Monitoreo"]] },
      { id: "supervision", label: "Supervisión", tabs: [["cortes", "Cortes de supervisión"], ["columnas", "Base del supervisor"]] },
    ]);
    // La tabla del resolvedor y el manifiesto no divergen.
    for (const s of SECCIONES_TELEFONICAS) {
      expect(PESTANAS_TELEFONICAS[s.id as keyof typeof PESTANAS_TELEFONICAS]).toEqual((s.tabs ?? []).map((t) => t.id));
    }
  });

  it("la campaña abre en Origen › Casos", () => {
    expect(hrefDeCampana(TELEFONICA)).toBe("/material-campo?modo=telefonica&campana=telefonica.principal&seccion=origen&pestana=casos");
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
      [{ seccion: "casos", pestana: "configuracion" }, { seccion: "origen", pestana: "casos" }],
      [{ seccion: "casos" }, { seccion: "origen", pestana: "casos" }],
      [{ seccion: "barrido", pestana: "status" }, { seccion: "origen", pestana: "estados" }],
      [{ seccion: "barrido", pestana: "plantilla" }, { seccion: "material", pestana: "plantilla" }],
      [{ seccion: "barrido" }, { seccion: "material", pestana: "plantilla" }],
      [{ seccion: "entrega", pestana: "monitoreo" }, { seccion: "entrega", pestana: "traspaso" }],
      [{ pestana: "configuracion" }, { seccion: "origen", pestana: "casos" }],
      [{ pestana: "monitoreo" }, { seccion: "entrega", pestana: "traspaso" }],
    ] as const;
    for (const [vieja, nueva] of casos) {
      expect(resolverSeccionTelefonica("seccion" in vieja ? vieja.seccion : null, "pestana" in vieja ? vieja.pestana : null)).toEqual(nueva);
      expect(reescribe({ modo: "telefonica", campana: TELEFONICA.id, ...vieja })).toEqual({ modo: "telefonica", campana: TELEFONICA.id, ...nueva });
    }
  });

  it("sin campaña en la URL, la única telefónica abre con la dirección canónica", () => {
    expect(reescribe({ modo: "telefonica", seccion: "barrido", pestana: "status" })).toEqual({
      modo: "telefonica", campana: TELEFONICA.id, seccion: "origen", pestana: "estados",
    });
  });

  it("lo desconocido cae en la primera pestaña de su nivel", () => {
    expect(resolverSeccionTelefonica("entrega", "otra")).toEqual({ seccion: "entrega", pestana: "asignacion" });
    expect(resolverSeccionTelefonica("origen", "monitoreo")).toEqual({ seccion: "origen", pestana: "casos" });
    expect(resolverSeccionTelefonica("supervision", null)).toEqual({ seccion: "supervision", pestana: "cortes" });
    expect(resolverSeccionTelefonica("supervision", "otra")).toEqual({ seccion: "supervision", pestana: "cortes" });
    expect(resolverSeccionTelefonica("otra", null)).toEqual({ seccion: "origen", pestana: "casos" });
  });
});
