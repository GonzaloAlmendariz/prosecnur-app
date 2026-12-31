// Los textos de la base del cliente (ADR 0156): concordancia con el número y filas afectadas legibles.
import { describe, expect, it } from "vitest";

import {
  cambiosEnLaCampana,
  telefonosPorCaso,
  elegirUso,
  faltaEnLosUsos,
  estadoDeRonda,
  rondaEditable,
  rotuloDeProblema,
  textoDeCasos,
  textoDeFilas,
  textoDeProblemas,
  textoDeVistaPrevia,
} from "./modeloBaseCliente";

describe("modelo de la base del cliente", () => {
  it("lo que falta para leer la base sigue la regla del motor", () => {
    const bien = { ID: "llave", Celular: "telefono", Sede: "estrato", DNI: "ninguno" } as const;
    expect(faltaEnLosUsos(bien, 4)).toBe("");
    expect(faltaEnLosUsos({ ...bien, ID: "ninguno" }, 4)).toBe("Falta elegir la columna con el código del caso.");
    expect(faltaEnLosUsos({ ...bien, DNI: "llave" }, 4)).toBe("Solo una columna puede ser el código del caso.");
    expect(faltaEnLosUsos({ ...bien, Celular: "ninguno" }, 4)).toBe("Falta elegir al menos una columna de teléfono.");
    expect(faltaEnLosUsos({ ...bien, Fijo: "telefono" }, 1)).toBe("El libro admite hasta 1 teléfono por caso.");
  });

  it("elegir el código en otra columna lo quita de la anterior; los teléfonos se acumulan", () => {
    const usos = { ID: "llave", DNI: "ninguno", Celular: "telefono", Fijo: "ninguno" } as const;
    expect(elegirUso(usos, "DNI", "llave")).toEqual({ ID: "ninguno", DNI: "llave", Celular: "telefono", Fijo: "ninguno" });
    expect(elegirUso(usos, "Fijo", "telefono")).toMatchObject({ Celular: "telefono", Fijo: "telefono" });
  });

  it("los cambios se dicen solo si la campaña ya tenía casos o estratos", () => {
    const usos = { ID: "llave", Celular: "telefono", Sede: "estrato" } as const;
    expect(cambiosEnLaCampana({ llave: "Código", estratos: [], telefonos: 2, muestra: 0, backup: 0 }, usos)).toEqual([]);
    expect(cambiosEnLaCampana({ llave: "Código", estratos: ["Región"], telefonos: 2, muestra: 10, backup: 0 }, usos)).toEqual([
      'Código del caso: "ID" en lugar de "Código"', 'Estrato retirado: "Región"', 'Estrato nuevo: "Sede"', "Teléfonos por caso: 1 en lugar de 2",
    ]);
    // "Celular" trae hasta tres números por celda: el aviso dice los teléfonos que tendrá el caso, no las columnas.
    const col = (columna: string, numeros: number) => ({ columna, uso: "telefono" as const, motivo: "", ejemplos: [], numeros });
    expect(telefonosPorCaso({ Celular: "telefono", Fijo: "telefono", Nota: "ninguno" }, { columnas: [col("Celular", 3), col("Nota", 2)], telefonosMax: 4 })).toBe(3);
    expect(telefonosPorCaso({ Celular: "telefono", Fijo: "telefono" }, { columnas: [col("Celular", 3), col("Fijo", 2)], telefonosMax: 4 })).toBe(4);
    expect(cambiosEnLaCampana({ llave: "ID", estratos: ["Sede"], telefonos: 1, muestra: 10, backup: 0 }, usos)).toEqual([]);
  });

  it("los casos se dicen con su reparto solo si hay respaldo", () => {
    expect(textoDeCasos({ filas: 1401, muestra: 1001, respaldo: 400 })).toBe("1,401: 1,001 de muestra y 400 de respaldo");
    expect(textoDeCasos({ filas: 60, muestra: 60, respaldo: 0 })).toBe("60");
  });

  it("las filas afectadas se listan hasta diez y el resto se cuenta", () => {
    expect(textoDeFilas([])).toBe("");
    expect(textoDeFilas([4])).toBe("Fila 4");
    expect(textoDeFilas([4, 9])).toBe("Filas 4 y 9");
    expect(textoDeFilas([4, 9, 1200])).toBe("Filas 4, 9 y 1,200");
    expect(textoDeFilas(Array.from({ length: 45 }, (_, i) => i + 2))).toBe("Filas 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 y 35 más");
  });

  it("rótulos, vista previa y rondas", () => {
    expect(rotuloDeProblema("llave_repetida")).toBe("Código repetido");
    expect(rotuloDeProblema("otro")).toBe("Problema de lectura");
    expect(textoDeProblemas(1)).toBe("1 problema");
    expect(textoDeVistaPrevia(4, 1401)).toBe("Mostrando 4 de 1,401 filas del Excel, tal como entran al libro de barrido.");
    expect(textoDeVistaPrevia(1, 1)).toBe("Mostrando 1 de 1 fila del Excel, tal como entran al libro de barrido.");
    const rondas = [{ numero: 1, estado: "cerrada" as const, creada: "" }, { numero: 2, estado: "en_curso" as const, creada: "" }];
    expect(estadoDeRonda(rondas[0])).toBe("Cerrada");
    expect(rondaEditable(rondas, 1)).toBe(false);
    expect(rondaEditable(rondas, 2)).toBe(true);
  });
});
