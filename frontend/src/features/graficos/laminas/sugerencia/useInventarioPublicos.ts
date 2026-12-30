// El tipo de cada pregunta del estudio (`apiGraficosInventario`) para el panel de la lámina. Se pide una vez por estudio
// y se comparte entre láminas; el selector de gráficos lleva el suyo, que se vacía al cerrarlo.

import { useEffect, useState } from "react";
import { apiGraficosInventario, type InventarioPublico } from "../../../../api/graficosInventario";
import type { GraficosReportScope } from "../../reportScope";

const VACIO: readonly InventarioPublico[] = [];
let guardado: { scope: GraficosReportScope; pedido: Promise<readonly InventarioPublico[]> } | null = null;
if (typeof window !== "undefined") {
  for (const e of ["pulso:session-changed", "pulso:active-base-changed"]) window.addEventListener(e, () => { guardado = null; });
}

function pedir(scope: GraficosReportScope): Promise<readonly InventarioPublico[]> {
  if (guardado?.scope !== scope) {
    const nuevo = { scope, pedido: apiGraficosInventario(scope).catch((e: unknown) => { if (guardado === nuevo) guardado = null; throw e; }) };
    guardado = nuevo;
  }
  return guardado!.pedido;
}

/** `null` mientras llega. Sin respuesta queda vacío: el panel no sugiere, pero todo lo demás funciona. */
export function useInventarioPublicos(activo: boolean, scope: GraficosReportScope): readonly InventarioPublico[] | null {
  const [datos, setDatos] = useState<readonly InventarioPublico[] | null>(null);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    pedir(scope).then((d) => { if (vivo) setDatos(d); }, () => { if (vivo) setDatos(VACIO); });
    return () => { vivo = false; };
  }, [activo, scope]);
  return datos;
}
