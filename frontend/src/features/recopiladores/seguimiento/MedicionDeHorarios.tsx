// Prueba de horarios, paso 6: qué campañas son cada brazo de cada recordatorio
// y, debajo, una tarjeta por recordatorio con su resultado (medición de envíos).
// Reemplaza en la vista la lectura anterior de `/horario/resultados`.
//
// Contrato de Superficie: `.../horarios/resultados` (intrinsic), una tarjeta por
// recordatorio.

import { BarChart3, Loader2, RefreshCw } from "../../../vendor/lucide-react";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { CampanasPorRecordatorio } from "./CampanasPorRecordatorio";
import { IrA, hrefDeSeguimiento } from "./enlacesDeSeguimiento";
import { efectoDe, lineaDeLectura } from "./modeloMedicion";
import { fechaHoraLegible, corteLegible } from "./modeloSeguimiento";
import { TarjetaDeRecordatorio } from "./ResultadosPorRecordatorio";
import { useMedicionStore } from "./storeMedicion";

export function MedicionDeHorarios() {
  const estado = useMedicionStore((s) => s.estado);
  const r = useMedicionStore((s) => s.resultados);
  const leyendo = useMedicionStore((s) => s.leyendoResultados);
  const error = useMedicionStore((s) => s.errorResultados);
  if (!estado) return null;
  const recordatorios = r?.recordatorios ?? [];

  return (
    <>
      <CampanasPorRecordatorio />
      <div className="rec-seg-cabeza">
        <h4 className="rec-seg-subtitulo">Resultados por recordatorio</h4>
        <span className="rec-seg-acciones">
          {corteLegible(r) ? <span className="rec-seg-nota">Corte: {corteLegible(r)}</span> : null}
          <PulsoButton variant="ghost" size="sm" disabled={leyendo} onClick={() => void useMedicionStore.getState().cargarResultados()}>
            {leyendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />} Actualizar resultados
          </PulsoButton>
        </span>
      </div>
      <span className="rec-seg-acciones">
        <span className="rec-seg-nota">{lineaDeLectura(estado, fechaHoraLegible)}</span>
        {estado.resumen.por_leer > 0 && estado.resumen.campanas_leidas > 0 ? <IrA href={hrefDeSeguimiento("flujo")}>Leer en Flujo de respuesta</IrA> : null}
      </span>
      {error ? <p className="rec-seg-error" role="alert">{error}</p> : null}
      {recordatorios.length ? (
        <div className="rec-seg" data-qa-geometry-group="material-campo/correo/seguimiento/horarios/resultados" data-qa-geometry-contract="intrinsic">
          {recordatorios.map((x) => (
            <TarjetaDeRecordatorio key={`${x.ronda}-${x.etiqueta}`} r={x} efecto={efectoDe(r, x.etiqueta)} efecto2h={efectoDe(r, x.etiqueta, "h2")} />
          ))}
        </div>
      ) : (
        <div className="rec-seg-vacio-caja" data-qa-geometry-capacity="owned">
          <EstadoVacio
            icono={<BarChart3 size={18} />}
            titulo="Todavía no hay recordatorios medidos"
            descripcion={estado.resumen.campanas_leidas
              ? "Elige las campañas de cada brazo en Campañas por recordatorio."
              : "Lee los envíos de Mailchimp en Flujo de respuesta."}
            accion={estado.resumen.campanas_leidas ? undefined : <IrA href={hrefDeSeguimiento("flujo")}>Ir a Flujo de respuesta</IrA>}
          />
        </div>
      )}
    </>
  );
}
