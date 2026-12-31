// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { FilaTerritorio } from "../../../api/catalogoUbigeo";
import { listasDeEntrada } from "../banco/modeloBanco";
import { indiceLugares, sugerirUbigeo } from "./modeloLugar";
import { nombreDelLugar } from "./nombreDelLugar";
import { DISTRITOS_CON_TILDE, PROVINCIAS_CON_TILDE } from "./nombresConTilde";

// El catálogo real del motor, no una muestra: la lista de nombres se comprueba entera contra él.
const CATALOGO: FilaTerritorio[] = gunzipSync(readFileSync(resolve(__dirname, "../../../../../api/inst/catalogos/ubigeo_peru.csv.gz")))
  .toString("utf8").trim().split("\n").slice(1)
  .map((l) => { const [ubigeo, departamento, provincia, distrito] = l.replace(/"/g, "").trim().split(","); return { ubigeo, departamento, provincia, distrito }; });

const comoElCatalogo = (s: string) => s.normalize("NFD").replace(/\u0301/g, "").normalize("NFC").toUpperCase();

describe("el nombre de un lugar con sus tildes", () => {
  it("cada nombre con tilde, sin ella, es el del catálogo para su ubigeo", () => {
    const provincias = new Map(CATALOGO.map((f) => [f.ubigeo.slice(0, 4), f.provincia]));
    const distritos = new Map(CATALOGO.map((f) => [f.ubigeo, f.distrito]));
    for (const [u, n] of Object.entries(PROVINCIAS_CON_TILDE)) expect([u, comoElCatalogo(n)]).toEqual([u, provincias.get(u)]);
    for (const [u, n] of Object.entries(DISTRITOS_CON_TILDE)) expect([u, comoElCatalogo(n)]).toEqual([u, distritos.get(u)]);
  });

  it("las listas del banco llevan las tildes y conservan los códigos", () => {
    const [departamentos, provincias, distritos] = listasDeEntrada("cascada_territorio", { territorio: CATALOGO, paises: null })!;
    const texto = (l: typeof provincias, c: string) => l!.opciones.find((o) => o.codigo === c)?.etiqueta;
    expect(["0402", "0403", "0103", "0204", "0106"].map((c) => texto(provincias, c))).toEqual(["Camaná", "Caravelí", "Bongará", "Asunción", "Rodríguez de Mendoza"]);
    expect(["060106", "130205", "150123", "220601"].map((c) => texto(distritos, c))).toEqual(["Jesús", "Paiján", "Pachacámac", "Juanjuí"]);
    expect(texto(departamentos, "10")).toBe("Huánuco");
    expect(distritos!.opciones.map((o) => o.codigo)).toEqual(CATALOGO.map((f) => f.ubigeo));
  });

  it("distingue dos lugares del mismo nombre por su ubigeo y no usa el nombre de otro lugar", () => {
    const [todos] = listasDeEntrada("distrito_peru", { territorio: CATALOGO, paises: null })!;
    expect(todos!.opciones.find((o) => o.codigo === "120206")?.etiqueta.toLowerCase()).toBe("comas (concepción, junín)");
    expect(nombreDelLugar("Otro Nombre", "0402")).toBe("Otro Nombre");
  });

  it("el cruce por nombre sigue igual con tilde o sin ella", () => {
    const indice = indiceLugares(CATALOGO);
    expect(indice.nombre.get("0403")).toBe("Caravelí");
    expect(sugerirUbigeo("Caraveli", "provincia", indice)).toBe("0403");
    expect(sugerirUbigeo("Caravelí", "provincia", indice)).toBe("0403");
  });
});
