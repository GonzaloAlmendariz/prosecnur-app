import { describe, expect, it } from "vitest";
import {
  BORRADOR_VACIO,
  anioSugerido,
  faltaParaAvanzar,
  hojaSugerida,
  leerAnio,
  nombreSugerido,
  requisitosEnHoja,
  textoErrorAgregar,
} from "../asistenteModel";

describe("asistente Agregar estudio anterior", () => {
  it("reconoce las columnas por nombre o alias, sin tildes ni mayúsculas", () => {
    const r = requisitosEnHoja(
      [
        { campo: "facultad", alias: ["facultad", "faculty"] },
        { campo: "elegibles", alias: ["elegibles", "n_elegibles"] },
        { campo: "efectivas", alias: ["efectivas"] },
      ],
      ["Facultad", "N Elegibles", "Curso"],
    );
    expect(r).toEqual([
      { campo: "facultad", columna: "Facultad" },
      { campo: "elegibles", columna: "N Elegibles" },
      { campo: "efectivas", columna: null },
    ]);
  });

  it("el año es opcional; si se escribe, va con cuatro cifras", () => {
    expect(leerAnio("")).toEqual({ valido: true, anio: null });
    expect(leerAnio("2025")).toEqual({ valido: true, anio: 2025 });
    expect(leerAnio("25")).toEqual({ valido: false, anio: null });
    expect(leerAnio("3025")).toEqual({ valido: false, anio: null });
  });

  it("sugiere nombre y año desde el archivo sin inventar", () => {
    expect(nombreSugerido("opinion_estudiantil_2024.xlsx")).toBe("opinion estudiantil 2024");
    expect(anioSugerido("opinion_estudiantil_2024.xlsx")).toBe("2024");
    expect(anioSugerido("base.xlsx")).toBe("");
  });

  it("propone la hoja reconocida o la primera", () => {
    const hojas = [{ name: "diseno" }, { name: "Resumen" }];
    expect(hojaSugerida(hojas, "diseno")).toBe("diseno");
    expect(hojaSugerida(hojas)).toBe("Resumen");
    expect(hojaSugerida([{ name: "datos" }])).toBe("datos");
    expect(hojaSugerida([])).toBe("");
  });

  it("no avanza sin archivo ni registra sin nombre o con año inválido", () => {
    expect(faltaParaAvanzar("archivo", BORRADOR_VACIO)).toBe("Sube el libro del estudio anterior.");
    const listo = { ...BORRADOR_VACIO, fileId: "f1", fileName: "a.xlsx", nombre: "Estudio", anio: "2024" };
    expect(faltaParaAvanzar("archivo", listo)).toBeNull();
    expect(faltaParaAvanzar("revision", listo)).toBeNull();
    expect(faltaParaAvanzar("revision", { ...listo, nombre: " " })).toBe("Escribe el nombre del estudio.");
    expect(faltaParaAvanzar("revision", { ...listo, anio: "24" })).toBe("El año va con cuatro cifras, por ejemplo 2025.");
    // Nombre y Año van en el primer paso: sin ellos no se pasa de Archivo.
    expect(faltaParaAvanzar("archivo", { ...listo, nombre: "" })).toBe("Escribe el nombre del estudio.");
    expect(faltaParaAvanzar("archivo", { ...listo, anio: "20" })).toBe("El año va con cuatro cifras, por ejemplo 2025.");
  });

  it("el duplicado se explica por su causa", () => {
    expect(textoErrorAgregar("E_CALC_MUESTRA_HISTORICO_DUPLICADO", "x")).toContain("ya está cargado");
    expect(textoErrorAgregar("E_CALC_MUESTRA_ASISTENCIA_REFERENCE", "Falta la columna elegibles.")).toBe("Falta la columna elegibles.");
  });
});
