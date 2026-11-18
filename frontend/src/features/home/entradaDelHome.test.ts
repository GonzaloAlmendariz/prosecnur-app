import { beforeEach, describe, expect, test } from "vitest";
import {
  cifraCambio,
  consultarEntrada,
  identidadDelProyecto,
  olvidarEntradasDelHome,
  registrarCifra,
  registrarEntrada,
} from "./entradaDelHome";
import { claveDeCifra, partirFraccion } from "./cifraPrincipal";

beforeEach(() => olvidarEntradasDelHome());

describe("entrada del Home", () => {
  test("la primera vez se presenta y al volver no", () => {
    expect(consultarEntrada("/p/a.pulso")).toBe("primera");
    // Consultar no registra: el render puede repetirlo.
    expect(consultarEntrada("/p/a.pulso")).toBe("primera");
    registrarEntrada("/p/a.pulso");
    expect(consultarEntrada("/p/a.pulso")).toBe("vuelta");
  });

  test("cada proyecto se presenta una vez", () => {
    registrarEntrada("/p/a.pulso");
    expect(consultarEntrada("/p/b.pulso")).toBe("primera");
  });

  test("la identidad es el archivo del proyecto y, sin él, su nombre", () => {
    expect(identidadDelProyecto({ project_file: "/p/a.pulso", name: "A" })).toBe("/p/a.pulso");
    expect(identidadDelProyecto({ project_file: "", name: "A" })).toBe("A");
  });
});

describe("última cifra mostrada por tarjeta", () => {
  const clave = claveDeCifra("/p/a.pulso", "monitoreo", "valor");

  test("la primera vez no pulsa", () => {
    expect(cifraCambio(clave, "62 %")).toBe(false);
  });

  test("con la misma cifra no pulsa", () => {
    registrarCifra(clave, "62 %");
    expect(cifraCambio(clave, "62 %")).toBe(false);
  });

  test("con otra cifra pulsa, y una sola vez", () => {
    registrarCifra(clave, "62 %");
    expect(cifraCambio(clave, "64 %")).toBe(true);
    registrarCifra(clave, "64 %");
    expect(cifraCambio(clave, "64 %")).toBe(false);
  });

  test("las tarjetas no comparten memoria", () => {
    registrarCifra(clave, "62 %");
    expect(cifraCambio(claveDeCifra("/p/a.pulso", "calc-muestra", "valor"), "800")).toBe(false);
  });
});

describe("cifra en fracción", () => {
  test("cuenta las hechas y deja quieto el total", () => {
    expect(partirFraccion("3/5")).toEqual({ hechas: 3, resto: "/5" });
    expect(partirFraccion("62 %")).toBeNull();
  });
});
