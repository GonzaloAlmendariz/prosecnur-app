import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatRelativeTime } from "./editorMetrics";

/** La copia de este equipo es más reciente que el formulario del proyecto: se ofrece, no se abre en silencio. */
export function AvisoCopiaDelEquipo({ savedAt, onRecuperar, onDescartar }: {
  savedAt: number;
  onRecuperar: () => void;
  onDescartar: () => void;
}) {
  return (
    <Alert
      kind="warn"
      acciones={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={onDescartar}>Descartar</PulsoButton>
          <PulsoButton variant="primary" size="sm" onClick={onRecuperar}>Recuperar cambios</PulsoButton>
        </>
      )}
    >
      Este equipo tiene cambios de {formatRelativeTime(savedAt)} que no se guardaron en el proyecto. Se muestra la
      versión del proyecto.
    </Alert>
  );
}
