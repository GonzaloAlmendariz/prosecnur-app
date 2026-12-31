// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import { useBandejaEntregables } from "../../components/entregables/bandejaStore";
import { crearSeguimiento, seguirTareas, TAREA_LARGA_MS } from "./tareasLargas";

afterEach(() => { vi.useRealTimers(); useBandejaEntregables.getState().vaciar(); });

function montar() {
  let ahora = 0;
  const alTerminar = vi.fn();
  const avances: (number | null)[] = [];
  return { alTerminar, avances, pasar: (ms: number) => { ahora += ms; }, s: crearSeguimiento(alTerminar, (v) => avances.push(v), () => ahora) };
}

describe("aviso al terminar una tarea larga", () => {
  test("dice la tarea y vuelve a la vista desde la que se pidió, sin el panel que tenía encima", () => {
    window.history.replaceState(null, "", "/graficos?pestana=salida&panel=paleta");
    const { s, alTerminar, pasar, avances } = montar();
    s.avanza("a", "Informe en PowerPoint", 40);
    window.history.replaceState(null, "", "/monitoreo");
    pasar(TAREA_LARGA_MS);
    s.termina("a", true);
    expect(alTerminar).toHaveBeenCalledWith({ tarea: "Terminado: Informe en PowerPoint", ruta: "/graficos?pestana=salida" });
    expect(avances).toEqual([0.4, null]);
  });

  test("una tarea corta o cancelada no avisa, y un fallo sí", () => {
    const { s, alTerminar, pasar } = montar();
    s.avanza("corta", "Frecuencias", null);
    s.termina("corta", true);
    s.avanza("cancelada", "Frecuencias", null);
    s.avanza("fallida", "Frecuencias", null);
    pasar(TAREA_LARGA_MS);
    s.termina("cancelada", null);
    expect(alTerminar).not.toHaveBeenCalled();
    s.termina("fallida", false);
    expect(alTerminar.mock.calls[0]?.[0].tarea).toBe("No terminó: Frecuencias");
  });

  test("sigue los archivos que se generan en la bandeja", () => {
    const { s, alTerminar } = montar();
    const soltar = seguirTareas(s);
    const bandeja = useBandejaEntregables.getState();
    bandeja.registrar({ id: "g1", modulo: null, inicio: -TAREA_LARGA_MS, estado: { fase: "en_curso", titulo: "Cruces" } });
    bandeja.actualizar("g1", { fase: "lista", titulo: "Cruces", archivos: [] });
    bandeja.actualizar("g1", { fase: "lista", titulo: "Cruces", archivos: [], rutaDescargada: "x" });
    expect(alTerminar).toHaveBeenCalledTimes(1);
    soltar();
  });
});
