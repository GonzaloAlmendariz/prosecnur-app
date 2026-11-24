/**
 * Aviso de tamaño del archivo HTML único (contrato del HTML único, cambio del 2026-11-24, 12:10). En la revisión,
 * con el peso estimado y el botón "Cambiar a zip", que cambia el destino; Publicar sigue disponible. En el
 * resultado, con el peso real del archivo armado. Solo aparece con `nivel === "aviso"`, el que calcula R.
 */

import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import type { HtmlDelPaquete, PesoDelHtml } from "../modelo/tipos";
import { textoDelAvisoDelResultado, textoDelAvisoDeRevision, type ContenidoDelHtml } from "./modeloHtml";

/** Páginas y combinaciones de filtros del tablero; las imágenes las cuenta el `html` del motor. */
type Contenido = Pick<ContenidoDelHtml, "paginas" | "combinaciones">;

type Props =
  | { momento: "revision"; html: HtmlDelPaquete | null | undefined; contenido: Contenido; onCambiarAZip: () => void }
  | { momento: "resultado"; html: PesoDelHtml | null | undefined; contenido: Contenido };

export function AvisoDelHtml(props: Props) {
  if (props.momento === "resultado") {
    const { html, contenido } = props;
    if (!html || html.nivel !== "aviso") return null;
    return <Alert kind="warn">{textoDelAvisoDelResultado(html.peso_bytes, html.partes, { ...contenido, imagenes: html.imagenes })}</Alert>;
  }
  const { html, contenido, onCambiarAZip } = props;
  if (!html || html.nivel !== "aviso") return null;
  return (
    <Alert
      kind="warn"
      acciones={(
        <PulsoButton variant="secondary" size="sm" onClick={onCambiarAZip}>
          Cambiar a zip
        </PulsoButton>
      )}
    >
      {textoDelAvisoDeRevision(html, { ...contenido, imagenes: html.imagenes })}
    </Alert>
  );
}
