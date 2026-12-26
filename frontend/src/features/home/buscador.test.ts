// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import { nodoPorClave } from "../../lib/navegacion/manifiesto";
import { accionesDeLaVista, recordarVista, vistasRecientes } from "./buscadorAcciones";
import { buscarPreguntas, hrefDelCaso, pareceCodigo } from "./buscadorDatos";

afterEach(() => { document.body.innerHTML = ""; vi.useRealTimers(); });

describe("buscador general", () => {
  test("ofrece los botones de la pantalla, no los de una fila, los deshabilitados ni los que borran", () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<main>
      <button class="pulso-button pulso-button--primary">Generar Excel</button>
      <button class="pulso-button pulso-button--danger">Eliminar todo</button>
      <button class="pulso-button pulso-button--secondary">Edad (años)</button>
      <button class="pulso-button pulso-button--primary" disabled>Publicar ahora</button>
      <table><tr><td><button class="pulso-button">Abrir ficha</button></td></tr></table>
    </main>`;
    document.querySelectorAll("button").forEach((b) => { b.getClientRects = () => [{}] as unknown as DOMRectList; });
    const acciones = accionesDeLaVista();
    expect(acciones.map((a) => a.label)).toEqual(["Generar Excel"]);
    const pulsado = vi.fn();
    const boton = document.querySelector("button")!;
    boton.addEventListener("click", pulsado);
    acciones[0]!.ejecutar();
    vi.runAllTimers();
    expect(pulsado).toHaveBeenCalledTimes(1);
    acciones[0]!.ejecutar();
    boton.remove();
    vi.runAllTimers();
    expect(pulsado).toHaveBeenCalledTimes(1);
  });

  test("las recientes van de la última a la primera, sin repetir", () => {
    const datos = new Map<string, string>();
    const almacen = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } };
    const href = (c: string) => nodoPorClave(c)!.href;
    for (const c of ["monitoreo/telefonico/avance", "procesamiento/analitica/frecuencias", "monitoreo/telefonico/avance"]) recordarVista(href(c), almacen);
    expect(vistasRecientes(almacen).map((n) => n.clave)).toEqual(["monitoreo/telefonico/avance", "procesamiento/analitica/frecuencias"]);
  });

  test("una pregunta se halla por su texto, con un error de tecleo, o por su código", () => {
    const p = [{ formId: "f1", formulario: "E", codigo: "p01", texto: "¿Qué tan satisfecho está?" }, { formId: "f1", formulario: "E", codigo: "edad", texto: "Edad" }];
    expect(buscarPreguntas(p, "satisfceho").map((h) => h.href)).toEqual([expect.stringContaining("form_id=f1&foco=p01")]);
    expect(buscarPreguntas(p, "p01")).toHaveLength(1);
    expect(buscarPreguntas(p, "ingreso")).toHaveLength(0);
  });

  test("un caso abre donde ese tipo de estudio lo muestra", () => {
    const caso = { codigo: "U-1", respuesta: "88", fecha: "2026-06-23", responsable: "P108" };
    expect(hrefDelCaso("telefonico", caso)).toMatch(/pestana=respuestas&foco=U-1$/);
    expect(hrefDelCaso("territorial", caso)).toMatch(/pestana=recorrido&foco=P108%3A2026-06-23$/);
    expect(hrefDelCaso("territorial", { ...caso, responsable: "" })).toBeNull();
    expect(hrefDelCaso("aulas_universitarias", caso)).toBeNull();
    expect([pareceCodigo("U-0012"), pareceCodigo("avance"), pareceCodigo("p1 edad")]).toEqual([true, false, false]);
  });
});
