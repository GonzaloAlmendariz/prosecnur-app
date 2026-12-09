// "Arma tu proyecto" sugiere los módulos del tipo de estudio (decisión de Gonzalo, 2026-12-09).
import { describe, expect, it } from "vitest";
import { normalizarPlannerModos } from "../../api/planner";
import { PROSECNUR_PRIMARY_ACTIVE_MODULES } from "../../lib/modules";
import { modulosSugeridos } from "./modulosSugeridos";

const slugs = (modos: Parameters<typeof modulosSugeridos>[1]) =>
  modulosSugeridos(PROSECNUR_PRIMARY_ACTIVE_MODULES, modos).map((m) => m.slug);

describe("módulos sugeridos por el tipo de estudio", () => {
  it("un telefónico con la base del cliente no sugiere Cálculo de muestra ni Hojas de ruta", () => {
    const modos = normalizarPlannerModos({ perfiles: ["telefonico"], calc: { modo: null, del_cliente: ["telefonico"] }, hojas_ruta: { aplica: false } });
    const s = slugs(modos);
    expect(s).not.toContain("calc-muestra");
    expect(s).not.toContain("hojas-ruta");
    expect(s).toEqual(expect.arrayContaining(["editor-xlsform", "material-campo", "monitoreo", "procesamiento", "dashboard"]));
  });

  it("un territorial sugiere Cálculo de muestra y Hojas de ruta", () => {
    const modos = normalizarPlannerModos({ perfiles: ["territorial"], calc: { modo: "territorial-handoff" }, hojas_ruta: { aplica: true, modo: "ump" } });
    expect(slugs(modos)).toEqual(PROSECNUR_PRIMARY_ACTIVE_MODULES.map((m) => m.slug));
  });

  it("sin tipo declarado, o mientras carga, se sugieren todos", () => {
    const todos = PROSECNUR_PRIMARY_ACTIVE_MODULES.map((m) => m.slug);
    expect(slugs(null)).toEqual(todos);
    expect(slugs(normalizarPlannerModos({ perfiles: [] }))).toEqual(todos);
  });
});
