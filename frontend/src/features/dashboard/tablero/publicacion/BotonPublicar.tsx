/**
 * "Publicar" en la barra del módulo cuando la sección es Publicación, en el lugar y con el acabado de
 * "Presentar" en Recorridos: la acción principal de la sección queda a la vista en cualquier alto de ventana,
 * sin recorrer la pestaña. Abre la revisión antes de publicar; apagado mientras llega el resumen, mientras se
 * arma el tablero publicado o cuando el resumen ya dice que el armado fallaría (la causa va en la pestaña).
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { UploadCloud } from "../../../../vendor/lucide-react";
import { causaCortaDelFallo, falloPrevisto } from "./modeloPublicacion";
import { usePublicacionStore } from "./usePublicacionStore";

export function BotonPublicar() {
  const resumen = usePublicacionStore((s) => s.resumen);
  const carga = usePublicacionStore((s) => s.cargaDelResumen);
  const dialogo = usePublicacionStore((s) => s.dialogo);
  const previsto = resumen ? falloPrevisto(resumen) : null;
  const ocupado = carga === "cargando" || dialogo === "armando";
  const causa = previsto && resumen ? causaCortaDelFallo(previsto, resumen) : null;
  return (
    <PulsoButton
      variant="primary"
      size="sm"
      disabled={!resumen || ocupado || previsto !== null}
      ayuda={causa ?? undefined}
      onClick={() => usePublicacionStore.getState().abrirRevision()}
    >
      <UploadCloud size={15} aria-hidden="true" />
      Publicar
    </PulsoButton>
  );
}
