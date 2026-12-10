// Los textos de la base del cliente (ADR 0156): concordancia con el número y filas afectadas legibles.
import { describe, expect, it } from "vitest";

import type { ColumnaPedida } from "../../../api/materialTelefonica";
import {
  columnaRepetida,
  columnasAEnviar,
  columnasPedidas,
  detalleDelFormato,
  eleccionInicial,
  hayQuePreguntar,
  obligatoriasSinElegir,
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
    expect(detalleDelFormato({ llave: "Código de usuario", telefonos: 3, estratos: ["Región"], reemplazo: false }))
      .toBe("Excel con las columnas que pide el barrido: Código de usuario, nombre, teléfono 1 a 3 y estratos");
    expect(detalleDelFormato({ llave: "Código", telefonos: 1, estratos: [], reemplazo: false }))
      .toBe("Excel con las columnas que pide el barrido: Código, nombre y teléfono");
    // Con respaldo, Origen va en el formato; sin respaldo no se pide (pedido de Gonzalo, 2026-12-10).
    expect(detalleDelFormato({ llave: "Código", telefonos: 1, estratos: [], reemplazo: true }))
      .toBe("Excel con las columnas que pide el barrido: Código, Origen, nombre y teléfono");
  });

  it("las columnas que pide la campaña: Origen solo con respaldo, el primer teléfono obligatorio", () => {
    const sin = columnasPedidas({ llave: "Código", telefonos: 2, estratos: ["Región"], reemplazo: false });
    expect(sin.map((c) => [c.columna, c.obligatoria])).toEqual([
      ["Código", true], ["Nombre", false], ["Teléfono 1", true], ["Teléfono 2", false], ["Región", false],
    ]);
    const con = columnasPedidas({ llave: "Código", telefonos: 1, estratos: [], reemplazo: true });
    expect(con.map((c) => c.columna)).toEqual(["Código", "Origen", "Nombre", "Teléfono 1"]);
  });

  it("al subir se pregunta solo si falta una obligatoria o hay una parecida; viaja solo lo elegido con otro nombre", () => {
    const p = (columna: string, obligatoria: boolean, encontrada: string | null, sugerida: string | null): ColumnaPedida =>
      ({ columna, rol: "telefono", obligatoria, para: "", encontrada, sugerida });
    const todas = [p("Código", true, "Código", null), p("Nombre", false, null, null), p("Teléfono 1", true, "Teléfono 1", null)];
    expect(hayQuePreguntar(todas)).toBe(false);
    const celular = [p("Código", true, "Código", null), p("Nombre", false, null, "Nombres"), p("Teléfono 1", true, null, "Celular")];
    expect(hayQuePreguntar(celular)).toBe(true);
    const eleccion = eleccionInicial(celular);
    expect(eleccion).toEqual({ Código: "Código", Nombre: "Nombres", "Teléfono 1": "Celular" });
    expect(obligatoriasSinElegir(celular, eleccion)).toEqual([]);
    expect(obligatoriasSinElegir(celular, { ...eleccion, "Teléfono 1": "" })).toEqual(["Teléfono 1"]);
    expect(columnasAEnviar(celular, eleccion)).toEqual({ Nombre: "Nombres", "Teléfono 1": "Celular" });
    expect(columnaRepetida({ a: "X", b: "Y", c: "" })).toBeNull();
    expect(columnaRepetida({ a: "X", b: "X" })).toBe("X");
  });

  it("si falta un estrato y el Excel trae columnas sin usar, también se pregunta", () => {
    const pedidas: ColumnaPedida[] = [
      { columna: "Código", rol: "llave", obligatoria: true, para: "", encontrada: "Código", sugerida: null },
      { columna: "Teléfono 1", rol: "telefono", obligatoria: true, para: "", encontrada: "Teléfono 1", sugerida: null },
      { columna: "Región", rol: "estrato", obligatoria: false, para: "", encontrada: null, sugerida: null },
    ];
    expect(hayQuePreguntar(pedidas, ["Código", "Teléfono 1", "Zona"])).toBe(true);
    expect(hayQuePreguntar(pedidas, ["Código", "Teléfono 1"])).toBe(false);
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
