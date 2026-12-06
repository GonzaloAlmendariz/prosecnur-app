import { describe, expect, it } from "vitest";
import { listasConListados, opcionesDeListado } from "./opcionesDeListado";
import type { Repeticion } from "./repeticionesPrueba";

const rep: Repeticion = { id: "s1", nombre: "miembros", repeatCount: "", hijos: new Set(["nombre", "edad"]), padre: null };
const ctx = {
  repeticiones: new Map([["s1", rep]]),
  instancias: new Map([["miembros", 3]]),
  valores: { "nombre#1": "Ana", "nombre#2": "", "nombre#3": "Luis", "edad#1": "30" },
};

describe("elegir a un miembro del listado en Probar (C4)", () => {
  it("una opción por cada vuelta con nombre, en orden", () => {
    expect(opcionesDeListado("${nombre}", ctx)?.map((o) => o.name)).toEqual(["Ana", "Luis"]);
  });
  it("una lista de choices no se toca", () => {
    expect(opcionesDeListado("sexo", ctx)).toBeNull();
    const m = listasConListados(new Map([["sexo", [{ rowIndex: 1, name: "1", label: "Hombre" }]]]), ["sexo", "${nombre}"], ctx);
    expect(m.get("sexo")?.length).toBe(1);
    expect(m.get("${nombre}")?.length).toBe(2);
  });
  it("una pregunta que no vive en una repetición no da opciones", () => {
    expect(opcionesDeListado("${otra}", ctx)).toEqual([]);
  });
});
