// Duplicar y Borrar al pie de la ficha (prototipo, `ficha`; captura 27). Borrar
// pide confirmación y dice dónde se usa el indicador. Si otro indicador lo
// usa, o es la síntesis de una dimensión, no se borra: el documento quedaría
// citando algo que no existe; primero se quita de ahí.

import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoNumero } from "./modeloDeIndicadores";

export function AccionesDeLaFicha({ usos, bloqueos, confirmando, ocupado, onDuplicar, onPedirBorrar, onBorrar, onCancelar }: {
  /** Usos ya redactados; `null` mientras se leen. */
  usos: readonly string[] | null;
  /** Lo que impide borrar, ya redactado. */
  bloqueos: readonly string[];
  confirmando: boolean;
  ocupado: boolean;
  onDuplicar: () => void;
  onPedirBorrar: () => void;
  onBorrar: () => void;
  onCancelar: () => void;
}) {
  const n = usos?.length ?? 0;
  return (
    <section className="ind-ficha-seccion" aria-label="Acciones del indicador">
      <div className="ind-fila-acciones">
        <PulsoButton variant="secondary" size="sm" onClick={onDuplicar} disabled={ocupado}>Duplicar</PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={onPedirBorrar} disabled={ocupado || confirmando || usos === null}>Borrar</PulsoButton>
      </div>
      {confirmando ? (
        bloqueos.length ? (
          <Alert kind="warn" acciones={<PulsoButton variant="secondary" size="sm" onClick={onCancelar}>Cerrar</PulsoButton>}>
            No se puede borrar: {bloqueos.join("; ")}. Primero se quita de ahí.
          </Alert>
        ) : (
          <Alert
            kind="warn"
            acciones={(
              <>
                <PulsoButton variant="danger" size="sm" onClick={onBorrar} disabled={ocupado}>Borrar</PulsoButton>
                <PulsoButton variant="secondary" size="sm" onClick={onCancelar} disabled={ocupado}>Cancelar</PulsoButton>
              </>
            )}
          >
            {n
              ? `Este indicador se usa en ${n === 1 ? "1 lugar" : `${formatoNumero(n, 0)} lugares`}. Sus láminas y bloques quedarán con el aviso "Indicador retirado".`
              : "Este indicador no se usa en ningún lugar."}
          </Alert>
        )
      ) : null}
    </section>
  );
}
