// Mata: finalizar con obligatorias vacías, no avisar una edad fuera de rango o inventar un rechazo que no se evalúa.
import { describe, expect, it } from "vitest";
import type { BuilderNode } from "../../types";
import { avisoDeBloqueo, bloqueosDePagina, esObligatoria, MENSAJE_ENTERO, MENSAJE_REGLA_POR_DEFECTO, pendientesParaFinalizar, restriccionIncumplida } from "./modeloFinalizar";

const n = (name: string, extra: Partial<BuilderNode> = {}) =>
  ({ name, rowIndex: 1, label: `¿${name}?`, required: false, constraint: "", relevant: "", calculation: "", choiceFilter: "", paperNumber: "", typeInfo: { raw: "integer", base: "integer", listName: "" }, ...extra }) as BuilderNode;

describe("restricciones en Probar", () => {
  const edad = n("p2", { constraint: ". >= 18 and . <= 100" });
  it("una edad fuera de rango se rechaza con el mensaje por defecto o el de la regla", () => {
    expect(restriccionIncumplida(edad, "150", {})).toBe(MENSAJE_REGLA_POR_DEFECTO);
    expect(restriccionIncumplida({ ...edad, constraint_message: "Edad fuera de rango." }, "10", {})).toBe("Edad fuera de rango.");
    expect(restriccionIncumplida(edad, "40", {})).toBeNull();
  });
  it("vacío o no evaluable no se rechaza", () => {
    expect(restriccionIncumplida(edad, "", {})).toBeNull();
    expect(restriccionIncumplida(n("x", { constraint: "funcion_rara(.)" }), "1", {})).toBeNull();
  });
  it("select_multiple se evalúa con sus códigos", () => {
    expect(restriccionIncumplida(n("m", { constraint: "count-selected(.) <= 2" }), ["1", "2", "3"], {})).not.toBeNull();
  });
});

describe("finalizar", () => {
  it("lista obligatorias visibles sin respuesta y reglas incumplidas, con su página", () => {
    const p = [{ nodes: [n("a", { required: true }), n("b", { required: true })] }, { nodes: [n("c", { constraint: ". < 5" }), n("d", { required: true })] }];
    const r = pendientesParaFinalizar(p, () => true, (x) => x.name !== "b", { c: "9" });
    expect(r.map((x) => [x.name, x.pagina, x.motivo])).toEqual([["a", 0, "falta"], ["c", 1, "regla"], ["d", 1, "falta"]]);
  });
});

describe("obligatoria sólo si … (E19-1b)", () => {
  const apoyo = n("apoyo", { requiredRaw: "selected(${medios}, 'tv')" });
  it("se exige cuando se cumple la condición y no cuando no", () => {
    expect(esObligatoria(apoyo, { medios: ["tv", "radio"] })).toBe(true);
    expect(esObligatoria(apoyo, { medios: ["radio"] })).toBe(false);
    expect(esObligatoria(n("x", { required: true }), {})).toBe(true);
    expect(esObligatoria(n("y", { requiredRaw: "no" }), {})).toBe(false);
  });
  it("finalizar la cuenta como pendiente sólo si aplica", () => {
    const p = [{ nodes: [apoyo] }];
    const con = (medios: string[]) => pendientesParaFinalizar(p, () => true, () => true, {}, (x) => esObligatoria(x, { medios }));
    expect(con(["tv"]).map((x) => x.motivo)).toEqual(["falta"]);
    expect(con(["radio"])).toEqual([]);
  });
});

describe("número entero en Probar (capacitación 2026-12-04)", () => {
  it("un entero rechaza 2.5 aunque la pregunta no tenga regla", () => {
    expect(restriccionIncumplida(n("personas"), "2.5", {})).toBe(MENSAJE_ENTERO);
    expect(restriccionIncumplida(n("personas", { constraint: ". >= 1" }), "2.5", {})).toBe(MENSAJE_ENTERO);
  });
  it("acepta enteros y negativos, y deja pasar un decimal en una pregunta decimal", () => {
    expect(restriccionIncumplida(n("personas"), "4", {})).toBeNull();
    expect(restriccionIncumplida(n("saldo"), "-3", {})).toBeNull();
    expect(restriccionIncumplida(n("pago", { typeInfo: { raw: "decimal", base: "decimal", listName: "" } } as Partial<BuilderNode>), "2.5", {})).toBeNull();
  });
  it("no se puede finalizar con un entero que lleva decimales", () => {
    const r = pendientesParaFinalizar([{ nodes: [n("personas")] }], () => true, () => true, { personas: "2.5" });
    expect(r.map((x) => [x.name, x.motivo])).toEqual([["personas", "regla"]]);
  });
});

describe("Siguiente se detiene (recorrido 2026-12-08)", () => {
  it("la página que se mira bloquea con obligatorias en blanco o reglas incumplidas", () => {
    const pagina = { nodes: [n("a", { required: true }), n("b", { constraint: ". <= 20" }), n("c", { required: true })] };
    const r = bloqueosDePagina(pagina, () => true, () => true, { b: "25", c: "1" }, (x) => x.required);
    expect(r.map((x) => [x.name, x.motivo])).toEqual([["a", "falta"], ["b", "regla"]]);
    expect(bloqueosDePagina(null, () => true, () => true, {}, () => true)).toEqual([]);
  });
  it("el aviso dice la causa con su número", () => {
    expect(avisoDeBloqueo([])).toBe("");
    expect(avisoDeBloqueo([{ motivo: "falta" }])).toBe("Falta 1 pregunta obligatoria por responder.");
    expect(avisoDeBloqueo([{ motivo: "falta" }, { motivo: "falta" }, { motivo: "regla" }]))
      .toBe("Faltan 2 preguntas obligatorias por responder y 1 respuesta no cumple su regla.");
    expect(avisoDeBloqueo([{ motivo: "regla" }, { motivo: "regla" }])).toBe("2 respuestas no cumplen su regla.");
  });
});
