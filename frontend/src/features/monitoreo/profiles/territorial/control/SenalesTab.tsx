import { formatoDecimal } from "../../../../../lib/formatoNumero";
import { memo, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Activity } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { fmt } from "../rotulos";
import { construirSenales, CORTES_POR_DEFECTO, type CortesDeDuracion, type FilaDeEncuestador, type FilaDeSenales, type Histograma } from "./senalesModel";
import { construirCalidadDuracion, corteEnTexto } from "../../../core/calidadDuracion/calidadDuracionModelo";
import { GpsSinMedir } from "./GpsSinMedir";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { ReservaDeSiluetas, SiluetaDeDistrito } from "../avance/SiluetaDeDistrito";
import "./senales.css";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";

/**
 * Control › Calidad (antes Señales; territorial.md §3.7 y checklist-calidad-duracion-2026-11-19): la distancia del
 * GPS a la manzana y la duración del formulario, en tramos con su base y su mediana, y las señales por encuestador o
 * por distrito, con los cortes de duración del estudio. Las entrevistas cortas caso por caso y las apartadas están
 * en su sub-vista Duración (`DuracionTab.tsx`). La dirección sigue siendo `pestana=senales`.
 */
function SenalesTabImpl({ reports, onRecargar }: { reports: MonitoreoTerritorialDashboard | null; onRecargar?: () => Promise<void> | void }) {
  const calidad = useMemo(() => construirCalidadDuracion(reports?.calidad_duracion), [reports]);
  const cortes = useMemo<CortesDeDuracion>(() => (calidad.publicado
    ? { umbral: calidad.umbralSegundos, muyCorta: calidad.muyCortaSegundos, apartar: calidad.apartarSegundos }
    : CORTES_POR_DEFECTO), [calidad]);
  const modelo = useMemo(() => construirSenales(reports, cortes), [reports, cortes]);
  const porCuotas = useEnvioPorCuotas();
  // N31: sin ningún GPS cruzable, diez tramos en cero no dicen nada. La distancia queda en una línea con su causa y la
  // duración toma el ancho.
  const sinMedir = porCuotas ? 0 : reports?.kpis?.gps_sin_medir ?? 0;
  const sinDistancia = modelo.disponible && modelo.distancia.base === 0;

  if (!modelo.disponible) {
    return (
      <section className="mon-sen mon-sen--vacio" data-audit-ready="vacio:sin-respuestas" aria-label="Calidad">
        <div className="mon-sen-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Activity size={18} />}
            titulo="Sin respuestas en el corte"
            descripcion="Las señales de GPS y duración aparecen cuando el formulario de la fase activa trae respuestas."
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="mon-sen"
      aria-label="Calidad"
      data-audit-ready="monitoreo-territorial-control-senales"
      data-qa-geometry-group="territorial-senales"
      data-qa-geometry-contract="intrinsic"
    >
      {sinDistancia ? (
        <div className="mon-sen-histogramas is-sin-distancia" data-qa-geometry-member="histogramas" data-qa-geometry-group="territorial-senales-histogramas" data-qa-geometry-contract="intrinsic">
          <section className="mon-sen-panel is-linea" aria-labelledby="mon-sen-distancia">
            <header className="mon-sen-cabecera">
              <RotuloDePestana />
              <h3 id="mon-sen-distancia">Distancia del GPS a la manzana</h3>
              {sinMedir > 0 ? (
                <GpsSinMedir n={sinMedir} validas={reports?.kpis.validas ?? 0} fase={String(reports?.active_route_phase ?? "")} onMedido={onRecargar} />
              ) : <span className="mon-sen-sin-distancia">
                {porCuotas
                  ? "No se mide: el envío por cuotas no tiene manzanas."
                  : "No se mide: ningún envío del corte trae GPS que cruce con su manzana."}
              </span>}
            </header>
          </section>
          <PanelDeHistograma
            id="duracion"
            titulo="Duración del formulario"
            base={`${fmt(modelo.duracion.base)} con duración de hasta ${corteEnTexto(cortes.apartar)}`}
            criterio={`Se revisan las de menos de ${corteEnTexto(cortes.umbral)}`}
            mediana={modelo.duracion.mediana != null ? `Mediana ${formatoDecimal(modelo.duracion.mediana, 1)} min` : "Sin mediana"}
            histograma={modelo.duracion}
          />
        </div>
      ) : (
        <div className="mon-sen-histogramas" data-qa-geometry-member="histogramas" data-qa-geometry-group="territorial-senales-histogramas" data-qa-geometry-contract="equal">
          <PanelDeHistograma
            id="distancia"
            encabezado={<RotuloDePestana />}
            titulo="Distancia del GPS a la manzana"
            base={`${fmt(modelo.distancia.base)} que cuentan con GPS cruzable`}
            criterio="En observación desde 150 m"
            mediana={modelo.distancia.mediana != null ? `Mediana ${fmt(Math.round(modelo.distancia.mediana))} m` : "Sin mediana"}
            histograma={modelo.distancia}
          />
          <PanelDeHistograma
            id="duracion"
            titulo="Duración del formulario"
            base={`${fmt(modelo.duracion.base)} con duración de hasta ${corteEnTexto(cortes.apartar)}`}
            criterio={`Se revisan las de menos de ${corteEnTexto(cortes.umbral)}`}
            mediana={modelo.duracion.mediana != null ? `Mediana ${formatoDecimal(modelo.duracion.mediana, 1)} min` : "Sin mediana"}
            histograma={modelo.duracion}
          />
        </div>
      )}
      <MatrizPorDistrito modelo={modelo} sinDistancia={sinDistancia} />
    </section>
  );
}

function PanelDeHistograma({
  id,
  encabezado = null,
  titulo,
  base,
  mediana,
  histograma,
  criterio,
}: {
  id: string;
  titulo: string;
  base: string;
  mediana: string;
  histograma: Histograma;
  /** El criterio de color, una sola vez en el subtítulo (sin leyenda: cada fila ya está rotulada). */
  criterio: string;
  encabezado?: ReactNode;
}) {
  const maximo = Math.max(1, ...histograma.tramos.map((tramo) => tramo.casos));
  return (
    <section className="mon-sen-panel" aria-labelledby={`mon-sen-${id}`}>
      <header className="mon-sen-cabecera">
        {encabezado}
        <h3 id={`mon-sen-${id}`}>{titulo}</h3>
        <span className="mon-sen-base" title={criterio}>{base}</span>
        <span className="mon-ter-chip">{mediana}</span>
      </header>
      <ol className="mon-sen-barras" data-qa-geometry-group={`territorial-senales-barras-${id}`} data-qa-geometry-contract="intrinsic">
        {histograma.tramos.map((tramo, indice) => (
          <li key={tramo.desde} className={tramo.marca ? `is-${tramo.marca}` : ""}>
            <span className="mon-sen-rotulo">{tramo.rotulo}</span>
            <span className="mon-sen-barra" aria-hidden="true">
              <i data-entra="llena" style={{ width: `${(tramo.casos / maximo) * 100}%`, "--i": indice } as CSSProperties} />
            </span>
            <b>{fmt(tramo.casos)}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}

const COLUMNAS: Array<[keyof FilaDeSenales, string]> = [
  ["casos", "Casos"],
  ["enManzana", "En su manzana"],
  ["hasta150", "Hasta 150 m"],
  ["de150a300", "150 a 300 m"],
  ["mas300", "Más de 300 m"],
  ["impreciso", "GPS impreciso"],
  ["sinGps", "Sin GPS"],
  ["sinCruce", "GPS sin cruce"],
  ["corta", "corta"],
  ["muyCorta", "muyCorta"],
];

/** Las dos columnas de duración se rotulan con los cortes del estudio. */
function rotuloDeColumna(clave: keyof FilaDeSenales, rotulo: string, cortes: CortesDeDuracion): string {
  if (clave === "corta") return `${corteEnTexto(cortes.muyCorta)} a ${corteEnTexto(cortes.umbral)}`;
  if (clave === "muyCorta") return `Menos de ${corteEnTexto(cortes.muyCorta)}`;
  return rotulo;
}

type Corte = "encuestador" | "distrito";
const CORTES: readonly Corte[] = ["encuestador", "distrito"];

/** Rojo si hay casos a más de 300 m o de menos de 2 min; ámbar en los tramos que se observan. */
function tonoDeCelda(clave: keyof FilaDeSenales, valor: number): string {
  if (valor <= 0) return "is-num";
  if (clave === "mas300" || clave === "muyCorta") return "is-num is-lejos";
  if (clave === "de150a300" || clave === "corta") return "is-num is-revision";
  return "is-num";
}

function NombreDeEncuestador({ fila }: { fila: FilaDeEncuestador }) {
  return (
    <span className="mon-sen-encuestador">
      {fila.codigo ? <span className="mon-sen-codigo">{fila.codigo}</span> : null}
      {fila.nombre}
    </span>
  );
}

const COLUMNAS_DE_DISTANCIA: ReadonlySet<keyof FilaDeSenales> = new Set(["enManzana", "hasta150", "de150a300", "mas300", "impreciso", "sinCruce"]);

function MatrizPorDistrito({ modelo, sinDistancia }: { modelo: ReturnType<typeof construirSenales>; sinDistancia: boolean }) {
  const [corte, setCorte] = useState<Corte>("encuestador");
  // Sin distancia medible, las columnas de tramos de GPS irían en cero en todas las filas (N31): quedan casos, sin GPS
  // y duración.
  // "GPS sin cruce" y "GPS impreciso" solo cuando hay alguno: en cero en todas las filas no dicen nada.
  const columnas = COLUMNAS.filter(([clave]) => (sinDistancia
    ? !COLUMNAS_DE_DISTANCIA.has(clave)
    : (clave !== "sinCruce" || modelo.total.sinCruce > 0) && (clave !== "impreciso" || modelo.total.impreciso > 0)));
  const porEncuestador = corte === "encuestador";
  const titulo = porEncuestador ? "Señales por encuestador" : "Señales por distrito";
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-sen-panel mon-sen-matriz"
      aria-labelledby="mon-sen-matriz"
      data-qa-geometry-member="matriz"
      titulo={titulo}
      tituloId="mon-sen-matriz"
      bajada={<>{fmt(modelo.total.casos + modelo.sinDistrito)} que cuentan
        {modelo.fuera ? <span className="mon-ter-cuenta" title="Sin consentimiento o no válidas: no entran a las señales">{fmt(modelo.fuera)} fuera del conteo</span> : null}
        {!porEncuestador && modelo.sinDistrito ? <span className="mon-ter-cuenta" title="Cuentan pero no traen distrito: no entran a la matriz">{fmt(modelo.sinDistrito)} sin distrito</span> : null}</>}
      acciones={
        <GlidingRadioGroup
          className="pulso-segmentado is-compacto mon-sen-corte"
          aria-label="Agrupar las señales"
          value={corte}
          options={CORTES}
          getOptionValue={(clave) => clave}
          onValueChange={setCorte}
          getOptionProps={() => ({ "data-estilo-propio": "" } as Record<string, string>)}
        >
          {(clave) => (clave === "encuestador" ? "Por encuestador" : "Por distrito")}
        </GlidingRadioGroup>
      }
    >
      <div className="mon-sen-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label={`${titulo}, con desplazamiento`}>
        <table className={`mon-sen-tabla${sinDistancia ? " is-pocas" : ""}`}>
          <thead>
            <tr>
              <th scope="col">{porEncuestador ? "Encuestador" : "Distrito"}</th>
              {columnas.map(([clave, rotulo]) => <th key={clave} scope="col" className="is-num">{rotuloDeColumna(clave, rotulo, modelo.cortes)}</th>)}
            </tr>
          </thead>
          <ReservaDeSiluetas distritos={porEncuestador ? [] : modelo.distritos.map((f) => f.distrito)}>
          <tbody>
            {porEncuestador
              ? modelo.encuestadores.map((fila) => (
                <tr key={fila.codigo || fila.nombre}>
                  <th scope="row"><NombreDeEncuestador fila={fila} /></th>
                  {columnas.map(([clave]) => <td key={clave} className={tonoDeCelda(clave, Number(fila[clave]))}>{fmt(fila[clave])}</td>)}
                </tr>
              ))
              : modelo.distritos.map((fila) => (
                <tr key={fila.distrito}>
                  <th scope="row"><span className="mon-ter-con-silueta"><SiluetaDeDistrito distrito={fila.distrito} lado={30} />{fila.distrito}</span></th>
                  {columnas.map(([clave]) => <td key={clave} className={tonoDeCelda(clave, Number(fila[clave]))}>{fmt(fila[clave])}</td>)}
                </tr>
              ))}
          </tbody>
          </ReservaDeSiluetas>
          {porEncuestador ? null : (
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                {columnas.map(([clave]) => <td key={clave} className="is-num">{fmt(modelo.total[clave])}</td>)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </BloqueDeMonitoreo>
  );
}

export const SenalesTab = memo(SenalesTabImpl);
