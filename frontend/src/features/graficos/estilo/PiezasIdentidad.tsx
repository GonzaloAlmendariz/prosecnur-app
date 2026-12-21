// Columna de piezas de Identidad (ID2 del rediseño, 2026-10-14): cada pieza con lo que tiene ahora y su estado, y
// debajo las salidas por pieza (PPT y Word). Es la navegación de la pestaña sobre el `foco` de la dirección, con la
// columna de partes compartida (`components/ListaPartes`, 2026-10-15: la misma del Word y del Impreso).

import { ListaPartes, type ParteDeLista } from "../../../components/ListaPartes";
import { lineasDelDetalle, type ClavePieza } from "./modeloPiezasIdentidad";

export type { ClavePieza } from "./modeloPiezasIdentidad";

/** Prefijo de los ids de fila: el detalle cita `${PREFIJO_PIEZA}-${pieza}` en `aria-labelledby`. */
export const PREFIJO_PIEZA = "f6-id-pieza";

/** Qué pieza llega a qué salida. ID9 (d589311b3): logos y letra llegan también al PPT (decisión D5). Los íconos sólo al
 *  PPT: ningún reporte_word_*.R los dibuja y la lámina de íconos no entra al Word (reporte_word_documento.R). */
export const SALIDAS: readonly { clave: ClavePieza | "formato"; titulo: string; ppt: boolean; word: boolean }[] = [
  { clave: "formato", titulo: "Formato", ppt: true, word: true },
  { clave: "colores", titulo: "Colores", ppt: true, word: true },
  // U3: el job de PPT y el de Word aplican los dos `plan.rotulos_cortos` (graficos_jobs.R, `.inclusivo_preparar_job`).
  { clave: "rotulos", titulo: "Rótulos cortos", ppt: true, word: true },
  { clave: "logos", titulo: "Logos", ppt: true, word: true },
  { clave: "letra", titulo: "Letra", ppt: true, word: true },
  // Fase 3: portada, separador y línea del pie son del PowerPoint (graficos_formato_informe.R).
  { clave: "partes", titulo: "Portada, títulos, sección y pie", ppt: true, word: false },
  { clave: "iconos", titulo: "Íconos", ppt: true, word: false },
];

type Props = { piezas: readonly ParteDeLista<ClavePieza>[]; actual: ClavePieza; onElegir: (k: ClavePieza) => void; idPanel: string };

export function PiezasIdentidad({ piezas, actual, onElegir, idPanel }: Props) {
  return (
    <aside className="pulso-f6-id-piezas">
      <ListaPartes etiqueta="Ajustes del formato" grupos={[{ id: "piezas", partes: piezas }]} actual={actual} onElegir={onElegir}
        idPanel={idPanel} prefijoId={PREFIJO_PIEZA} detalleLineas={lineasDelDetalle(piezas)} />
      <div className="pulso-f6-id-salidas" role="table" data-qa-geometry-group="graficos/f6-id-salidas" data-qa-geometry-contract="intrinsic" aria-label="Salidas por pieza">
        <span className="pulso-f6-id-salidas-lab" aria-hidden="true">Salidas por pieza</span>
        <span className="pulso-f6-id-salidas-fila is-cabecera" role="row">
          <span role="columnheader"><span className="pulso-sr-only">Pieza</span></span>
          <b role="columnheader">PPT</b><b role="columnheader">Word</b>
        </span>
        {SALIDAS.map((s) => (
          <span key={s.clave} className="pulso-f6-id-salidas-fila" role="row" data-qa-geometry-group="graficos/f6-id-salidas-fila" data-qa-geometry-contract="intrinsic">
            <span role="rowheader">{s.titulo}</span>
            <i role="cell" data-qa-geometry-capacity="owned" className={s.ppt ? "is-si" : ""} aria-label={s.ppt ? "Llega al PPT" : "No llega al PPT"} />
            <i role="cell" data-qa-geometry-capacity="owned" className={s.word ? "is-si" : ""} aria-label={s.word ? "Llega al Word" : "No llega al Word"} />
          </span>
        ))}
        <p className="pulso-f6-id-salidas-nota">Con una plantilla de cliente que trae su propia portada, los logos propios no se ponen en ella.</p>
      </div>
    </aside>
  );
}
