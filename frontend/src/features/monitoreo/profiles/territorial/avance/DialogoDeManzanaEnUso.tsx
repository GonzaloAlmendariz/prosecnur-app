import { useEffect, useId, useState } from "react";
import { RadioDeTarjeta } from "../../../../../components/RadioDeTarjeta";
import { ArrowRightLeft, Loader2 } from "lucide-react";
import {
  apiMonitoreoTerritorialManzanaEnUso,
  type MonitoreoTerritorialPhase,
  type TerritorialManzanaEnUsoDeUmp,
  type TerritorialOpcionDeManzana,
} from "../../../../../api/client";
import type { PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { useModalPropio } from "../../../../../components/salidaDeModal";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import { PulsoButton } from "../../../../../components/PulsoButton";
import {
  BOTON_DE_ACCION,
  TITULO_DE_ACCION,
  consecuenciaDeAccion,
  pedidoDeAccion,
  pedidoParaDeshacer,
  type ClaveDeAccion,
  type EleccionDeManzana,
} from "./manzanaEnUsoModelo";
import "../control/dialogo.css";
import "./manzanaEnUso.css";

/** `panel=manzana&foco=<acción>:<ump_id>`: declarar la sustitución o decidir sobre los casos de la otra manzana. */
export const PANEL_MANZANA: PanelDeclarado = { id: "manzana", label: "Manzana en uso", clase: "dialogo", requiereElemento: true };

type Paso = { tipo: "editando" } | { tipo: "enviando" } | { tipo: "error"; mensaje: string };

/**
 * Diálogo modal de coordinación sobre la manzana en uso de una UMP (ADR 0149 §2 y §4). Escape o "Cancelar" cierran y
 * devuelven el foco a quien lo abrió (lo hace el `<dialog>` nativo). Al guardar, el motor invalida el tablero y quien
 * lo abrió vuelve a pedir el reporte.
 */
export function DialogoDeManzanaEnUso({
  clave,
  umpId,
  rotulo,
  uso,
  opciones,
  fase,
  panel,
  onCerrar,
  onHecho,
  detalle,
}: {
  /** La frase de la consecuencia cuando no hay `uso` de donde sacarla (la bandeja). */
  detalle?: string;
  clave: ClaveDeAccion;
  umpId: string;
  rotulo: string;
  uso: TerritorialManzanaEnUsoDeUmp | null;
  opciones: readonly TerritorialOpcionDeManzana[];
  fase: MonitoreoTerritorialPhase | undefined;
  panel: { "data-pulso-panel": string };
  onCerrar: () => void;
  onHecho: () => Promise<void> | void;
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
  const [paso, setPaso] = useState<Paso>({ tipo: "editando" });
  const [eleccion, setEleccion] = useState<EleccionDeManzana>({ motivo: "", decision: "" });

  useEffect(() => {
    const nodo = dialogo.current;
    if (nodo && !nodo.open && typeof nodo.showModal === "function") nodo.showModal();
    modal.seguirOrigen();
    return () => {
      if (nodo?.open) nodo.close();
    };
  }, []);

  const resultado = pedidoDeAccion(clave, umpId, fase, eleccion);
  const consecuencia = consecuenciaDeAccion(clave, uso) || detalle || "";
  const pideMotivo = clave === "sustituir" || clave === "decidir" || clave === "mantener";

  const enviar = async () => {
    if (!("pedido" in resultado)) return;
    setPaso({ tipo: "enviando" });
    try {
      await apiMonitoreoTerritorialManzanaEnUso(resultado.pedido);
      await onHecho();
      onCerrar();
      const vuelta = pedidoParaDeshacer(resultado.pedido, uso);
      if (vuelta) {
        avisarConDeshacer(`${rotulo}: ${TITULO_DE_ACCION[clave].toLowerCase()}`, async () => {
          await apiMonitoreoTerritorialManzanaEnUso(vuelta);
          await onHecho();
        });
      }
    } catch (error) {
      setPaso({ tipo: "error", mensaje: error instanceof Error ? error.message : String(error) });
    }
  };

  return (
    <dialog ref={dialogo} data-modal-propio="panel" className="mon-dlg mon-mzu-dlg" aria-labelledby={tituloId} onClose={alCerrarElNativo} {...panel}>
      <form method="dialog" className="mon-dlg-cuerpo" onSubmit={(event) => { event.preventDefault(); void enviar(); }}>
        <header className="mon-dlg-cabecera mon-mzu-cabecera">
          <ArrowRightLeft size={18} aria-hidden="true" />
          <h2 id={tituloId}>{TITULO_DE_ACCION[clave]}</h2>
        </header>
        <p className="mon-dlg-sujeto">{rotulo}</p>
        {consecuencia ? <p className="mon-dlg-base">{consecuencia}</p> : null}

        {clave === "decidir" ? (
          <fieldset className="mon-mzu-opciones">
            <legend>Qué hacer con los casos de la manzana fuera de uso</legend>
            {opciones.map((opcion) => (
              <label key={opcion.decision} className="pulso-tarjeta-de-opcion">
                <RadioDeTarjeta
                  name="decision"
                  value={opcion.decision}
                  checked={eleccion.decision === opcion.decision}
                  onChange={() => setEleccion((previa) => ({ ...previa, decision: opcion.decision }))}
                />
                <span>{opcion.rotulo}</span>
              </label>
            ))}
          </fieldset>
        ) : null}

        {pideMotivo ? (
          <label className="mon-dlg-motivo">
            <span>{clave === "sustituir" ? "Motivo (obligatorio)" : "Motivo"}</span>
            <textarea
              value={eleccion.motivo}
              rows={3}
              required={clave === "sustituir"}
              onChange={(event) => {
                const motivo = event.currentTarget.value;
                setEleccion((previa) => ({ ...previa, motivo }));
              }}
            />
          </label>
        ) : null}

        {paso.tipo === "error" ? <p className="mon-dlg-error" role="alert">{paso.mensaje}</p> : null}

        <footer className="mon-dlg-pie">
          <button type="button" className="mon-dlg-boton" onClick={() => dialogo.current?.close()}>Cancelar</button>
          <PulsoButton type="submit" variant="primary" disabled={!("pedido" in resultado) || paso.tipo === "enviando"}>
            {paso.tipo === "enviando" ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
            {BOTON_DE_ACCION[clave]}
          </PulsoButton>
        </footer>
      </form>
    </dialog>
  );
}
