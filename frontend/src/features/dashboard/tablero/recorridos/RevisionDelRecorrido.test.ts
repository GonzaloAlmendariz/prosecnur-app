import { describe, expect, it } from "vitest";

import type { AvisoDeGuion } from "../modelo/buenasPracticas";
import { bloquesDeLaRevision } from "./RevisionDelRecorrido";

const aviso = (id: string, escena: string | null): AvisoDeGuion => ({ id, codigo: "titular_repetido", gravedad: "aviso", escena, texto: id, arreglo: null });

describe("bloquesDeLaRevision", () => {
  it("pone primero lo del recorrido y luego cada escena en el orden del guion, sin escenas vacías", () => {
    const escenas = [
      { id: "a", nombre: "Portada" },
      { id: "b", nombre: "Contenido" },
      { id: "c", nombre: "Cierre" },
    ];
    const bloques = bloquesDeLaRevision([aviso("x", "c"), aviso("y", null), aviso("z", "a"), aviso("w", "c")], escenas);
    expect(bloques.map((b) => b.titulo)).toEqual(["Del recorrido", "Escena 1: Portada", "Escena 3: Cierre"]);
    expect(bloques[2].avisos.map((a) => a.id)).toEqual(["x", "w"]);
  });

  it("sin avisos no hay bloques", () => {
    expect(bloquesDeLaRevision([], [{ id: "a", nombre: "Portada" }])).toEqual([]);
  });
});
