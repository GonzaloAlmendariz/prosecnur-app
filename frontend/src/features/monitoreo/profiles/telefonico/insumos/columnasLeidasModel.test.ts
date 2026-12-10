import { describe, expect, it } from "vitest";
import type { ColumnasDeFuente } from "../../../../../api/monitoreoMapeoColumnas";
import { normalizarColumnasDeFuentes } from "../../../../../api/monitoreoMapeoColumnas";
import { avisoDeColumnasQueFaltan, filasDeColumnas } from "./columnasLeidasModel";
import type { ColumnaQueSeLee } from "./fuentesModel";

const esperadas: ColumnaQueSeLee[] = [
  { pieza: "Universo y barrido", dato: "llave", rotulo: "Código personal", columna: "CodPulso", declarada: true },
  { pieza: "Universo", dato: "telefono", rotulo: "Teléfono", columna: "", declarada: false },
  { pieza: "Universo", dato: "cuota:Región", rotulo: "Cuota (Región)", columna: "Región", declarada: true },
  { pieza: "Barrido", dato: "responsable", rotulo: "Responsable", columna: "", declarada: false },
  { pieza: "Barrido", dato: "estado", rotulo: "Status", columna: "", declarada: false },
  { pieza: "Barrido", dato: "intento", rotulo: "Intentos", columna: "", declarada: false },
  { pieza: "Respuestas", dato: "CodPulso", rotulo: "CodPulso", columna: "", declarada: false },
  { pieza: "Respuestas", dato: "fecha", rotulo: "Fecha", columna: "", declarada: false },
];

const barrido: ColumnasDeFuente = {
  sourceId: "hoja", label: "Barrido", role: "barrido", leida: true,
  columnas: ["Agente", "Resultado", "Intentos", "Teléfono 1"],
  datos: [
    { dato: "responsable", columna: "Agente", elegida: true, encontrada: true, mapeable: true },
    { dato: "estado", columna: "", elegida: false, encontrada: false, mapeable: true },
    { dato: "intento", columna: "Intentos", elegida: false, encontrada: true, mapeable: true },
    { dato: "telefono", columna: "Teléfono 1", elegida: false, encontrada: true, mapeable: true },
  ],
};
const kobo: ColumnasDeFuente = {
  sourceId: "kobo", label: "Encuesta", role: "respuestas", leida: true, columnas: ["_submission_time"],
  datos: [{ dato: "fecha", columna: "_submission_time", elegida: false, encontrada: true, mapeable: false }],
};

describe("Columnas que se leen (mapeo editable del telefónico)", () => {
  it("dice por dato la columna, si se eligió y si estaba en la última lectura", () => {
    const filas = filasDeColumnas(esperadas, [barrido, kobo]);
    const de = (dato: string) => filas.find((fila) => fila.dato === dato)!;
    expect(de("responsable")).toMatchObject({ columna: "Agente", estado: "elegida", sourceId: "hoja", declarada: true });
    expect(de("estado")).toMatchObject({ estado: "falta", sourceId: "hoja" });
    expect(de("estado").opciones).toContain("Resultado");
    expect(de("intento")).toMatchObject({ columna: "Intentos", estado: "encontrada", declarada: false });
    // Sin fuente de universo aparte, el barrido responde por el teléfono.
    expect(de("telefono")).toMatchObject({ columna: "Teléfono 1", estado: "encontrada", sourceId: "hoja" });
    // La plataforma informa, no se elige aquí.
    expect(de("fecha")).toMatchObject({ columna: "_submission_time", estado: "encontrada", sourceId: "" });
    expect(de("CodPulso")).toMatchObject({ estado: "declarada", dondeSeDeclara: "Llave y filtros" });
    expect(de("llave").estado).toBe("declarada");
    expect(de("cuota:Región").estado).toBe("declarada");
  });

  it("avisa qué columnas faltan y no avisa si no falta ninguna", () => {
    const filas = filasDeColumnas(esperadas, [barrido, kobo]);
    expect(avisoDeColumnasQueFaltan(filas)).toBe("La última lectura no trajo Status (barrido). Elige su columna en la tabla: mientras falte, esa cifra sale vacía.");
    expect(avisoDeColumnasQueFaltan(filasDeColumnas(esperadas, [kobo]))).toBe("");
  });

  it("una fuente sin leer no se da por faltante", () => {
    const filas = filasDeColumnas(esperadas, [{ ...barrido, leida: false }]);
    expect(filas.find((fila) => fila.dato === "estado")?.estado).toBe("sin-leer");
  });

  it("normaliza el payload del motor", () => {
    const fuentes = normalizarColumnasDeFuentes({
      ok: true,
      fuentes: [{ source_id: "hoja", label: "Barrido", role: "barrido", leida: true, columnas: ["Agente"],
        datos: [{ dato: "responsable", columna: "Agente", elegida: true, encontrada: true, mapeable: true }] }],
    });
    expect(fuentes[0]).toMatchObject({ sourceId: "hoja", leida: true, columnas: ["Agente"] });
    expect(fuentes[0].datos[0]).toMatchObject({ dato: "responsable", elegida: true });
  });
});
