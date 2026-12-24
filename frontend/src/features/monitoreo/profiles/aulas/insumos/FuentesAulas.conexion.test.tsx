import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import type { MonitoreoAulasConfig, MonitoreoState } from "../../../../../api/monitoreo";
import type { ContextoDeInsumos } from "./contextoDeInsumos";

// El panel real necesita el router y un clic para llegar a guardar. Lo que se prueba aquí es lo que FuentesAulas le
// pasa: que el estado que devuelve una conexión llegue a la página por `onEstado`.
const recibidos: Array<Record<string, unknown>> = [];
vi.mock("../../../fuentes/PanelConectarFuente", () => ({
  PanelConectarFuente: (props: Record<string, unknown>) => {
    recibidos.push(props);
    return null;
  },
}));

const { FuentesAulas } = await import("./FuentesAulas");

describe("FuentesAulas, conexión de fuentes", () => {
  it("entrega a la página el estado que devuelve \"Conectar fuente\"", () => {
    const onEstado = vi.fn();
    const contexto: ContextoDeInsumos = {
      config: null as unknown as MonitoreoAulasConfig,
      fuentes: [],
      ocupado: false,
      importarPlan: () => {},
      operaciones: null,
      onEstado,
    };
    renderToStaticMarkup(<FuentesAulas dashboard={null} cargando={false} contexto={contexto} />);

    const props = recibidos.at(-1);
    expect(props).toMatchObject({ familia: "aulas_universitarias", papelInicial: "respuestas" });
    const estado = { sources: [] } as unknown as MonitoreoState;
    (props?.onStateChange as (state: MonitoreoState) => void)(estado);
    expect(onEstado).toHaveBeenCalledWith(estado);
  });
});
