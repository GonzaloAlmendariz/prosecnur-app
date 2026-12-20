/**
 * "N sin terminar" en la barra del lienzo, junto a Acomodar: los bloques que el lector vería con un estado por
 * completar ("Sin pregunta", "Sin segmento"), los mismos que Publicación avisa. Cada clic abre la página del
 * siguiente, lo elige, lo centra en el lienzo y late una vez (la llegada de "Ver en la página"). Sin pendientes no se
 * dibuja.
 */

import { useMemo } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { formatoConteoDe } from "../../../../../lib/formatoNumero";
import { TriangleAlert } from "../../../../../vendor/lucide-react";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { pedirLlegada } from "../guion/llegadaAlBloque";
import type { Pagina, Tablero } from "../../modelo/tipos";
import { pendientesDelDiseno, siguientePendiente } from "./siguienteSinTerminar";
import "./pendientes.css";

export function BotonSinTerminar({ tablero, pagina, onPagina }: { tablero: Tablero; pagina: Pagina; onPagina?: (id: string) => void }) {
  const pendientes = useMemo(() => pendientesDelDiseno(tablero), [tablero]);
  if (!pendientes.length) return null;
  const enEsta = pendientes.filter((p) => p.paginaId === pagina.id).length;
  const ayuda = enEsta > 0
    ? `${formatoConteoDe(enEsta, "bloque")} sin terminar en esta página y ${pendientes.length - enEsta} en las demás. Lleva al siguiente.`
    : `Ninguno en esta página; ${formatoConteoDe(pendientes.length, "bloque")} en las demás. Lleva al siguiente.`;
  const irAlSiguiente = () => {
    const ids = useSeleccionStore.getState().ids;
    const elegido = ids.length === 1 ? ids[0] : null;
    const siguiente = siguientePendiente(tablero, { paginaId: pagina.id, bloqueId: elegido });
    if (!siguiente) return;
    // Como "Ver en la página": la selección y la llegada (centrar y latir) se piden antes de abrir la página.
    if (siguiente.paginaId !== pagina.id) useSeleccionStore.getState().recordarPagina(siguiente.paginaId);
    useSeleccionStore.getState().seleccionar(siguiente.bloqueId);
    pedirLlegada(siguiente.bloqueId);
    if (siguiente.paginaId !== pagina.id) onPagina?.(siguiente.paginaId);
  };
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="tablero-sin-terminar"
      aria-label={`${formatoConteoDe(pendientes.length, "bloque")} sin terminar: ir al siguiente`}
      ayuda={ayuda}
      disabled={!onPagina && enEsta === 0}
      onClick={irAlSiguiente}
    >
      <TriangleAlert size={14} aria-hidden="true" />
      <span className="tablero-sin-terminar-texto">{`${pendientes.length} sin terminar`}</span>
      <span className="tablero-sin-terminar-cifra" aria-hidden="true">{pendientes.length}</span>
    </PulsoButton>
  );
}
