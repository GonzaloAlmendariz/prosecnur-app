import { describe, expect, it } from "vitest";
import type { Slide } from "../../../../api/graficos";
import type { EquivalenciaFila } from "../../../../api/equivalencias";
import type { VarWithSource } from "../../useVariables";
import { conPublico, conRespuesta, fueraDelPublico, intercambiar, laminaParaPublico, lugaresDeLamina, publicoDeLamina, respuestaDelPublico, tituloParaOtro } from "./modeloResumenPublico";

const v = (source: string, name: string, label: string, tipo = "select_one x") => ({ source, name, label, tipo }) as unknown as VarWithSource;
const VARS = [
  v("Estudiantes", "p1", "Medio principal"), v("Docentes", "p1", "Medio principal"),
  v("Estudiantes", "p6", "Ciclo"), v("Docentes", "p6", "Años de servicio"),
  v("Estudiantes", "p7", "Satisfacción"), v("Docentes", "d9", "Satisfacción"),
];
const TIPO = "p_slide_resumen_publico" as Slide["tipo"];
const [A, B, C, D] = lugaresDeLamina({ tipo: TIPO });
const g = (ref: string, args = {}) => ({ graficador: "p_barras_categoricas", args: { var: ref, ...args } });
const lamina = (payload: Record<string, unknown>) => ({ id: "a", tipo: TIPO, payload }) as Slide;
const FILA = { variables: { Estudiantes: "p7", Docentes: "d9" } } as unknown as EquivalenciaFila;
type Args = { args: Record<string, unknown> };

describe("Resumen de un público", () => {
  const payload = { titulo: "Resumen de estudiantes", base: "Base: 200", [A]: g("Estudiantes$p1", { titulo: "Medio principal" }), [B]: g("Estudiantes$p6"), [C]: g("Estudiantes$p7") };
  const s = lamina(payload);

  it("el público es la base de la mayoría y se marca la pregunta de otra base", () => {
    const mezcla = lamina({ ...payload, [D]: g("Docentes$p1") });
    expect(publicoDeLamina(mezcla, null)).toBe("Estudiantes");
    expect(fueraDelPublico(mezcla, "Estudiantes", null)).toEqual({ [D]: "Docentes" });
  });
  it("cambia de público por la equivalencia y no confunde dos preguntas con el mismo código", () => {
    const c = conPublico(s, "Docentes", VARS, null, [FILA]);
    expect((c.payload[A] as Args).args).toEqual({ var: "Docentes$p1", titulo: "Medio principal" });
    expect((c.payload[C] as Args).args.var).toBe("Docentes$d9");
    expect(c.payload[B]).toEqual(payload[B]);
    expect(c.faltan).toEqual([{ slot: B, ref: "Estudiantes$p6" }]);
  });
  it("los filtros pasan con su equivalencia, y un filtro sin par o con otra respuesta en el mismo código deja el gráfico como estaba", () => {
    const con = (source: string, name: string, si: string) => ({ ...v(source, name, name), choices: [{ name: "1", label: si }, { name: "2", label: "Sur" }] }) as VarWithSource;
    const vars = [...VARS, con("Estudiantes", "sede", "Norte"), con("Docentes", "region", "Norte"), con("Estudiantes", "turno", "Mañana"), con("Docentes", "jornada", "Noche")];
    const filas = [FILA, { variables: { Estudiantes: "sede", Docentes: "region" } }, { variables: { Estudiantes: "turno", Docentes: "jornada" } }] as unknown as EquivalenciaFila[];
    const f = (variable: string) => ({ filtros: [{ id: "x", variable, op: "in", value: "1" }] });
    const l = lamina({ [A]: g("Estudiantes$p1", f("sede")), [B]: g("Estudiantes$p1", f("ciclo")), [C]: g("Estudiantes$p1", f("turno")) });
    const c = conPublico(l, "Docentes", vars, null, filas);
    expect((c.payload[A] as Args).args).toMatchObject({ var: "Docentes$p1", filtros: [{ variable: "region", value: "1" }] });
    expect(c.payload[B]).toEqual(l.payload[B]);
    expect(c.faltan).toEqual([{ slot: B, ref: "ciclo" }, { slot: C, ref: "turno" }]);
  });
  it("una equivalencia solo sugerida no cuenta", () => {
    const c = conPublico(s, "Docentes", VARS, null, [{ ...FILA, sugerida: true } as EquivalenciaFila]);
    expect(c.faltan.map((f) => f.slot)).toContain(C);
  });
  it("la lámina de otro público no hereda la base, ni el título con cifras, ni la pregunta sin par", () => {
    const r = laminaParaPublico(s, conPublico(s, "Docentes", VARS, null, [FILA]), { desde: "Estudiantes", hacia: "Docentes" }, "b");
    expect(r.payload).toMatchObject({ titulo: "Resumen de docentes", base: "", [B]: null });
    expect(tituloParaOtro("El 60 % de estudiantes usa el correo", "Estudiantes", "Docentes")).toBe("");
    expect(tituloParaOtro("Medios más usados", "Estudiantes", "Docentes")).toBe("");
  });
  it("con una sola base, el público es una respuesta y los demás filtros quedan", () => {
    const una = lamina({ [A]: g("p1", { filtros: [{ variable: "sede", op: "in", value: "1" }] }), [B]: g("p6") });
    const p = lamina(conRespuesta(una, { variable: "actor", codigo: "2" }));
    expect(respuestaDelPublico(p)).toEqual({ variable: "actor", codigo: "2" });
    expect(((p.payload as Record<string, Args>)[A].args.filtros as unknown[])).toHaveLength(2);
    expect(respuestaDelPublico(lamina(conRespuesta(p, null, "actor")))).toBeNull();
  });
  it("intercambia dos lugares con su gráfico", () => {
    expect(intercambiar(s, A, D)).toEqual({ [A]: null, [D]: payload[A] });
  });
});
