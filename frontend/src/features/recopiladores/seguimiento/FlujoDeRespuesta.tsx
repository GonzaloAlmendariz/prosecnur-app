// Seguimiento > Flujo de respuesta: por dónde y cuándo responden las personas
// después de cada envío. Tres bloques en el orden en que se usan: las campañas
// enviadas (leer y elegir), las series que se miden y los resultados. La barra
// de arriba lleva los ajustes de la lectura y el informe en PDF.
//
// Contrato de Superficie: el panel de la pestaña es el dueño del scroll; cada
// bloque declara su grupo (`.../flujo/campanas`, `.../flujo/series`,
// `.../flujo/resultados`).

import { useEffect } from "react";

import { LoadingBlock } from "../../../components/States";
import { AjustesDeMedicion, BotonAjustes } from "./AjustesDeMedicion";
import { BarraDeMedicion } from "./BarraDeMedicion";
import { CampanasEnviadas } from "./CampanasEnviadas";
import { AvisoDeConexiones, useConexiones } from "./piezas";
import { ResultadosDeFlujo } from "./ResultadosDeFlujo";
import { SeriesDeMedicion } from "./SeriesDeMedicion";
import { cargarMedicion, useMedicionStore } from "./storeMedicion";

export function FlujoDeRespuesta() {
  const estado = useMedicionStore((s) => s.estado);
  const carga = useMedicionStore((s) => s.carga);
  const error = useMedicionStore((s) => s.error);
  const conexiones = useConexiones();
  useEffect(() => { cargarMedicion(); }, []);

  // Sin Mailchimp no hay campañas que leer, series que medir ni resultados: un solo vacío con la causa (M13).
  if (conexiones.leidas && !conexiones.mailchimp) return <AvisoDeConexiones necesita={["mailchimp"]} forma="vacio" />;

  if (!estado) {
    if (carga === "error") return <p className="rec-seg-error" role="alert">{error}</p>;
    return <LoadingBlock label="Leyendo la medición de envíos" />;
  }

  return (
    <>
      <BarraDeMedicion informe={estado.resumen.campanas_leidas > 0}>
        <BotonAjustes />
      </BarraDeMedicion>
      <AjustesDeMedicion />
      {error ? <p className="rec-seg-error" role="alert">{error}</p> : null}
      <CampanasEnviadas />
      <SeriesDeMedicion />
      <ResultadosDeFlujo />
    </>
  );
}
