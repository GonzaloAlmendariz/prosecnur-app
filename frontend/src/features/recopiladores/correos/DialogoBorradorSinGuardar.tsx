// La salida que descartaría un correo a medio editar pregunta antes (ítem 12
// del recorrido del 2026-11-26): guardar, descartar o cancelar.
//
// Es una guarda, no un destino: se abre cuando la dirección pide otra campaña
// de correo y hay un borrador con cambios, así que es controlada y no un panel
// direccionable.

import { useEffect, useState } from "react";

import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { Loader2, Save } from "../../../vendor/lucide-react";
import type { ResultadoDePendiente } from "./guardarPendiente";
import "./correosCampanas.css";

type Props = {
  /** Nombre de la campaña con cambios sin guardar; `null` cierra el diálogo. */
  campana: string | null;
  onGuardar: () => Promise<ResultadoDePendiente>;
  onDescartar: () => void;
  onCancelar: () => void;
};

export function DialogoBorradorSinGuardar({ campana, onGuardar, onDescartar, onCancelar }: Props) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const abierto = campana !== null;

  useEffect(() => {
    if (!abierto) {
      setGuardando(false);
      setError("");
    }
  }, [abierto]);

  const guardar = async () => {
    setGuardando(true);
    setError("");
    const out = await onGuardar();
    setGuardando(false);
    if (!out.ok) setError(out.mensaje);
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={(open) => { if (!open && !guardando) onCancelar(); }}
      size="sm"
      tono="aviso"
      icon={<Save size={16} />}
      title="Cambios sin guardar"
      dismissible={!guardando}
      closeOnOutside={false}
      footer={(
        <>
          <PulsoButton variant="ghost" size="sm" disabled={guardando} onClick={onCancelar}>Cancelar</PulsoButton>
          <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={onDescartar}>Descartar</PulsoButton>
          <PulsoButton variant="primary" size="sm" disabled={guardando} onClick={() => { void guardar(); }}>
            {guardando ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : null}
            {guardando ? "Guardando" : "Guardar"}
          </PulsoButton>
        </>
      )}
    >
      <p className="rec-camp-borrar-texto">
        El correo de <b>{campana}</b> tiene cambios sin guardar. Si abres otra campaña sin guardarlos, se pierden.
      </p>
      {error ? <p className="rec-camp-mensaje is-error" role="alert">{error}</p> : null}
    </Dialog>
  );
}
