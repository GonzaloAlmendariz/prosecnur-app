import { describe, expect, test } from "vitest";
import { MANIFIESTO_NAVEGACION } from "./manifiesto";
import { buscarEnPaleta, casa } from "./paleta";
import { esDeOtroTipo, patronesDeSinonimos } from "./sinonimos";

describe("paleta de comandos (L30)", () => {
  test("busca sobre el manifiesto entero: sin consulta ofrece vistas", () => {
    expect(MANIFIESTO_NAVEGACION.length).toBeGreaterThan(50);
    expect(buscarEnPaleta(MANIFIESTO_NAVEGACION, "", 5)).toHaveLength(5);
  });

  test("ignora tildes y mayúsculas, y cada resultado dice de dónde cuelga", () => {
    const r = buscarEnPaleta(MANIFIESTO_NAVEGACION, "VALIDACION");
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].label.toLowerCase()).toContain("validaci");
    expect(r.every((x) => x.href.startsWith("/"))).toBe(true);
  });

  test("varias palabras acotan por las migas: «titulares seleccion» llega a la pestaña de Hojas de ruta", () => {
    const r = buscarEnPaleta(MANIFIESTO_NAVEGACION, "titulares seleccion");
    expect(r[0].label).toBe("Titulares");
    expect(r[0].href).toContain("seccion=seleccion&pestana=titulares");
  });

  test("una consulta sin coincidencias devuelve vacío", () => {
    expect(buscarEnPaleta(MANIFIESTO_NAVEGACION, "zzzqqq")).toEqual([]);
  });
});

describe("buscador general", () => {
  const primeras = (q: string, familia?: string) => buscarEnPaleta(MANIFIESTO_NAVEGACION, q, 60)
    .filter((r) => !esDeOtroTipo(r.clave, familia)).slice(0, 6).map((r) => r.clave);

  test.each([
    ["kobo", "monitoreo/telefonico/insumos"], ["excel", "procesamiento/analitica/entrega"], ["word", "procesamiento/graficos/salida"],
    ["enumeradores", "monitoreo/telefonico/control/equipo"], ["limpieza", "procesamiento/validacion"],
    ["avanze", "monitoreo/telefonico/avance"], ["monitorio", "monitoreo"],
  ])("%s lleva a %s", (consulta, clave) => {
    expect(primeras(consulta, "telefonico")).toContain(clave);
  });

  test("recordatorio lleva a los envíos por correo", () => {
    expect(primeras("recordatorio", "acreditacion")).toContain("material-campo/correo/preparacion/calendario");
  });

  test("en un estudio telefónico, Avance no trae los otros tipos", () => {
    const claves = primeras("avance", "telefonico");
    expect(claves[0]).toBe("monitoreo/telefonico/avance");
    expect(claves.some((c) => /territorial|aulas|acreditacion/.test(c))).toBe(false);
    expect(esDeOtroTipo("monitoreo/territorial/avance", "")).toBe(false);
  });

  test("un texto corto no admite errores de tecleo", () => {
    expect(casa("base", "vase")).toBe(0);
    expect(casa("satisfaccon", "satisfacción general")).toBe(1);
  });

  test("todo sinónimo nombra una vista que existe", () => {
    const claves = MANIFIESTO_NAVEGACION.map((n) => n.clave);
    expect(patronesDeSinonimos().filter((p) => !claves.some((c) => p.test(c)))).toEqual([]);
  });
});
