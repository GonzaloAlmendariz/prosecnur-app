import { AlertTriangle } from "../../vendor/lucide-react";
import { Dialog } from "../../components/Dialog";
import { PulsoButton } from "../../components/PulsoButton";
import type { ArchivoCambiado } from "./archivoCambiado";

function fechaCorta(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return fecha.toLocaleString("es-PE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: false });
}

/**
 * Guardar se detuvo porque el archivo cambió desde que se abrió. Guardar como copia es la salida que no pierde nada;
 * las otras dos dicen qué se pierde.
 */
export function ArchivoCambiadoDialog({
  cambio,
  ocupado,
  error,
  onGuardarCopia,
  onAbrirVersion,
  onReemplazar,
  onCancelar,
}: {
  cambio: ArchivoCambiado;
  ocupado: boolean;
  /** El fallo de la salida elegida, si lo hubo. */
  error: string;
  onGuardarCopia: () => void;
  onAbrirVersion: () => void;
  onReemplazar: () => void;
  onCancelar: () => void;
}) {
  const fecha = cambio.guardado ? fechaCorta(cambio.guardado) : "";
  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) onCancelar(); }}
      size="md"
      tono="aviso"
      title="El archivo cambió desde que lo abriste"
      icon={<AlertTriangle size={16} aria-hidden="true" />}
      dismissible={!ocupado}
      closeOnOutside={false}
      module={null}
      footer={(
        <>
          <PulsoButton variant="secondary" disabled={ocupado} onClick={onAbrirVersion}>Abrir la versión del archivo</PulsoButton>
          <PulsoButton variant="danger" disabled={ocupado} onClick={onReemplazar}>Reemplazar</PulsoButton>
          <PulsoButton variant="primary" disabled={ocupado} onClick={onGuardarCopia}>Guardar como copia</PulsoButton>
        </>
      )}
    >
      <div className="proy-archivo-cambiado">
        <p>
          Otra persona u otro equipo guardó este proyecto{fecha ? ` el ${fecha}` : ""}. Tus cambios siguen sin guardar.
        </p>
        {cambio.areas.length ? (
          <>
            <p>Áreas que cambiaron en el archivo:</p>
            <ul>{cambio.areas.map((area) => <li key={area}>{area}</li>)}</ul>
          </>
        ) : null}
        <p>
          Al reemplazar se pierde lo que guardó la otra persona. Al abrir la versión del archivo se pierden tus cambios
          desde el último guardado.
        </p>
        {error ? <p className="proy-archivo-cambiado-error" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
