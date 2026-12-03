import { describe, expect, it } from "vitest";
import type { VarInfo } from "../../api/client";
import { encuestaDeFuente, fuentesSinTablas, servicioDeLaLamina, variablesDeEncuesta } from "./encuestaConTablas";

const v = (name: string, extra: Partial<VarInfo> = {}): VarInfo => ({ name, label: name, tipo: "select_one", ...extra }) as VarInfo;

const relacion = { resolutora: "default", padreDe: { rep_servicios: "default" } };
const fuentes = [
  { name: "default", variables: [v("sexo"), v("services", { tipo: "select_multiple services", choices: [{ name: "acnur", label: "ACNUR" }] })] },
  { name: "rep_servicios", variables: [v("srv_trato"), v("srv_satisfaccion")] },
];

describe("encuesta con sus tablas en Gráficos (ADR 0157)", () => {
  it("la tabla no es otra pestaña de bases", () => {
    expect(fuentesSinTablas(fuentes, relacion).map((f) => f.name)).toEqual(["default"]);
    // Dos públicos sin tablas: los dos se ofrecen.
    expect(fuentesSinTablas([{ name: "a" }, { name: "b" }], { resolutora: null, padreDe: {} }).map((f) => f.name)).toEqual(["a", "b"]);
  });

  it("la encuesta lista sus preguntas y después las de su tabla, cada una con su fuente", () => {
    const vars = variablesDeEncuesta(fuentes, relacion, "default");
    expect(vars.map((x) => `${x.fuente}$${x.name}`)).toEqual([
      "default$sexo", "default$services", "rep_servicios$srv_trato", "rep_servicios$srv_satisfaccion",
    ]);
    expect(vars.filter((x) => x.deTabla).map((x) => x.name)).toEqual(["srv_trato", "srv_satisfaccion"]);
  });

  it("una pregunta de la tabla se lista en su sección, no al final", () => {
    const conSecciones = [
      { name: "default", variables: [v("sexo", { seccion: "Perfil" }), v("services", { seccion: "Servicios" }), v("cierre", { seccion: "Cierre" })] },
      { name: "rep_servicios", variables: [v("srv_trato", { seccion: "Servicios" }), v("srv_suelta")] },
    ];
    expect(variablesDeEncuesta(conSecciones, relacion, "default").map((x) => x.name)).toEqual([
      "sexo", "services", "srv_trato", "cierre", "srv_suelta",
    ]);
  });

  it("una columna heredada de la encuesta no se lista como pregunta del grupo", () => {
    const conHeredada = [fuentes[0], { name: "rep_servicios", variables: [v("sexo"), v("srv_trato")] }];
    const vars = variablesDeEncuesta(conHeredada, relacion, "default");
    expect(vars.map((x) => `${x.fuente}$${x.name}`)).toEqual(["default$sexo", "default$services", "rep_servicios$srv_trato"]);
  });

  it("la pregunta del grupo que el instrumento pone en la encuesta sin datos se lee de la tabla, en su lugar", () => {
    const delInstrumento = [
      { name: "default", variables: [v("sexo", { n_non_empty: 10 }), v("srv_trato", { n_non_empty: 0, data_available: false }), v("cierre")] },
      { name: "rep_servicios", variables: [v("srv_trato", { n_non_empty: 868 })] },
    ];
    const vars = variablesDeEncuesta(delInstrumento, relacion, "default");
    expect(vars.map((x) => `${x.fuente}$${x.name}`)).toEqual(["default$sexo", "rep_servicios$srv_trato", "default$cierre"]);
    expect(vars[1]).toMatchObject({ deTabla: true, n_non_empty: 868 });
  });

  it("una referencia de la tabla se ubica en su encuesta", () => {
    expect(encuestaDeFuente("rep_servicios", relacion)).toBe("default");
    expect(encuestaDeFuente("default", relacion)).toBe("default");
    expect(encuestaDeFuente(null, relacion)).toBeNull();
  });

  it("el servicio de una lámina se nombra con la etiqueta de su código, no con el filtro técnico", () => {
    const vars = fuentes.flatMap((f) => f.variables);
    expect(servicioDeLaLamina({ filtros: { current_code: "acnur" } }, vars)).toEqual({ codigo: "acnur", etiqueta: "ACNUR" });
    expect(servicioDeLaLamina({ filtros: { current_code: ["other"] } }, vars)).toEqual({ codigo: "other", etiqueta: "other" });
    // Las reglas del editor de filtros (lista) no son un servicio.
    expect(servicioDeLaLamina({ filtros: [{ var: "sexo", op: "eq", value: "1" }] }, vars)).toBeNull();
    expect(servicioDeLaLamina({}, vars)).toBeNull();
  });
});
