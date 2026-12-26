import { memo, useMemo, type CSSProperties } from "react";
import { Clock } from "lucide-react";
import { Termino } from "../../../../../components/Termino";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import { formatoDecimal } from "../../../../../lib/formatoNumero";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { fmt } from "../rotulos";
import { construirDuracion, type CasoCorto, type ModeloDuracion } from "./duracionModel";
import { CORTES_POR_DEFECTO, type CortesDeDuracion } from "./senalesModel";
import { ApartadasDeDuracion, RecuperadasPorAuditoria, TiempoPorSeccion } from "../../../core/calidadDuracion/CalidadDeDuracion";
import { DuracionPorResponsable } from "../../../core/calidadDuracion/DuracionPorResponsable";
import type { CasoDeDuracion } from "../../../core/calidadDuracion/calidadDuracionModelo";
import { columnasTerritoriales, gpsPorEncuestador } from "./duracionPorEncuestador";
import { construirCalidadDuracion, corteEnTexto } from "../../../core/calidadDuracion/calidadDuracionModelo";
import { rotuloDeAplicador } from "../rotulos";
import "./duracion.css";
import { alClicDeFilaQueReenvia } from "../../../../../components/filaQueReenvia";
import { Fecha } from "../../../../../components/Fecha";
import { SIN_CIFRA } from "../../../../../lib/formatoNumero";

/**
 * Control › Señales › Duración (territorial.md §3.7): los tres estados de la duración con su base, el ritmo por
 * día de todo el campo, los casos cortos y la duración por encuestador. Todo sobre la base de Señales
 * (`duracionModel.ts`). La pestaña crece a su contenido: el único dueño del desplazamiento es el área de trabajo.
 */
function DuracionTabImpl({ reports }: { reports: MonitoreoTerritorialDashboard | null }) {
  // Los cortes del estudio y las apartadas salen del motor (`calidad_duracion_*`, checklist-calidad-duracion-2026-11-19).
  const calidadCruda = useMemo(() => construirCalidadDuracion(reports?.calidad_duracion), [reports]);
  const columnas = useMemo(() => columnasTerritoriales(reports), [reports]);
  const gps = useMemo(() => gpsPorEncuestador(reports), [reports]);
  const calidad = useMemo(() => {
    const crudo = calidadCruda;
    const conRotulo = (caso: (typeof crudo.casosApartados)[number]) => ({ ...caso, responsable: rotuloDeAplicador(caso.responsable) });
    return { ...crudo, casosApartados: crudo.casosApartados.map(conRotulo), casosRecuperados: crudo.casosRecuperados.map(conRotulo) };
  }, [calidadCruda]);
  const cortes = useMemo<CortesDeDuracion>(() => (calidad.publicado
    ? { umbral: calidad.umbralSegundos, muyCorta: calidad.muyCortaSegundos, apartar: calidad.apartarSegundos }
    : CORTES_POR_DEFECTO), [calidad]);
  const modelo = useMemo(() => construirDuracion(reports, cortes), [reports, cortes]);
  const [, escribirFoco] = useFocoMonitoreo();

  if (!modelo.disponible) {
    return (
      <section className="mon-dur mon-dur--vacio" data-audit-ready="vacio:sin-respuestas" aria-label="Duración">
        <BloqueDeMonitoreo marco="kit" className="mon-dur-panel" antetitulo={<RotuloDePestana />} titulo="Estado de la duración" data-qa-geometry-empty="legitimo">
          <EstadoVacio
            tamano="normal"
            icono={<Clock size={18} />}
            titulo="Sin respuestas en el corte"
            descripcion="La duración aparece cuando el formulario de la fase activa trae respuestas."
          />
        </BloqueDeMonitoreo>
      </section>
    );
  }

  // La ficha del caso vive en la Bandeja (`panel=caso&foco=<código>`): el código la abre en una sola navegación.
  const abrirCaso = (caso: CasoCorto) => escribirFoco(caso.etiqueta, { seccion: "control", pestana: "bandeja", panel: "caso" });
  // La Bandeja nombra el caso por los primeros 8 caracteres de su ID, como `CasoCorto.etiqueta`.
  const abrirCasoDeCalidad = (caso: CasoDeDuracion) =>
    escribirFoco(caso.responseId ? caso.responseId.slice(0, 8) : caso.caso, { seccion: "control", pestana: "bandeja", panel: "caso" });

  return (
    <section
      className="mon-dur"
      aria-label="Duración"
      data-audit-ready="monitoreo-territorial-control-senales-duracion"
      data-qa-geometry-group="territorial-duracion"
      data-qa-geometry-contract="intrinsic"
    >
      <Estados modelo={modelo} />
      {modelo.conDuracion ? (
        <>
          <PorDia modelo={modelo} />
          {/* Con los bloques del motor, una fila por encuestador con su tablero; sin ellos (un corte viejo), las tablas. */}
          {calidad.publicado && calidad.responsables.length ? (
            <DuracionPorResponsable
              modelo={calidadCruda}
              rotulo="Encuestador"
              nombreDe={rotuloDeAplicador}
              onAbrirCaso={abrirCasoDeCalidad}
              columnasDelCaso={columnas}
              cifraDelResponsable={gps}
            />
          ) : (
            <>
              <CasosCortos casos={modelo.casos} onAbrir={abrirCaso} umbral={corteEnTexto(cortes.umbral)} />
              <PorEncuestador modelo={modelo} />
            </>
          )}
          {calidad.publicado ? <TiempoPorSeccion modelo={calidad} /> : null}
          {calidad.publicado ? <ApartadasDeDuracion modelo={calidad} rotuloResponsable="Encuestador" /> : null}
          {calidad.publicado ? <RecuperadasPorAuditoria modelo={calidad} rotuloResponsable="Encuestador" /> : null}
        </>
      ) : null}
    </section>
  );
}

function Cuentas({ modelo }: { modelo: ModeloDuracion }) {
  return (
    <>
      {fmt(modelo.conDuracion)} con duración
      {modelo.mediana != null ? <span className="mon-ter-cuenta">Mediana {formatoDecimal(modelo.mediana, 1)} min</span> : null}
      {modelo.sinDuracion ? <span className="mon-ter-cuenta" title="Efectivas que no traen duración">{fmt(modelo.sinDuracion)} sin duración</span> : null}
      {modelo.apartadas ? <span className="mon-ter-cuenta" title="Formulario abierto: no se juzgan y no entran en la mediana">{fmt(modelo.apartadas)} {modelo.apartadas === 1 ? "apartada" : "apartadas"}</span> : null}
      {modelo.fuera ? <span className="mon-ter-cuenta" title="Sin consentimiento o no efectivas: no entran a las señales">{fmt(modelo.fuera)} no cuentan</span> : null}
    </>
  );
}

function Estados({ modelo }: { modelo: ModeloDuracion }) {
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-dur-panel"
      aria-labelledby="mon-dur-estados"
      data-qa-geometry-member="estados"
      antetitulo={<RotuloDePestana />}
      titulo="Estado de la duración"
      tituloId="mon-dur-estados"
      bajada={<Cuentas modelo={modelo} />}
    >
      {modelo.conDuracion ? (
        <ul className="mon-dur-estados" data-qa-geometry-group="territorial-duracion-estados" data-qa-geometry-contract="equal">
          {modelo.categorias.map((categoria, indice) => (
            <li key={categoria.clave} className={`is-${categoria.clave}`} data-qa-geometry-member={categoria.clave}>
              <span className="mon-dur-estado-rotulo"><i aria-hidden="true" />{categoria.rotulo}</span>
              <span className="mon-dur-estado-regla">{categoria.regla}</span>
              <p className="mon-dur-estado-cifra">
                <CifraQueCuenta as="b" valor={categoria.casos} formato={fmt} />
                <span>({categoria.porcentaje})</span>
              </p>
              <span className="mon-dur-barra" aria-hidden="true">
                <i data-entra="llena" style={{ width: `${categoria.proporcion * 100}%`, "--i": indice } as CSSProperties} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div data-qa-geometry-empty={modelo.fuente.tipo === "ninguna" ? "legitimo" : "desconexion"}>
          <EstadoVacio
            icono={<Clock size={15} />}
            titulo="Ninguna respuesta trae duración"
            descripcion={modelo.fuente.tipo === "ninguna"
              ? "El mapeo no tiene columna de duración ni columnas de inicio y fin."
              : "La duración de la base no trae valores legibles."}
          />
        </div>
      )}
    </BloqueDeMonitoreo>
  );
}

function PorDia({ modelo }: { modelo: ModeloDuracion }) {
  const maximo = Math.max(1, ...modelo.dias.map((dia) => dia.total));
  const ventana = modelo.ventana;
  const bajada = ventana
    ? ventana.dias === 1
      ? `${ventana.desde}, 1 día con envíos`
      : `Del ${ventana.desde} al ${ventana.hasta}, ${fmt(ventana.dias)} días con envíos`
    : "Sin fecha de envío legible";
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-dur-panel"
      aria-labelledby="mon-dur-dias"
      data-qa-geometry-member="dias"
      titulo="Duración por día"
      tituloId="mon-dur-dias"
      bajada={<>{bajada}{modelo.sinFecha ? <span className="mon-ter-cuenta" title="Con duración pero sin fecha de envío legible">{fmt(modelo.sinFecha)} sin fecha</span> : null}</>}
      acciones={(
        <span className="mon-dur-leyenda" aria-hidden="true">
          <span className="is-normal">Normal</span>
          <span className="is-corta">Corta</span>
          <span className="is-muy-corta">Muy corta</span>
        </span>
      )}
    >
      {modelo.dias.length ? (
        <ol className="mon-dur-dias" data-qa-geometry-group="territorial-duracion-dias" data-qa-geometry-contract="equal">
          {modelo.dias.map((dia, indice) => {
            const lectura = `${dia.rotulo}: ${fmt(dia.normal)} ${dia.normal === 1 ? "normal" : "normales"}${dia.detalle ? ` y ${dia.detalle}` : ""}`;
            return (
              <li key={dia.fecha} title={lectura} data-qa-geometry-member={dia.fecha}>
                <time dateTime={dia.fecha}>{dia.rotulo}</time>
                <span className="mon-dur-dia-pista" aria-hidden="true">
                  <span className="mon-dur-dia-barra" data-entra="llena" style={{ width: `${(dia.total / maximo) * 100}%`, "--i": indice } as CSSProperties}>
                    {dia.normal ? <i className="is-normal" style={{ flexGrow: dia.normal }} /> : null}
                    {dia.corta ? <i className="is-corta" style={{ flexGrow: dia.corta }} /> : null}
                    {dia.muyCorta ? <i className="is-muy-corta" style={{ flexGrow: dia.muyCorta }} /> : null}
                  </span>
                </span>
                <b>{fmt(dia.total)}</b>
                <span className="mon-dur-dia-detalle">
                  <span className="pulso-sr-only">{fmt(dia.normal)} {dia.normal === 1 ? "normal" : "normales"}{dia.detalle ? " y " : ""}</span>
                  {dia.detalle}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mon-dur-base" data-qa-geometry-empty="legitimo">Ningún envío con fecha legible.</p>
      )}
    </BloqueDeMonitoreo>
  );
}

function CasosCortos({ casos, onAbrir, umbral }: { casos: CasoCorto[]; onAbrir: (caso: CasoCorto) => void; umbral: string }) {
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-dur-panel"
      aria-labelledby="mon-dur-casos"
      data-qa-geometry-member="casos"
      titulo="Casos cortos"
      tituloId="mon-dur-casos"
      bajada={`${fmt(casos.length)} ${casos.length === 1 ? "caso" : "casos"}`}
    >
      {casos.length ? (
        <div className="mon-dur-tabla-marco" data-qa-geometry-capacity="owned">
          <table className="mon-dur-tabla" aria-labelledby="mon-dur-casos" data-entra="aparece">
            <thead>
              <tr>
                <th scope="col">Caso</th>
                <th scope="col">Envío</th>
                <th scope="col">Distrito</th>
                <th scope="col"><Termino>UMP</Termino></th>
                <th scope="col">Encuestador</th>
                <th scope="col" className="is-num">Duración</th>
                <th scope="col">Estado</th>
                <th scope="col">GPS</th>
              </tr>
            </thead>
            <tbody data-filas-reenvian="" data-clic-delegado="la fila entera elige o abre su caso" onClick={alClicDeFilaQueReenvia}>
              {casos.map((caso) => (
                <tr key={caso.clave}>
                  <th scope="row">
                    <button
                      type="button"
                      className="mon-dur-caso"
                      aria-label={`Abrir el caso ${caso.etiqueta} en la Bandeja`}
                      title="Abrir en la Bandeja"
                      onClick={() => onAbrir(caso)}
                    >
                      {caso.etiqueta}
                    </button>
                  </th>
                  <td className="is-fecha">{caso.dia || "—"}{caso.hora ? <span> {caso.hora}</span> : null}</td>
                  <td>{caso.distrito}</td>
                  <td>{caso.ump || "—"}</td>
                  <td>{caso.aplicador}</td>
                  <td className="is-num">{caso.duracion}</td>
                  <td><EstadoChip label={caso.rotuloDeEstado} tone={caso.estado === "muy-corta" ? "danger" : "warn"} /></td>
                  <td>{caso.gps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mon-dur-base" data-qa-geometry-empty="legitimo">{`Ningún caso de menos de ${umbral} en el corte.`}</p>
      )}
    </BloqueDeMonitoreo>
  );
}

function PorEncuestador({ modelo }: { modelo: ModeloDuracion }) {
  const filas = modelo.encuestadores;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-dur-panel"
      aria-labelledby="mon-dur-encuestadores"
      data-qa-geometry-member="encuestadores"
      titulo="Duración por encuestador"
      tituloId="mon-dur-encuestadores"
      bajada={`${fmt(filas.length)} ${filas.length === 1 ? "encuestador" : "encuestadores"}`}
    >
      <div className="mon-dur-tabla-marco" data-qa-geometry-capacity="owned">
        <table className="mon-dur-tabla" aria-labelledby="mon-dur-encuestadores" data-entra="aparece">
          <thead>
            <tr>
              <th scope="col">Encuestador</th>
              <th scope="col" className="is-num">Con duración</th>
              <th scope="col" className="is-num">Normal</th>
              <th scope="col" className="is-num">Corta</th>
              <th scope="col" className="is-num">Muy corta</th>
              <th scope="col" className="is-num">Mediana</th>
              <th scope="col" className="is-num">Último envío</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila.clave}>
                <th scope="row">{fila.aplicador}</th>
                <td className="is-num">{fmt(fila.conDuracion)}</td>
                <td className="is-num">{fmt(fila.normal)}</td>
                <td className={`is-num${fila.corta ? " is-corta" : ""}`}>{fmt(fila.corta)}</td>
                <td className={`is-num${fila.muyCorta ? " is-muy-corta" : ""}`}>{fmt(fila.muyCorta)}</td>
                <td className="is-num">{fila.mediana != null ? `${formatoDecimal(fila.mediana, 1)} min` : "—"}</td>
                <td className="is-num"><Fecha valor={fila.ultimoIso}>{fila.ultimo || SIN_CIFRA}</Fecha></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="is-num">{fmt(modelo.conDuracion)}</td>
              {modelo.categorias.map((categoria) => <td key={categoria.clave} className="is-num">{fmt(categoria.casos)}</td>)}
              <td className="is-num">{modelo.mediana != null ? `${formatoDecimal(modelo.mediana, 1)} min` : "—"}</td>
              <td className="is-num">{modelo.ventana?.hasta || "—"}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </BloqueDeMonitoreo>
  );
}

export const DuracionTab = memo(DuracionTabImpl);
