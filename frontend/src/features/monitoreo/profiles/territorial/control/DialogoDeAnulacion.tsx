import { useEffect, useId, useState } from "react";
import { Loader2, TriangleAlert } from "lucide-react";
import { CargaDeBloque } from "../../../../../components/CargaDeBloque";
import {
  apiMonitoreoTerritorialProductionAnnulmentApply,
  apiMonitoreoTerritorialProductionAnnulmentRevert,
  apiMonitoreoTerritorialProductionAnnulmentPreview,
  type MonitoreoState,
  type MonitoreoTerritorialPhase,
  type MonitoreoTerritorialProductionAnnulmentImpact,
} from "../../../../../api/client";
import type { PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { useModalPropio } from "../../../../../components/salidaDeModal";
import { cuerpoDelPedido, impactoEnFrases, textoDelBoton, type PedidoDeAnulacion } from "./anulacionModel";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import "./dialogo.css";
import { PulsoButton } from "../../../../../components/PulsoButton";

/** `panel=anular`: el diálogo es enlazable; el `foco` dice qué se anula. */
export const PANEL_ANULAR: PanelDeclarado = { id: "anular", label: "Anular", clase: "dialogo", requiereElemento: true };

type Paso =
  | { tipo: "calculando" }
  | { tipo: "listo"; impacto: MonitoreoTerritorialProductionAnnulmentImpact }
  | { tipo: "aplicando"; impacto: MonitoreoTerritorialProductionAnnulmentImpact }
  | { tipo: "error"; mensaje: string; impacto: MonitoreoTerritorialProductionAnnulmentImpact | null };

/**
 * P2 · Anular (territorial.md §3.6 y §3.8): diálogo modal con el impacto en
 * cifras con base, motivo obligatorio y el botón de peligro. Escape o
 * «Cancelar» cierran y devuelven el foco a quien lo abrió (lo hace el
 * `<dialog>` nativo). La anulación queda auditada y se puede revertir en
 * Control › Anulaciones.
 */
export function DialogoDeAnulacion({
  pedido,
  phase,
  panel,
  onCerrar,
  onAplicada,
}: {
  pedido: PedidoDeAnulacion;
  phase: MonitoreoTerritorialPhase;
  panel: { "data-pulso-panel": string };
  onCerrar: () => void;
  onAplicada: (state: MonitoreoState) => void;
}) {
  // Nace del control que lo abrió y sale con animación, como el diálogo del kit (W13). Nativo: el origen se escribe
  // después de showModal, que es cuando el dialog tiene caja.
  const modal = useModalPropio<HTMLDialogElement, HTMLDialogElement>({ forma: "dialogo", nativo: true });
  const dialogo = modal.raiz;
  const tituloId = useId();
  // El `close` llega en una tarea aparte: si la limpieza simulada de StrictMode cerró el dialog y el efecto ya lo volvió
  // a abrir, el evento no es un cierre de verdad. Un cierre real (Escape, botón, form method="dialog") lo deja cerrado.
  const alCerrarElNativo = () => {
    if (!dialogo.current?.open) onCerrar();
  };
  const [paso, setPaso] = useState<Paso>({ tipo: "calculando" });
  const [motivo, setMotivo] = useState("");

  useEffect(() => {
    const nodo = dialogo.current;
    if (nodo && !nodo.open && typeof nodo.showModal === "function") nodo.showModal();
    modal.seguirOrigen();
    return () => {
      if (nodo?.open) nodo.close();
    };
  }, []);

  // La vista previa depende de QUÉ se anula, no de la identidad del objeto: un
  // corte nuevo con el diálogo abierto no debe recalcularla.
  const clave = JSON.stringify(cuerpoDelPedido(pedido));
  useEffect(() => {
    let cancelado = false;
    setPaso({ tipo: "calculando" });
    apiMonitoreoTerritorialProductionAnnulmentPreview({ phase, ...(JSON.parse(clave) as ReturnType<typeof cuerpoDelPedido>) })
      .then((resultado) => {
        if (!cancelado) setPaso({ tipo: "listo", impacto: resultado.impact });
      })
      .catch((error: unknown) => {
        if (!cancelado) setPaso({ tipo: "error", mensaje: error instanceof Error ? error.message : String(error), impacto: null });
      });
    return () => {
      cancelado = true;
    };
  }, [clave, phase]);

  const impacto = paso.tipo === "calculando" ? null : paso.impacto;
  const { casos, lineas } = impactoEnFrases(impacto);
  const puedeAplicar = (paso.tipo === "listo" || (paso.tipo === "error" && paso.impacto != null)) && motivo.trim().length > 0;

  const aplicar = async () => {
    if (!impacto || !puedeAplicar) return;
    setPaso({ tipo: "aplicando", impacto });
    try {
      const resultado = await apiMonitoreoTerritorialProductionAnnulmentApply({ phase, ...cuerpoDelPedido(pedido), reason: motivo.trim() });
      onAplicada(resultado.state);
      onCerrar();
      avisarConDeshacer(pedido.alcance === "caso" ? `Anulado: ${pedido.rotulo}` : `Producción anulada: ${pedido.rotulo}`, async () => {
        const vuelta = await apiMonitoreoTerritorialProductionAnnulmentRevert({ id: resultado.annulment_id, phase, reason: "Deshecha al anular" });
        onAplicada(vuelta.state);
      });
    } catch (error) {
      setPaso({ tipo: "error", mensaje: error instanceof Error ? error.message : String(error), impacto });
    }
  };

  return (
    <dialog ref={dialogo} data-modal-propio="panel" className="mon-dlg" aria-labelledby={tituloId} onClose={alCerrarElNativo} {...panel}>
      <form method="dialog" className="mon-dlg-cuerpo" onSubmit={(event) => { event.preventDefault(); void aplicar(); }}>
        <header className="mon-dlg-cabecera">
          <TriangleAlert size={18} aria-hidden="true" />
          <h2 id={tituloId}>{pedido.alcance === "caso" ? "Anular un caso" : "Anular la producción"}</h2>
        </header>
        <p className="mon-dlg-sujeto">{pedido.rotulo}</p>

        <section className="mon-dlg-impacto" aria-label="Qué cambia">
          {paso.tipo === "calculando" ? (
            <CargaDeBloque label="Calculando qué cambia…" />
          ) : lineas.length ? (
            <ul>
              {lineas.map((linea) => <li key={linea.clave}>{linea.texto}</li>)}
            </ul>
          ) : (
            <p className="mon-dlg-base">La anulación no cambia lo que cuenta para la meta.</p>
          )}
        </section>

        <label className="mon-dlg-motivo">
          <span>Motivo (obligatorio)</span>
          <textarea value={motivo} rows={3} required onChange={(event) => setMotivo(event.currentTarget.value)} />
        </label>
        <p className="mon-dlg-base" title="Queda en el historial con autor y fecha">Se revierte en Control › Anulaciones</p>

        {paso.tipo === "error" ? <p className="mon-dlg-error" role="alert">{paso.mensaje}</p> : null}

        <footer className="mon-dlg-pie">
          <button type="button" className="mon-dlg-boton" onClick={() => dialogo.current?.close()}>Cancelar</button>
          <PulsoButton type="submit" variant="danger" confirm disabled={!puedeAplicar}>
            {paso.tipo === "aplicando" ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
            {textoDelBoton(pedido, casos)}
          </PulsoButton>
        </footer>
      </form>
    </dialog>
  );
}
