/**
 * Arnés de "responder en vivo" (solo desarrollo): monta Presentar como lo monta la sección Recorridos de la app, con la
 * fuente de escenas real (`useFuenteDeEscenasEnVivo`, su capacidad en vivo y el store del tablero), sin backend: el
 * resolver sintético de `vivoDelArnes.ts` contesta desde microdatos con la forma real del motor.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/vivo.html`. Dirección: `?escena=3` (desde qué escena,
 * desde 1) y `?demora=160` (milisegundos de cada respuesta). `window.__arnesVivo` da los pedidos que recibió el
 * resolver y el documento del store (para ver que responder en vivo no lo toca).
 */

import { StrictMode, useCallback, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../../../app/tokens.css";
import "../../../../app/tokens-datos.css";
import "../../../../app/movimiento.css";
import "../../../../app/tipografia.css";
import "../bloques/bloques.css";
import "../bloques/animacion/animacion.css";
import "../lector/publicado/tema.css";
import "../vista/laminas.css";
import "./arnes.css";
import type { PedidoResolver } from "../../../../api/dashboardTablero";
import { categoriasDeLaFuente } from "../estado/categoriasDeLaFuente";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { useTableroStore } from "../estado/useTableroStore";
import { pasoPropuesto, pasoVigente, useVivoStore } from "../estado/useVivoStore";
import { rotuloPropioDelFiltro } from "../modelo/bases";
import type { Tablero } from "../modelo/tipos";
import { Presentacion } from "../vista/Presentacion";
import { CASOS, FICHA_VIVA, FUENTE_VIVA, PEDIDOS, TABLERO_VIVO, crearResolverDelArnes } from "./vivoDelArnes";

declare global {
  interface Window {
    __arnesVivo?: { pedidos: () => PedidoResolver[]; documento: () => Tablero | null; estadoDeGuardado: () => string; vivo: () => unknown };
  }
}

const q = new URLSearchParams(window.location.search);
const desde = Math.max(0, (Number(q.get("escena")) || 1) - 1);
const demora = Math.max(0, Number(q.get("demora") ?? 160));

// El tablero abierto, como lo deja la app al cargar: el documento es el guardado y la fuente trae las preguntas.
useTableroStore.setState({ carga: "listo", documento: TABLERO_VIVO, guardado: TABLERO_VIVO, fuente: FUENTE_VIVA, cargaDeFuente: "listo", estadoDeGuardado: "guardado" });
const resolver = crearResolverDelArnes(() => TABLERO_VIVO, demora);

window.__arnesVivo = {
  pedidos: () => [...PEDIDOS],
  documento: () => useTableroStore.getState().documento,
  estadoDeGuardado: () => useTableroStore.getState().estadoDeGuardado,
  vivo: () => {
    const s = useVivoStore.getState();
    return { escena: s.escena, paso: pasoVigente(s), propuesto: pasoPropuesto(s), hilos: s.hilos, mensaje: s.mensaje };
  },
};

const estudio = { casos: CASOS, ambito: "6 distritos", periodo: "Del 3 de marzo al 20 de abril de 2026" };

function ArnesVivo() {
  const documento = useTableroStore((s) => s.documento) ?? TABLERO_VIVO;
  const guardado = useTableroStore((s) => s.guardado);
  const fuente = useTableroStore((s) => s.fuente);
  const recorrido = documento.recorridos[0] ?? null;
  const categorias = useMemo(() => categoriasDeLaFuente(fuente), [fuente]);
  const enunciados = useMemo(() => Object.fromEntries((fuente?.variables ?? []).map((v) => [v.variable, v.etiqueta])), [fuente]);
  const rotulo = useCallback((v: string) => rotuloPropioDelFiltro(documento, v) ?? v, [documento]);
  const escenas = useFuenteDeEscenasEnVivo({ tablero: documento, guardado, recorrido, estudio, ficha: FICHA_VIVA, rotulo, activa: null, categorias, enunciados, resolver });
  const [abierta, setAbierta] = useState(true);
  if (!recorrido || !escenas) return null;
  return abierta ? (
    <Presentacion
      recorrido={recorrido}
      desde={desde}
      movimientoReducido={false}
      escenas={escenas}
      alSalir={() => setAbierta(false)}
      notaDe={(i) => recorrido.pasos[i]?.nota ?? ""}
      alExplorar={() => undefined}
    />
  ) : (
    <button type="button" onClick={() => setAbierta(true)}>
      Presentar
    </button>
  );
}

const raiz = document.getElementById("arnes");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <ArnesVivo />
    </StrictMode>,
  );
}
