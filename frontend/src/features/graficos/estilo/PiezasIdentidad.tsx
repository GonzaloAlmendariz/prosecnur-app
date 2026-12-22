// Columna de piezas de Identidad (ID2 del rediseño, 2026-10-14): cada pieza con lo que tiene ahora y su estado. La tabla
// de salidas por pieza (PPT y Word) se retiró el 2026-12-22 (Gonzalo: la pestaña tenía demasiada información); lo que
// sólo llega al PowerPoint lo dice la ayuda de su ajuste. Es la navegación de la pestaña sobre el `foco` de la dirección, con la
// columna de partes compartida (`components/ListaPartes`, 2026-10-15: la misma del Word y del Impreso).

import { ListaPartes, type ParteDeLista } from "../../../components/ListaPartes";
import { lineasDelDetalle, type ClavePieza } from "./modeloPiezasIdentidad";

export type { ClavePieza } from "./modeloPiezasIdentidad";

/** Prefijo de los ids de fila: el detalle cita `${PREFIJO_PIEZA}-${pieza}` en `aria-labelledby`. */
export const PREFIJO_PIEZA = "f6-id-pieza";

type Props = { piezas: readonly ParteDeLista<ClavePieza>[]; actual: ClavePieza; onElegir: (k: ClavePieza) => void; idPanel: string };

export function PiezasIdentidad({ piezas, actual, onElegir, idPanel }: Props) {
  return (
    <aside className="pulso-f6-id-piezas">
      <ListaPartes etiqueta="Ajustes del formato" grupos={[{ id: "piezas", partes: piezas }]} actual={actual} onElegir={onElegir}
        idPanel={idPanel} prefijoId={PREFIJO_PIEZA} detalleLineas={lineasDelDetalle(piezas)} />
    </aside>
  );
}
