import { describe, expect, it } from "vitest";
import { rotulosDistintivos } from "./rotuloDistintivo";

describe("rótulos distintivos de las bases", () => {
  it("quita lo que todas comparten al inicio y al final", () => {
    expect(rotulosDistintivos(["Medición del año 2021 en todas las sedes", "Medición del año 2022 en todas las sedes", "Medición del año 2023 en todas las sedes"])).toEqual(["2021", "2022", "2023"]);
  });
  it("rótulos que no comparten nada van enteros", () => {
    expect(rotulosDistintivos(["Docentes", "Estudiantes"])).toEqual(["Docentes", "Estudiantes"]);
  });
  it("si uno quedaría vacío, van todos enteros", () => {
    expect(rotulosDistintivos(["Ola 1", "Ola 1 con refuerzo"])).toEqual(["Ola 1", "Ola 1 con refuerzo"]);
  });
  it("una sola base va entera", () => {
    expect(rotulosDistintivos(["Medición 2021"])).toEqual(["Medición 2021"]);
  });
});
