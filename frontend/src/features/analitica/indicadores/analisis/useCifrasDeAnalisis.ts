// Pide al motor las cifras que necesita un análisis (`POST /api/indicadores/
// resumen`, con `cruce` cuando van por grupo), una vez por pedido: lo ya leído
// queda en el store hasta la próxima lectura del documento. Cuatro a la vez, y
// un pedido en camino no se repite.

import { useEffect, useMemo, useRef } from "react";

import { apiIndicadoresResumen, mensajeDeError, type ResumenDeIndicador } from "../../../../api/indicadores";
import { useIndicadoresStore } from "../store";
import { claveDePedido, type BuscarCifra, type PedidoDeCifra } from "./modeloDeAnalisis";

const EN_PARALELO = 4;

// Pedidos en camino, por base y clave: un pedido no se repite mientras espera, aunque el análisis se redibuje.
const enCamino = new Set<string>();
const cola: { base: string; clave: string; pedido: PedidoDeCifra }[] = [];
let trabajando = 0;

function siguiente() {
  while (trabajando < EN_PARALELO && cola.length) {
    const t = cola.shift();
    if (!t) return;
    trabajando += 1;
    apiIndicadoresResumen({ base: t.base, indicador: t.pedido.indicador, cruce: t.pedido.cruce, distribucion: t.pedido.distribucion })
      .then((resumen) => useIndicadoresStore.getState().cifraDeAnalisisLeida(t.base, t.clave, { fase: "lista", resumen }))
      .catch((e: unknown) => useIndicadoresStore.getState().cifraDeAnalisisLeida(t.base, t.clave, { fase: "error", mensaje: mensajeDeError(e) }))
      .finally(() => {
        enCamino.delete(`${t.base}|${t.clave}`);
        trabajando -= 1;
        siguiente();
      });
  }
}

export type CifrasDeAnalisis = {
  buscar: BuscarCifra;
  /** Algún pedido sigue en camino. */
  cargando: boolean;
  /** Errores del motor, ya redactados, sin repetir. */
  errores: string[];
};

export function useCifrasDeAnalisis(base: string | null, pedidos: readonly PedidoDeCifra[]): CifrasDeAnalisis {
  const cifras = useIndicadoresStore((s) => s.cifrasDeAnalisis);
  const claves = useMemo(() => pedidos.map(claveDePedido), [pedidos]);
  const faltan = claves.filter((k) => !cifras[k]).join("|");
  // Los pedidos de este render; el efecto corre solo cuando hay algo nuevo que pedir (`faltan`).
  const actuales = useRef(pedidos);
  actuales.current = pedidos;

  useEffect(() => {
    if (!base || !faltan) return;
    const st = useIndicadoresStore.getState();
    for (const p of actuales.current) {
      const clave = claveDePedido(p);
      if (st.cifrasDeAnalisis[clave] || enCamino.has(`${base}|${clave}`)) continue;
      enCamino.add(`${base}|${clave}`);
      cola.push({ base, clave, pedido: p });
    }
    siguiente();
  }, [base, faltan]);

  return useMemo(() => {
    const buscar: BuscarCifra = (p) => {
      const c = cifras[claveDePedido(p)];
      return c?.fase === "lista" ? (c.resumen as ResumenDeIndicador) : null;
    };
    const leidas = claves.map((k) => cifras[k]);
    return {
      buscar,
      cargando: leidas.some((c) => !c || c.fase === "cargando"),
      errores: [...new Set(leidas.flatMap((c) => (c?.fase === "error" ? [c.mensaje] : [])))],
    };
  }, [cifras, claves]);
}
