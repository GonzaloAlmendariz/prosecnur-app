// @vitest-environment happy-dom
/**
 * X11 (1): con varias bases, Formulario y Bases publicaban su readiness en
 * cuanto el estudio se hidrataba, sin esperar la estructura del formulario
 * (`GET /api/carga/instrumento/estructura?base=<madre>`). Mientras ese pedido
 * estaba en vuelo, Formulario decía "Esta base no tiene formulario" y Bases
 * nombraba los grupos repetidos con el identificador. Una lectura pendiente no
 * es una ausencia: la marca dice "false" y va la silueta.
 */
import { describe, expect, it } from "vitest";
import { EN_VUELO, Fallo, MADRE_E_HIJA, montar, prepararGrupo, type Ruta } from "./arnes";

prepararGrupo("lectura-estructura");

const ESTRUCTURA_CON_GRUPO = {
  secciones: [
    { name: "datos", label: "Datos generales", n_preguntas: 1 },
    { name: "miembros", label: "Miembros del hogar", n_preguntas: 1, is_repeat: true },
  ],
  preguntas: [
    { name: "edad", label: "Edad", type: "integer", seccion: "datos" },
    { name: "nombre", label: "Nombre", type: "text", seccion: "miembros" },
  ],
};

const estructura = (cuerpo: unknown): Ruta => ["GET", /^\/api\/carga\/instrumento\/estructura/, cuerpo];
const marca = () => document.querySelector("section[data-audit-ready]")?.getAttribute("data-audit-ready") ?? null;
const texto = () => document.body.textContent ?? "";

describe("Carga con varias bases espera la estructura del formulario", () => {
  it("Formulario: con la estructura en vuelo, marca false y sin el vacío", async () => {
    await montar({ ...MADRE_E_HIJA, pestana: "formulario", rutas: [estructura(EN_VUELO)] });
    expect(marca()).toBe("false");
    expect(texto()).not.toContain("Esta base no tiene formulario");
    expect(texto()).not.toContain("Sin secciones");
  }, 30_000);

  it("Formulario: con la estructura leída, la marca y las secciones", async () => {
    await montar({ ...MADRE_E_HIJA, pestana: "formulario", rutas: [estructura(ESTRUCTURA_CON_GRUPO)] });
    expect(marca()).toBe("carga-formulario");
    expect(texto()).toContain("Datos generales");
  }, 30_000);

  it("Formulario: si la lectura falla, la lectura termina y va el vacío", async () => {
    await montar({ ...MADRE_E_HIJA, pestana: "formulario", rutas: [estructura(new Fallo("E_SIN_FORMULARIO", "Sin formulario"))] });
    expect(marca()).toBe("carga-formulario");
    expect(texto()).toContain("Esta base no tiene formulario");
  }, 30_000);

  it("Bases: con la estructura en vuelo, marca false", async () => {
    await montar({ ...MADRE_E_HIJA, pestana: "bases", rutas: [estructura(EN_VUELO)] });
    expect(marca()).toBe("false");
  }, 30_000);

  it("Bases: con la estructura leída, la marca y la etiqueta del grupo repetido", async () => {
    await montar({ ...MADRE_E_HIJA, pestana: "bases", rutas: [estructura(ESTRUCTURA_CON_GRUPO)] });
    expect(marca()).toBe("carga-bases");
    expect(texto()).toContain("Miembros del hogar");
  }, 30_000);
});
