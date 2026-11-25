/**
 * La barra de la vista previa de Acomodar, al pie del lienzo (prototipo, `.tb-maq-acomodo`): qué cambia en el largo
 * de la página, Cancelar y Aplicar. Esc cancela. El foco entra en "Aplicar" y vuelve a donde estaba al cerrar.
 *
 * Es una barra de acciones sobre el lienzo, un grupo con nombre: no modal y sin trampa de foco. Mientras está
 * abierta, la página queda inerte (`Lienzo.tsx`).
 */

import { useEffect, useRef } from "react";

import { PulsoButton } from "../../../../../components/PulsoButton";
import { Check, LayoutGrid } from "../../../../../vendor/lucide-react";
import { textoDelAcomodo } from "./modeloAcomodo";
import { aplicarAcomodo, cancelarAcomodo, useAcomodo } from "./useAcomodo";
import "./acomodar.css";

export function VistaPreviaAcomodo({ paginaId }: { paginaId: string }) {
  const previa = useAcomodo((s) => s.previa);
  const aplicar = useRef<HTMLButtonElement | null>(null);
  const abierta = previa !== null && previa.paginaId === paginaId;

  useEffect(() => {
    if (!abierta) return undefined;
    aplicar.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      cancelarAcomodo();
    };
    document.addEventListener("keydown", alTeclear, true);
    return () => document.removeEventListener("keydown", alTeclear, true);
  }, [abierta]);

  if (!abierta || !previa) return null;
  return (
    <div className="tablero-acomodo" role="group" aria-label="Vista previa de Acomodar" aria-describedby="tablero-acomodo-texto">
      <span className="tablero-acomodo-icono" aria-hidden="true">
        <LayoutGrid size={16} />
      </span>
      <span className="tablero-acomodo-texto">
        <strong>Vista previa de Acomodar</strong>
        <small id="tablero-acomodo-texto">{textoDelAcomodo(previa)}</small>
      </span>
      <PulsoButton variant="secondary" size="sm" onClick={cancelarAcomodo}>
        Cancelar
      </PulsoButton>
      <PulsoButton ref={aplicar} variant="primary" size="sm" onClick={aplicarAcomodo}>
        <Check size={14} aria-hidden="true" />
        Aplicar
      </PulsoButton>
    </div>
  );
}
