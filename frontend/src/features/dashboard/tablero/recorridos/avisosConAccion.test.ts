/**
 * Un aviso con acción dura lo bastante para leerlo y pulsarla (punto 5 de la revisión): borrar una escena ofrece
 * "Deshacer" durante 9 segundos, no los 4 del kit para un aviso informativo.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { useToasterStore } from "../../../../components/toasterStore";
import { RECORRIDO_DEL_ARMADO, TABLERO_DEL_ARMADO } from "../arnes/armadoDelArnes";
import { DURACION_CON_ACCION } from "../estado/avisos";
import { useTableroStore } from "../estado/useTableroStore";
import type { Tablero } from "../modelo/tipos";
import { quitarEscena } from "./accionesDeEscenas";

const DOC: Tablero = { ...TABLERO_DEL_ARMADO, recorridos: [RECORRIDO_DEL_ARMADO] };

beforeEach(() => {
  useTableroStore.setState({ documento: DOC, guardado: DOC, carga: "listo", estadoDeGuardado: "guardado" });
  useToasterStore.getState().limpiar();
});
afterEach(() => useToasterStore.getState().limpiar());

describe("avisos con acción en Recorridos", () => {
  it("borrar una escena avisa con Deshacer durante al menos 8 segundos", () => {
    const paso = DOC.recorridos[0].pasos[1];
    quitarEscena(DOC.recorridos[0].id, paso.id, 2);
    const aviso = useToasterStore.getState().toasts[0];
    expect(aviso?.accion?.label).toBe("Deshacer");
    expect(aviso?.duracion).toBe(DURACION_CON_ACCION);
    expect(DURACION_CON_ACCION).toBeGreaterThanOrEqual(8000);
  });
});
