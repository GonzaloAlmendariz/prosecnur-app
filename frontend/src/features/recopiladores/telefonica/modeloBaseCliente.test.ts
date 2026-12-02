// Los textos de la base del cliente (ADR 0156): concordancia con el número y filas afectadas legibles.
import { describe, expect, it } from "vitest";

import {
  detalleDelFormato,
  estadoDeRonda,
  resumenDeLectura,
  rondaEditable,
  rotuloDeProblema,
  textoDeFilas,
  textoDeProblemas,
  textoDeTelefonos,
  textoDeVistaPrevia,
} from "./modeloBaseCliente";

describe("modelo de la base del cliente", () => {
  it("el formato nombra la llave, los teléfonos y los estratos de la campaña", () => {
    expect(detalleDelFormato({ llave: "Código de usuario", telefonos: 3, estratos: ["Región"] }))
      .toBe("Excel con las columnas que pide el barrido: Código de usuario, nombre, teléfono 1 a 3 y estratos");
    expect(detalleDelFormato({ llave: "Código", telefonos: 1, estratos: [] }))
      .toBe("Excel con las columnas que pide el barrido: Código, nombre y teléfono");
  });

  it("el resumen de lectura concuerda con el número", () => {
    expect(resumenDeLectura({ archivo: "Base.xlsx", filas: 1401, muestra: 1001, respaldo: 400 }))
      .toBe("Base.xlsx: 1,401 filas leídas, 1,001 de muestra y 400 de respaldo");
    expect(resumenDeLectura({ archivo: "", filas: 1, muestra: 1, respaldo: 0 })).toBe("1 fila leída y 1 de muestra");
  });

  it("las filas afectadas se listan hasta diez y el resto se cuenta", () => {
    expect(textoDeFilas([])).toBe("");
    expect(textoDeFilas([4])).toBe("Fila 4");
    expect(textoDeFilas([4, 9])).toBe("Filas 4 y 9");
    expect(textoDeFilas([4, 9, 1200])).toBe("Filas 4, 9 y 1,200");
    expect(textoDeFilas(Array.from({ length: 45 }, (_, i) => i + 2))).toBe("Filas 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 y 35 más");
  });

  it("rótulos, teléfonos, vista previa y rondas", () => {
    expect(rotuloDeProblema("llave_repetida")).toBe("Llave repetida");
    expect(rotuloDeProblema("otro")).toBe("Problema de lectura");
    expect(textoDeTelefonos(0)).toBe("Sin columnas de teléfono");
    expect(textoDeTelefonos(1)).toBe("1");
    expect(textoDeTelefonos(3)).toBe("Hasta 3");
    expect(textoDeProblemas(1)).toBe("1 problema");
    expect(textoDeVistaPrevia(4, 1401)).toBe("Mostrando 4 de 1,401 filas del Excel, tal como entran al libro de barrido.");
    expect(textoDeVistaPrevia(1, 1)).toBe("Mostrando 1 de 1 fila del Excel, tal como entran al libro de barrido.");
    const rondas = [{ numero: 1, estado: "cerrada" as const, creada: "" }, { numero: 2, estado: "en_curso" as const, creada: "" }];
    expect(estadoDeRonda(rondas[0])).toBe("Cerrada");
    expect(rondaEditable(rondas, 1)).toBe(false);
    expect(rondaEditable(rondas, 2)).toBe(true);
  });
});
