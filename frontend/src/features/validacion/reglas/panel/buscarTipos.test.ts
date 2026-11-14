// Segunda pasada de Procesamiento, V-11: el buscador de "Tipo de regla".
import { describe, expect, it } from "vitest";
import { GRUPOS_DE_TIPOS, tiposDelGrupo } from "../tiposDeRegla";
import { tiposQueCalzan } from "./buscarTipos";

const TODOS = GRUPOS_DE_TIPOS.flatMap((g) => tiposDelGrupo(g.key, null));

describe("buscador de tipos", () => {
  it("sin consulta están todos", () => {
    expect(tiposQueCalzan(TODOS, "  ")).toHaveLength(TODOS.length);
  });

  it("filtra por nombre, ejemplo y descripción sin tildes ni mayúsculas", () => {
    const fechas = tiposQueCalzan(TODOS, "FECHA").map((t) => t.key);
    expect(fechas).toContain("rango_fecha");
    expect(fechas).toContain("comparar_fechas");
    expect(fechas).not.toContain("no_nulo");
    expect(tiposQueCalzan(TODOS, "vacia").map((t) => t.key)).toContain("no_nulo");
  });

  it("cada palabra tiene que aparecer", () => {
    expect(tiposQueCalzan(TODOS, "fecha hora").map((t) => t.key)).toEqual(["comparar_fechas"]);
    expect(tiposQueCalzan(TODOS, "zzzz")).toEqual([]);
  });
});
