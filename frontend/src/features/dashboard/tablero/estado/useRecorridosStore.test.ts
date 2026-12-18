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

  it("grupos del panel: los cinco primeros abiertos de partida; se conservan al cambiar de escena y reiniciar los vuelve a la partida", () => {
    const s = useRecorridosStore.getState();
    expect(useRecorridosStore.getState().gruposAbiertos).toEqual({ encuadre: true, composicion: true, texto: true, elementos: true, estado: true, movimiento: false, nota: false, forma: true, creditos: true, estilo: true, paleta: true, patron: true, revision: true });
    s.alternarGrupo("movimiento");
    s.alternarGrupo("encuadre", false);
    expect(useRecorridosStore.getState().gruposAbiertos).toMatchObject({ movimiento: true, encuadre: false });
    const antes = useRecorridosStore.getState().gruposAbiertos;
    s.alternarGrupo("movimiento", true);
    expect(useRecorridosStore.getState().gruposAbiertos).toBe(antes);
    s.reiniciar();
    expect(useRecorridosStore.getState().gruposAbiertos.movimiento).toBe(false);
  });

  it("lo elegido en el escenario, el borrador, el pedido de vista general y el titular que no cabe", () => {
    const s = useRecorridosStore.getState();
    s.elegirEnEscena({ paso: "s1", tipo: "bloque", clave: "u~b1" });
    const antes = useRecorridosStore.getState();
    s.elegirEnEscena({ paso: "s1", tipo: "bloque", clave: "u~b1" });
    expect(useRecorridosStore.getState()).toBe(antes);
    s.escribirBorrador({ paso: "s1", campo: "titular", texto: "Hola" });
    s.pedirVistaGeneral({ paso: "s1", bloque: "b5" });
    s.marcarTitularLargo("s1", true);
    expect(useRecorridosStore.getState()).toMatchObject({ borrador: { texto: "Hola" }, pedidoDeVistaGeneral: { bloque: "b5" }, titularLargo: "s1" });
    s.marcarTitularLargo("s2", false);
    expect(useRecorridosStore.getState().titularLargo).toBe("s1");
    s.marcarTitularLargo("s1", false);
    expect(useRecorridosStore.getState().titularLargo).toBeNull();
    s.reiniciar();
    expect(useRecorridosStore.getState()).toMatchObject({ eleccion: null, borrador: null, pedidoDeVistaGeneral: null });
  });
});
