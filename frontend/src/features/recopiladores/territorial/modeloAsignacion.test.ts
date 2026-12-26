import { describe, expect, it } from "vitest";

import { normalizarAsignacionTerritorial, type AsignacionTerritorial } from "../../../api/materialTerritorial";
import { codigoDeZona, cuerpoConPase, cuerpoConZona, cuerpoGuardado, motivoDeBloqueo, origenesDelPase, porHacer } from "./modeloAsignacion";
import { armarTablero } from "./modeloTablero";

const leida = (extra: Record<string, unknown> = {}): AsignacionTerritorial =>
  normalizarAsignacionTerritorial({
    campaign_id: "territorial.principal",
    equipo: [{ codigo: "P844", nombre: "Encuestador Ejemplo Uno" }, { codigo: "P930", nombre: "Encuestadora Ejémplo Dos" }],
    asignacion: [
      { id_manzana: "a", label: "UMP 1", role: "titular", codigo: "P844", origen: "explicita" },
      { id_manzana: "r", label: "R 1", role: "reemplazo", codigo: "P844", origen: "heredada" },
    ],
    asignacion_revision: 2,
    sin_fuente: false,
    stale: false,
    desactualizada: false,
    huerfanas: 0,
    codigos_fuera_del_equipo: {},
    ...extra,
  });

describe("pasar UMP a otro encuestador", () => {
  const titularDe = new Map([["r", "a"], ["r2", "b"]]);
  const varias = () => leida({
    asignacion: [
      { id_manzana: "a", label: "UMP 1", role: "titular", codigo: "P844", origen: "explicita" },
      { id_manzana: "b", label: "UMP 2", role: "titular", codigo: "P844", origen: "explicita" },
      { id_manzana: "r", label: "R 1", role: "reemplazo", codigo: "P844", origen: "explicita" },
      { id_manzana: "r2", label: "R 2", role: "reemplazo", codigo: "P930", origen: "explicita" },
    ],
  });
  it("lo guardado lleva solo lo explícito: la herencia del reemplazo la resuelve el backend", () => {
    expect(cuerpoGuardado(leida())).toEqual([{ id_manzana: "a", codigo: "P844" }]);
  });
  it("cambia las elegidas y deja las demás como estaban", () => {
    expect(cuerpoConPase(varias(), ["b"], "P930", titularDe)).toEqual([
      { id_manzana: "a", codigo: "P844" }, { id_manzana: "r", codigo: "P844" }, { id_manzana: "r2", codigo: "P930" }, { id_manzana: "b", codigo: "P930" },
    ]);
  });
  it("el reemplazo que iba con quien la tenía sigue a su titular; el de una tercera persona se queda", () => {
    expect(cuerpoConPase(varias(), ["a"], "P930", titularDe).map((f) => f.id_manzana)).toEqual(["b", "r2", "a"]);
    expect(cuerpoConPase(varias(), ["b"], "P777", titularDe)).toContainEqual({ id_manzana: "r2", codigo: "P930" });
  });
  it("quien salió de la lista de Monitoreo aparece primero, con sus UMP", () => {
    const unidades = { units: ["a", "b", "c"].map((id, i) => ({ unit_id: id, label: `UMP ${i + 1}`, role: "titular", distrito: "ATE" })) } as unknown as Parameters<typeof armarTablero>[0];
    const datos = leida({ asignacion: [
      { id_manzana: "a", role: "titular", codigo: "P844", origen: "explicita" },
      { id_manzana: "b", role: "titular", codigo: "P999", origen: "explicita" },
    ] });
    expect(origenesDelPase(armarTablero(unidades, datos)).map((o) => [o.codigo, o.fuera, o.piezas.map((p) => p.unitId)])).toEqual([["P999", true, ["b"]], ["P844", false, ["a"]]]);
  });
  it("lo finalizado, reemplazado o anulado no se marca de partida", () => {
    expect([null, "pendiente", "en-campo", "finalizada", "reemplazada", "anulada"].map((enCampo) => porHacer({ enCampo } as Parameters<typeof porHacer>[0]))).toEqual([true, true, true, false, false, false]);
  });
});

describe("asignación leída", () => {
  it("bloquea sin envío, con la foto desactualizada o sin lista de Monitoreo", () => {
    expect(motivoDeBloqueo(leida())).toBeNull();
    expect(motivoDeBloqueo(leida({ sin_fuente: true }))).toMatch(/vuelve a enviarla/);
    expect(motivoDeBloqueo(leida({ stale: true }))).toMatch(/reenvíala/);
    expect(motivoDeBloqueo(leida({ equipo: [] }))).toMatch(/Monitoreo/);
    expect(motivoDeBloqueo(leida({ code_format: "DNI", equipo: [] }))).toMatch(/identifica por DNI/);
  });
  it("normaliza escalares de R y descarta filas sin código o con rol desconocido", () => {
    const a = leida({ asignacion: [{ id_manzana: ["x"], role: "titular", codigo: "P1" }, { id_manzana: "y", role: "otro", codigo: "P2" }, { id_manzana: "z", role: "titular", codigo: "" }] });
    expect(a.asignacion.map((u) => u.id_manzana)).toEqual(["x"]);
    expect(a.revision).toBe(2);
    expect(a.codigos_fuera_del_equipo).toEqual([]);
  });
});

describe("encuestador por zona (cuotas, etapa 10)", () => {
  const cuotas = (): AsignacionTerritorial =>
    normalizarAsignacionTerritorial({
      equipo: [{ codigo: "P1", nombre: "Uno" }, { codigo: "P2", nombre: "Dos" }],
      asignacion: [
        { id_manzana: "Z01", role: "zona", codigo: "P1" },
        { id_manzana: "Z02", role: "zona", codigo: "P1", parte: 10 },
        { id_manzana: "Z02", role: "zona", codigo: "P2", parte: 22 },
      ],
      asignacion_revision: 5,
    });

  it("el PUT lleva la asignación entera: las demás zonas con su parte y la elegida con un solo encuestador", () => {
    expect(cuerpoConZona(cuotas(), "Z01", "P2")).toEqual([
      { id_manzana: "Z02", codigo: "P1", parte: 10 },
      { id_manzana: "Z02", codigo: "P2", parte: 22 },
      { id_manzana: "Z01", codigo: "P2" },
    ]);
  });

  it("sin encuestador, la zona sale del cuerpo", () => {
    expect(cuerpoConZona(cuotas(), "Z01", "")).toEqual([
      { id_manzana: "Z02", codigo: "P1", parte: 10 },
      { id_manzana: "Z02", codigo: "P2", parte: 22 },
    ]);
  });

  it("una zona repartida entre dos no tiene selector (null); una sin nadie, vacío", () => {
    expect(codigoDeZona(cuotas(), "Z01")).toBe("P1");
    expect(codigoDeZona(cuotas(), "Z02")).toBeNull();
    expect(codigoDeZona(cuotas(), "Z03")).toBe("");
  });
});
