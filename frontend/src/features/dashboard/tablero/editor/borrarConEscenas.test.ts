import { beforeEach, describe, expect, it } from "vitest";

import { useToasterStore } from "../../../../components/toasterStore";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { borrarSeleccion } from "./accionesDelEditor";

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
