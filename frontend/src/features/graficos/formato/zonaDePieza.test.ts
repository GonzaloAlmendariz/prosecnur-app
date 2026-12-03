import { describe, expect, it } from "vitest";
import { zonaDePieza } from "./CapaPiezaFormato";
import { MAESTROS, PLANTILLA_ACNUR, PLANTILLA_PULSO, type AparienciaFormato } from "./modeloFormato";

const formato = (plantilla: string): AparienciaFormato => {
  const { nombre, ...maestro } = MAESTROS[plantilla];
  return { ...maestro, id: plantilla, nombre, origen: "app", plantilla };
};

// H2 de la re-QA del formato (2026-12-03): sin las formas del PPT (la miniatura), la marca "Título" de una lámina ACNUR
// caía con la geometría de Pulso, sobre la segunda línea del título y la primera barra.
describe("zonaDePieza sin las formas del PPT", () => {
  it("en ACNUR, el título y el gráfico van donde los pone su plantilla", () => {
    const f = formato(PLANTILLA_ACNUR);
    expect(zonaDePieza(f, "titulo")).toEqual([{ left: "2.6cqw", top: "1cqw", width: "79.8cqw", height: "6.3cqw" }]);
    expect(zonaDePieza(f, "grafico")[0]).toMatchObject({ top: "9.05cqw" });
    expect(zonaDePieza(f, "base")[0]).toMatchObject({ left: "2.6cqw", top: "52cqw" });
  });
  it("en Pulso no cambia", () => {
    const f = formato(PLANTILLA_PULSO);
    expect(zonaDePieza(f, "titulo")[0]).toMatchObject({ left: "2.4cqw", top: "3.2cqw" });
    expect(zonaDePieza(f, "grafico")[0]).toMatchObject({ top: "14cqw" });
  });
});
