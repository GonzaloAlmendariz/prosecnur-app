/**
 * La base en una frase (prueba con un estudio real, R16): "casos en la base Base" y "Fijar la base Base" salían de
 * pegar el rótulo del motor detrás de "la base".
 */
import { describe, expect, it } from "vitest";
import { textoDeCasosDelLector } from "./publicado/casosDelLector";
import { enLaBase, fijarLaBase, laBase } from "./nombreDeLaBase";
import { textoCasosDelEstudio } from "./VistaPrevia";

describe("nombre de la base en una frase", () => {
  it("un rótulo que empieza con Base se dice en minúscula tras la", () => {
    expect(laBase("Base principal")).toBe("la base principal");
    expect(laBase("Base")).toBe("la base");
    expect(enLaBase("Base principal")).toBe("en la base principal");
    expect(fijarLaBase("Base principal")).toBe("Fijar la base principal");
  });

  it("los demás rótulos van con su nombre", () => {
    expect(laBase("Docentes")).toBe("la base Docentes");
    expect(fijarLaBase("Crianza")).toBe("Fijar la base Crianza");
    // "Basesorias" no es la palabra Base.
    expect(laBase("Basesorias")).toBe("la base Basesorias");
  });

  it("la cabecera de la app y la del publicado nunca dicen la base Base", () => {
    expect(textoCasosDelEstudio(400, "Base")).toBe("400 casos en la base");
    expect(textoCasosDelEstudio(400, "Base principal")).toBe("400 casos en la base principal");
    expect(textoDeCasosDelLector(400, null, "Base principal")).toBe("400 casos en la base principal");
    expect(textoDeCasosDelLector(739, 12, "Crianza")).toBe("739 casos en la base Crianza, 12 casos con el filtro");
  });
});
