import { beforeEach, describe, expect, it } from "vitest";

import { useToasterStore } from "../../../../components/toasterStore";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { borrarSeleccion, quitarPagina } from "./accionesDelEditor";

const t0 = tableroDePrueba();

beforeEach(() => {
  useToasterStore.getState().limpiar();
  useTableroStore.setState({ documento: t0, guardado: t0, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
});

describe("borrar un bloque desde Diseño avisa qué pasó con las escenas", () => {
  it("el aviso de borrar suma, como detalle, cuántas escenas lo mostraban y qué se hizo con ellas", () => {
    useSeleccionStore.getState().seleccionar("b_cifras");
    borrarSeleccion("p_panorama");
    const [aviso] = useToasterStore.getState().toasts;
    expect(aviso.mensaje).toBe("Bloque borrado");
    expect(aviso.detalle).toBe("3 escenas de los recorridos mostraban este bloque: 2 se recompusieron y 1 se borró porque quedó sin gráficos.");
    expect(aviso.accion?.label).toBe("Deshacer");
    // Con detalle el aviso se queda lo bastante para leerlo.
    expect(aviso.duracion).toBeGreaterThan(4000);
  });

  it("un bloque que ninguna escena usa se borra con el aviso de siempre, sin detalle", () => {
    useSeleccionStore.getState().seleccionar("b_legitimidad");
    borrarSeleccion(t0.paginas.find((p) => p.bloques.some((b) => b.id === "b_legitimidad"))!.id);
    const [aviso] = useToasterStore.getState().toasts;
    expect(aviso.mensaje).toBe("Bloque borrado");
    expect(aviso.detalle).toBeUndefined();
  });

  it("Deshacer devuelve el bloque y las escenas como estaban", () => {
    useSeleccionStore.getState().seleccionar("b_cifras");
    borrarSeleccion("p_panorama");
    useToasterStore.getState().toasts[0].accion?.onSelect();
    expect(useTableroStore.getState().documento).toEqual(t0);
  });
});

describe("borrar una página desde Diseño avisa cuántas escenas se borraron", () => {
  const cuantas = (t: typeof t0, pagina: string) => t.recorridos.reduce((n, r) => n + r.pasos.filter((p) => p.pagina === pagina).length, 0);

  it("el aviso dice cuántas escenas de los recorridos mostraban la página y que se borraron", () => {
    const n = cuantas(t0, "p_panorama");
    expect(n).toBeGreaterThan(1);
    quitarPagina("p_panorama");
    const [aviso] = useToasterStore.getState().toasts;
    expect(aviso.detalle).toBe(`${n} escenas de los recorridos mostraban esta página y se borraron.`);
    expect(aviso.duracion).toBeGreaterThan(4000);
    expect(cuantas(useTableroStore.getState().documento!, "p_panorama")).toBe(0);
  });

  it("una página que ninguna escena muestra se borra sin detalle", () => {
    const sola = { ...t0, recorridos: t0.recorridos.map((r) => ({ ...r, pasos: r.pasos.filter((p) => p.pagina !== "p_panorama") })) };
    useTableroStore.setState({ documento: sola, guardado: sola });
    quitarPagina("p_panorama");
    expect(useToasterStore.getState().toasts[0].detalle).toBeUndefined();
  });

  it("Deshacer devuelve la página y todas sus escenas en un solo paso", () => {
    quitarPagina("p_panorama");
    useToasterStore.getState().toasts[0].accion?.onSelect();
    expect(useTableroStore.getState().documento).toEqual(t0);
  });
});
