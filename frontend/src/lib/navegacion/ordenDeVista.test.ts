import { describe, expect, test } from "vitest";
import { direccionDelCambio, sentidoEnOrdenes } from "./ordenDeVista";

const v = (url: string) => {
  const [pathname, query = ""] = url.split("?");
  return { pathname, search: query ? `?${query}` : "" };
};
const cambio = (antes: string, despues: string) => direccionDelCambio(v(antes), v(despues));

describe("dirección de un cambio de vista (orden declarado en modules.ts)", () => {
  test("sección adelante y atrás en Monitoreo territorial", () => {
    expect(cambio("/monitoreo?modo=territorial&seccion=insumos", "/monitoreo?modo=territorial&seccion=control"))
      .toEqual({ eje: "seccion", sentido: "adelante" });
    expect(cambio("/monitoreo?modo=territorial&seccion=avance", "/monitoreo?modo=territorial&seccion=modelo"))
      .toEqual({ eje: "seccion", sentido: "atras" });
  });

  test("si cambian sección y pestaña a la vez, el eje es la sección", () => {
    expect(cambio("/monitoreo?modo=territorial&seccion=control&pestana=equipo", "/monitoreo?modo=territorial&seccion=avance&pestana=resumen"))
      .toEqual({ eje: "seccion", sentido: "adelante" });
  });

  test("pestaña adelante y atrás, en Monitoreo y en Procesamiento", () => {
    expect(cambio("/monitoreo?modo=territorial&seccion=control&pestana=bandeja", "/monitoreo?modo=territorial&seccion=control&pestana=equipo"))
      .toEqual({ eje: "pestana", sentido: "adelante" });
    expect(cambio("/monitoreo?modo=territorial&seccion=control&pestana=equipo", "/monitoreo?modo=territorial&seccion=control&pestana=senales"))
      .toEqual({ eje: "pestana", sentido: "atras" });
    // En Procesamiento la sección la nombra la ruta.
    expect(cambio("/validacion?pestana=explorar", "/validacion?pestana=hallazgos")).toEqual({ eje: "pestana", sentido: "adelante" });
    expect(cambio("/validacion?pestana=cierre", "/validacion?pestana=reglas")).toEqual({ eje: "pestana", sentido: "atras" });
  });

  test("una clave fuera del orden declarado no tiene dirección", () => {
    // `fuentes` es una sección vieja de Monitoreo que se lee como alias.
    expect(cambio("/monitoreo?modo=territorial&seccion=fuentes", "/monitoreo?modo=territorial&seccion=avance"))
      .toEqual({ eje: "seccion", sentido: null });
    expect(cambio("/validacion?pestana=explorar", "/validacion?pestana=no-existe")).toEqual({ eje: "pestana", sentido: null });
    // Un modo que el módulo no declara.
    expect(cambio("/monitoreo?modo=otro&seccion=insumos", "/monitoreo?modo=otro&seccion=avance")).toEqual({ eje: "seccion", sentido: null });
  });

  test("sin pestaña en la URL rige la primera de la sección (la de aterrizaje)", () => {
    // Carga: bases es la primera. Volver a ella omite `pestana`.
    expect(cambio("/carga?pestana=variables", "/carga")).toEqual({ eje: "pestana", sentido: "atras" });
    expect(cambio("/carga", "/carga?pestana=variables")).toEqual({ eje: "pestana", sentido: "adelante" });
    expect(cambio("/analitica?pestana=ponderacion", "/analitica")).toEqual({ eje: "pestana", sentido: "atras" });
    expect(cambio("/analitica", "/analitica?pestana=ponderacion")).toEqual({ eje: "pestana", sentido: "adelante" });
    expect(cambio("/validacion", "/validacion?pestana=hallazgos")).toEqual({ eje: "pestana", sentido: "adelante" });
    // Una pestaña que la sección no declara sigue sin dirección.
    expect(cambio("/carga", "/carga?pestana=no-existe")).toEqual({ eje: "pestana", sentido: null });
    // Monitoreo siempre escribe la sección; sin ella no se sabe cuál es la de aterrizaje (la decide el estudio).
    expect(cambio("/monitoreo?modo=territorial", "/monitoreo?modo=territorial&seccion=control"))
      .toEqual({ eje: "seccion", sentido: null });
    expect(cambio("/monitoreo?modo=territorial&seccion=control", "/monitoreo?modo=territorial"))
      .toEqual({ eje: "seccion", sentido: null });
  });

  test("si el modo cambió, no se comparan dos órdenes distintos", () => {
    expect(cambio("/monitoreo?modo=territorial&seccion=insumos", "/monitoreo?modo=aulas&seccion=avance"))
      .toEqual({ eje: "seccion", sentido: null });
  });

  test("sin modo en la URL, la dirección vale solo si todos los modos coinciden", () => {
    // Los cuatro modos de Monitoreo ordenan sus secciones igual.
    expect(cambio("/monitoreo?seccion=insumos", "/monitoreo?seccion=avance")).toEqual({ eje: "seccion", sentido: "adelante" });
    expect(sentidoEnOrdenes([["a", "b", "c"], ["a", "c"]], "a", "c")).toBe("adelante");
    expect(sentidoEnOrdenes([["a", "b", "c"], ["c", "a"]], "a", "c")).toBeNull();
    expect(sentidoEnOrdenes([["a", "b"], ["x"]], "b", "a")).toBe("atras");
    expect(sentidoEnOrdenes([["x"]], "a", "b")).toBeNull();
  });

  test("con alias de modo, se lee el modo canónico", () => {
    expect(cambio("/monitoreo?perfil=territorial&seccion=control&pestana=bandeja", "/monitoreo?perfil=territorial&seccion=control&pestana=equipo"))
      .toEqual({ eje: "pestana", sentido: "adelante" });
  });
});
