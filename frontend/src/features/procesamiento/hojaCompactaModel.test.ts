import { describe, expect, it } from "vitest";
import { buscarColumnas, codigoBajoEtiqueta, desplazamientoHastaColumna, nombreDeColumna } from "./hojaCompactaModel";

describe("cabecera de columna", () => {
  it("no repite el código cuando la etiqueta es el código", () => {
    expect(codigoBajoEtiqueta({ key: "gps_inicio", label: "gps_inicio" })).toBeNull();
    expect(codigoBajoEtiqueta({ key: "GPS_inicio", label: " gps_inicio " })).toBeNull();
    expect(codigoBajoEtiqueta({ key: "gps_inicio", label: "" })).toBeNull();
    expect(nombreDeColumna({ key: "gps_inicio", label: "" })).toBe("gps_inicio");
  });

  it("muestra el código cuando la etiqueta dice otra cosa", () => {
    expect(codigoBajoEtiqueta({ key: "p2", label: "P2. Sexo" })).toBe("p2");
    expect(nombreDeColumna({ key: "p2", label: "P2. Sexo" })).toBe("P2. Sexo");
  });
});

describe("Ir a columna: búsqueda", () => {
  const columnas = [
    { key: "p30", label: "P30. Ingreso" },
    { key: "p3", label: "P3. Edad" },
    { key: "p40_otro", label: "P40. Otro, especifica" },
    { key: "region", label: "Región de residencia" },
  ];

  it("pone primero la coincidencia exacta del código y luego las que empiezan igual", () => {
    expect(buscarColumnas(columnas, "p3").map((c) => c.key)).toEqual(["p3", "p30"]);
  });

  it("encuentra por etiqueta sin distinguir tildes ni mayúsculas", () => {
    expect(buscarColumnas(columnas, "REGION").map((c) => c.key)).toEqual(["region"]);
    expect(buscarColumnas(columnas, "residéncia").map((c) => c.key)).toEqual(["region"]);
    expect(buscarColumnas(columnas, "otro").map((c) => c.key)).toEqual(["p40_otro"]);
  });

  it("sin consulta devuelve todas en el orden de la hoja; sin coincidencias, ninguna", () => {
    expect(buscarColumnas(columnas, "  ").map((c) => c.key)).toEqual(["p30", "p3", "p40_otro", "region"]);
    expect(buscarColumnas(columnas, "zzz")).toEqual([]);
  });
});

describe("Ir a columna: desplazamiento", () => {
  const base = { ancho: 132, anchoVisible: 900, anchoFijo: 52, maximo: 20000 };

  it("deja la columna justo a la derecha de la columna fija", () => {
    expect(desplazamientoHastaColumna({ ...base, izquierda: 15000, actual: 0 })).toBe(15000 - 52);
  });

  it("vuelve hacia la izquierda si la columna quedó atrás", () => {
    expect(desplazamientoHastaColumna({ ...base, izquierda: 500, actual: 4000 })).toBe(448);
  });

  it("no se mueve si la columna ya se ve entera", () => {
    expect(desplazamientoHastaColumna({ ...base, izquierda: 300, actual: 100 })).toBe(100);
  });

  it("no pasa del máximo ni baja de cero", () => {
    expect(desplazamientoHastaColumna({ ...base, izquierda: 30000, actual: 0 })).toBe(20000);
    expect(desplazamientoHastaColumna({ ...base, izquierda: 20, actual: 300 })).toBe(0);
  });
});
