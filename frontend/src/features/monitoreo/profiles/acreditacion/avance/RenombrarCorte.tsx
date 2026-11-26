import { useId, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoInput } from "../../../../../components/PulsoInput";

/**
 * El nombre del corte en la vista, el PDF y el Excel. La columna del marco
 * puede venir con un nombre de base ("Cohorte", "Familia"); el estudio la
 * llama como quiere y el cambio sólo se guarda al confirmarlo. Vacío vuelve
 * al nombre de la columna.
 */
export function RenombrarCorte({ rotulo, variable, guardando, onConfirmar }: {
  rotulo: string;
  variable: string;
  guardando: boolean;
  onConfirmar: (rotulo: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState(rotulo);
  const id = useId();
  if (!editando) {
    return (
      <PulsoButton variant="ghost" size="sm" disabled={guardando} onClick={() => { setBorrador(rotulo); setEditando(true); }}>
        <Pencil size={14} aria-hidden="true" /> Renombrar
      </PulsoButton>
    );
  }
  const limpio = borrador.trim();
  const confirmar = () => {
    onConfirmar(limpio || variable);
    setEditando(false);
  };
  return (
    <form
      className="acr-sg-renombrar"
      onSubmit={(event) => { event.preventDefault(); confirmar(); }}
      aria-label="Nombre del corte"
    >
      <label htmlFor={id} className="acr-sg-renombrar-rotulo">{`Columna ${variable}`}</label>
      <PulsoInput id={id} size="sm" value={borrador} maxLength={80} autoFocus placeholder={variable} onChange={(event) => setBorrador(event.target.value)} />
      <PulsoButton type="submit" variant="primary" size="sm" disabled={guardando || limpio === rotulo}>
        <Check size={14} aria-hidden="true" /> Confirmar
      </PulsoButton>
      <PulsoButton type="button" variant="ghost" size="sm" onClick={() => setEditando(false)}>
        <X size={14} aria-hidden="true" /> Cancelar
      </PulsoButton>
    </form>
  );
}
