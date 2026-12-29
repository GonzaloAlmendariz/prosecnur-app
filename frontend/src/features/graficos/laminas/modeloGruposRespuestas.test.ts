import { describe, expect, it } from "vitest";
import { SIN_GRUPO, asignar, avisoDetalle, avisoGrupoRespuestas, grupoDe, preguntaDeFrecuencia } from "./modeloGruposRespuestas";
import { filasAPartes, partesAFilas } from "./argsDatosGrafico";

const filas = () => partesAFilas([{ rotulo: "Digitales", codigos: ["web", "redes"] }, { rotulo: "Correo", codigos: ["correo"] }]);
const pregunta = (name: string, extra = {}) => ({ name, source: "Estudiantes", tipo: "select_one fre", ...extra });

describe("grupos de respuestas", () => {
  it("una respuesta pasa de un grupo a otro y queda en uno solo, en el orden de la pregunta", () => {
    const f = filas();
    const r = asignar(f, "web", f[1].clave, ["correo", "web", "redes"]);
    expect(r.map((x) => x.codigos)).toEqual([["redes"], ["correo", "web"]]);
    expect(grupoDe(r, "web")).toBe(f[1].clave);
    expect(grupoDe(asignar(r, "web", SIN_GRUPO, []), "web")).toBe(SIN_GRUPO);
  });
  it("un grupo sin nombre o sin respuestas se avisa y no se guarda", () => {
    const f = [...filas(), { clave: "n", rotulo: "", codigos: ["panta"], resto: {} }, { clave: "v", rotulo: "Vacío", codigos: [], resto: {} }];
    expect(avisoGrupoRespuestas(f[2])).toMatch(/Falta el nombre/);
    expect(avisoGrupoRespuestas(f[3])).toMatch(/Sin respuestas/);
    expect(filasAPartes(f, "grupos")).toEqual([{ rotulo: "Digitales", codigos: ["web", "redes"] }, { rotulo: "Correo", codigos: ["correo"] }]);
  });
  it("lee las respuestas de la frecuencia elegida, de la que abre una opción o de la que lleva su nombre", () => {
    const abre = pregunta("frec_web", { habilitada_por: { var: "medios", codigos: ["web"] } });
    const args = { var: "Estudiantes$medios" };
    expect(preguntaDeFrecuencia({ ...args, frecuencias: ["Estudiantes$otra"] }, [abre], null)).toBe("Estudiantes$otra");
    expect(preguntaDeFrecuencia(args, [pregunta("sexo"), abre], null)).toBe("Estudiantes$frec_web");
    expect(preguntaDeFrecuencia({ var: "medios" }, [pregunta("sexo"), pregunta("medios_web")], "Estudiantes")).toBe("medios_web");
    expect(preguntaDeFrecuencia(args, [pregunta("sexo")], null)).toBe("");
  });
  it("sin elegir, dice cuántas preguntas toma del formulario", () => {
    const abre = (c: string) => pregunta(`frec_${c}`, { habilitada_por: { var: "medios", codigos: [c] } });
    const args = { var: "Estudiantes$medios" };
    expect(avisoDetalle(args, [pregunta("sexo"), abre("web"), abre("redes")], null)).toBe("Del formulario: 2 preguntas que se abren al marcar una opción.");
    expect(avisoDetalle(args, [pregunta("sexo")], null)).toBe("El formulario no tiene una pregunta por opción.");
    expect(avisoDetalle({ ...args, frecuencias: ["Estudiantes$otra"] }, [abre("web")], null)).toBeNull();
  });
});
