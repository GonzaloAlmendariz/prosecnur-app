/**
 * Botón de la solicitud de la base: el Excel con los criterios de entrega y las
 * columnas que la base debe traer en cada hoja (estudiantes, cursos-horario y
 * docentes), para enviarlo a quien administra los datos. El payload es puro
 * (solicitudDti.ts); el motor registra el archivo y la entrega va por el kit de
 * entregables (ADR 0133, forma bloque): el botón sólo se deshabilita y el
 * contenedor muestra la espera, el archivo o el fallo.
 */
import { FileSpreadsheet } from "lucide-react";
import { apiCalcMuestraSolicitudDtiExportar } from "../../../../api/calcMuestra";
import { ContenedorEntregable } from "../../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../../components/entregables/useGeneracion";
import { MODULO_CALC_MUESTRA } from "../../entregas/modeloEntrega";
import { solicitudDtiPayload } from "./solicitudDti";

const ROTULO_SOLICITUD_BASE = "Exportar la solicitud de la base (Excel)";

export function SolicitudDtiButton() {
  const gen = useGeneracion({ titulo: "Solicitud de la base", modulo: MODULO_CALC_MUESTRA, formato: "xlsx", articulo: "la" });
  return (
    <div className="cmv2-defi-dti">
      <button
        type="button"
        className="cmv2-defi-dti-btn"
        onClick={() => { void gen.ejecutar(() => apiCalcMuestraSolicitudDtiExportar(solicitudDtiPayload())); }}
        disabled={gen.estado.fase === "en_curso"}
      >
        <FileSpreadsheet size={14} aria-hidden="true" />
        {ROTULO_SOLICITUD_BASE}
      </button>
      <span className="cmv2-defi-dti-hint">
        Excel con los criterios de entrega y las columnas que la base debe traer en cada hoja (estudiantes,
        cursos-horario y docentes), para enviarlo a quien administra los datos.
      </span>
      <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
    </div>
  );
}
