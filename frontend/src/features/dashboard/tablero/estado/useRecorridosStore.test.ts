import { beforeEach, describe, expect, it } from "vitest";

import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { laminaElegida, recorridoElegido, useRecorridosStore } from "./useRecorridosStore";

const t = tableroDePrueba();

describe("qué recorrido y qué lámina se abren", () => {
  it("la dirección normaliza los ids (guion bajo a guion): se encuentra igual", () => {
    expect(recorridoElegido(t, "r-gerencia")).toEqual({ recorrido: t.recorridos[0], retirado: false });
  });

  it("un recorrido que ya no existe abre el primero y lo dice", () => {
    expect(recorridoElegido(t, "r-otro")).toEqual({ recorrido: t.recorridos[0], retirado: true });
    expect(recorridoElegido({ recorridos: [] }, "r-otro")).toEqual({ recorrido: null, retirado: false });
  });

  it("la lámina es la de foco, si no la última vista, si no la primera", () => {
    const r = t.recorridos[0];
    expect(laminaElegida(r, "e-comparacion-filtros", "e_uno_texto")?.id).toBe("e_comparacion_filtros");
    expect(laminaElegida(r, "e-borrada", "e_uno_texto")?.id).toBe("e_uno_texto");
    expect(laminaElegida(r, null, null)?.id).toBe("e_portada");
    expect(laminaElegida({ ...r, pasos: [] }, null, null)).toBeNull();
    expect(laminaElegida({ ...r, pasos: [pasoNuevo("solo", "portada")] }, "x", "y")?.id).toBe("solo");
  });
});

describe("estado efímero de Recorridos", () => {
  beforeEach(() => useRecorridosStore.getState().reiniciar());

  it("recuerda la última lámina por recorrido y no reescribe si no cambia", () => {
    const s = useRecorridosStore.getState();
    s.recordarLamina("r1", "s1");
    const antes = useRecorridosStore.getState().ultimaLamina;
    s.recordarLamina("r1", "s1");
    expect(useRecorridosStore.getState().ultimaLamina).toBe(antes);
    s.recordarLamina("r2", "s9");
    expect(useRecorridosStore.getState().ultimaLamina).toEqual({ r1: "s1", r2: "s9" });
  });

  it("el modo de la galería y la espera de cifras; reiniciar los vacía", () => {
    const s = useRecorridosStore.getState();
    s.elegirModoGaleria("nueva");
    s.ponerCalculando(true);
    expect(useRecorridosStore.getState()).toMatchObject({ modoGaleria: "nueva", calculando: true });
    s.reiniciar();
    expect(useRecorridosStore.getState()).toMatchObject({ modoGaleria: "cambiar", calculando: false, ultimaLamina: {} });
  });
});
