import { Termino } from "../../../../../components/Termino";
import { useRetirarPanelSinElemento } from "../../../core/panelSinElemento";
import { memo, useMemo } from "react";
import { Ban, Users, X } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoState, MonitoreoTerritorialDashboard, MonitoreoTerritorialPhase } from "../../../../../api/client";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../rotulos";
import { DialogoDeAnulacion, PANEL_ANULAR } from "./DialogoDeAnulacion";
import { construirEquipo, estadoDeExcepcion, rotuloDeDistritos, type FilaDeEquipo } from "./equipoModel";
import { controlDeCoordinacion, desgloseDelRegistro, reportePorRegion, type ControlDeCodigo } from "./coordinacionModelo";
import { ResultadosDeLasVisitas } from "./ResultadosDeLasVisitas";
import { ReportePorRegion } from "./ReportePorRegion";
import { useAsignacionPlanificada } from "../avance/useAsignacionPlanificada";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import "./equipo.css";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { alClicDeFilaQueReenvia } from "../../../../../components/filaQueReenvia";
import { SIN_CIFRA } from "../../../../../lib/formatoNumero";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";
import { Fecha } from "../../../../../components/Fecha";

/**
 * Control › Equipo (territorial.md §3.8): una fila por código de aplicador con
 * lo que recibió y lo que cuenta, sus señales y sus casos en observación. Al
 * elegir un código (`panel=codigo&foco=<código>`) se abre su inspector al
 * costado, con "Anular producción" al pie (`panel=anular`, mismo `foco`).
 */
function EquipoTabImpl({
  consultas,
  validacion,
  phase,
  onStateChange,
}: {
  consultas: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
  phase: MonitoreoTerritorialPhase;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const modelo = useMemo(() => construirEquipo(consultas, validacion), [consultas, validacion]);
  const porCuotas = useEnvioPorCuotas();
  // N54: sin distancia medible (por cuotas, o un corte que no la trae) la columna era una raya en todas las filas.
  const conGpsObservado = modelo.filas.some((fila) => fila.gpsObservado != null);
  // 2h: el registro del coordinador, al lado de Kobo y nunca sumado.
  const asignacion = useAsignacionPlanificada(phase);
  const coordinacion = useMemo(() => controlDeCoordinacion(asignacion), [asignacion]);
  const porRegion = useMemo(() => reportePorRegion(asignacion), [asignacion]);
  const desglose = useMemo(() => desgloseDelRegistro(asignacion), [asignacion]);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const anular = usePanelDireccionable(PANEL_ANULAR);
  const elegida = modelo.filas.find((fila) => fila.codigo === String(foco ?? "").toUpperCase()) ?? null;
  const pedido = useMemo(
    () => (elegida && !elegida.anulado ? { alcance: "produccion" as const, clave: elegida.clave, rotulo: elegida.aplicador } : null),
    [elegida],
  );

  // Estado solo dice la excepción (producción anulada): sin ninguna, la columna entera quedaba vacía.
  useRetirarPanelSinElemento(anular, { listo: modelo.filas.length > 0, hayElemento: pedido != null });
  const conExcepcion = modelo.filas.some((fila) => estadoDeExcepcion(fila) != null);

  if (!modelo.filas.length) {
    return (
      <section className="mon-eq mon-eq--vacio" data-audit-ready="vacio:sin-equipo" aria-label="Equipo">
        <div className="mon-eq-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Users size={18} />}
            titulo="Sin códigos de encuestador en el corte"
            descripcion="Los códigos salen del padrón de Insumos y de las respuestas recibidas."
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className={`mon-eq${coordinacion ? " con-coordinacion" : ""}${elegida ? " con-inspector" : ""}`}
      aria-label="Equipo"
      data-audit-ready="monitoreo-territorial-control-equipo"
      data-qa-geometry-group="territorial-equipo"
      data-qa-geometry-contract="intrinsic"
    >
      <section className="mon-eq-panel mon-eq-tabla-panel" aria-labelledby="mon-eq-titulo" data-qa-geometry-member="tabla">
        <header className="mon-eq-cabecera">
          <RotuloDePestana />
          <h3 id="mon-eq-titulo" className="pulso-sr-only">Equipo por código</h3>
          <span className="mon-eq-base" title="Señales sobre los casos del corte">{fmt(modelo.filas.length)} códigos</span>
        </header>
        {coordinacion?.resumen ? (
          <p className="mon-eq-coordinacion" data-tono={coordinacion.hayAlerta ? "aviso" : "ok"} role="status">{coordinacion.resumen}</p>
        ) : null}
        <ReportePorRegion filas={porRegion} />
        <ResultadosDeLasVisitas desglose={desglose} />
        <div className="mon-eq-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Equipo por código, con desplazamiento">
          <table className="mon-eq-tabla">
            <thead>
              <tr>
                <th scope="col">Encuestador</th>
                {conExcepcion ? <th scope="col" className="is-estado">Estado</th> : null}
                <th scope="col" className="is-num">Recibidas</th>
                <th scope="col" className="is-num" title="Efectivas de la plataforma que no se anularon, en observación incluidas, por quien las envió: la base del avance">Efectivas</th>
                {porCuotas ? null : <th scope="col" className="is-num"><Termino>UMP</Termino></th>}
                <th scope="col" className="is-distritos">Distritos</th>
                {conGpsObservado ? <th scope="col">GPS observado</th> : null}
                <th scope="col" className="is-num is-cortas">Menos de 5{"\u00a0"}min</th>
                <th scope="col" className="is-por-dia">Efectivas por día</th>
                <th scope="col" className="is-num" title="Cada respuesta una vez, por su motivo principal, como en la bandeja">Casos en observación</th>
                {coordinacion ? (
                  <>
                    <th scope="col" className="is-num is-coordinacion is-coordinacion-secundaria" title="Efectivas que declara coordinación en su registro; no se suman a la plataforma">Declaradas</th>
                    <th scope="col" className="is-num is-coordinacion" title="UMP donde lo declarado no coincide con la plataforma validada">No cuadran</th>
                    <th scope="col" className="is-num is-coordinacion is-coordinacion-secundaria" title="Efectivas en sus UMP planificadas sobre los intentos que declara coordinación">Rendimiento</th>
                    <th scope="col" className="is-coordinacion is-coordinacion-secundaria" title="Supervisión: aprobadas / no aprobadas">Supervisión</th>
                  </>
                ) : null}
                <th scope="col">Último</th>
              </tr>
            </thead>
            <tbody data-filas-reenvian="" data-clic-delegado="la fila entera reenvía al botón de su primera celda; el teclado entra por ese botón" onClick={alClicDeFilaQueReenvia}>
              {modelo.filas.map((fila) => {
                const distritos = rotuloDeDistritos(fila.distritos);
                return (
                <tr key={fila.clave} className={`${fila.anulado ? "is-anulado" : ""}${elegida?.clave === fila.clave ? " is-elegida" : ""}`}>
                  <th scope="row">
                    <button
                      type="button"
                      aria-pressed={elegida?.clave === fila.clave}
                      aria-label={`${fila.aplicador}: ver sus señales`}
                      title={fila.aplicador}
                      onClick={() => escribirFoco(elegida?.clave === fila.clave ? null : fila.codigo, { panel: elegida?.clave === fila.clave ? null : "codigo" })}
                    >
                      <span className="mon-eq-codigo">{fila.codigo}</span>
                      {fila.nombre ? <span className="mon-eq-nombre">{fila.nombre}</span> : null}
                    </button>
                  </th>
                  {conExcepcion ? <td className="is-estado">{estadoDeExcepcion(fila)}</td> : null}
                  <td className="is-num">{fmt(fila.recibidas)}</td>
                  <td className="is-num">{fila.cuentan == null ? "—" : fmt(fila.cuentan)}</td>
                  {porCuotas ? null : <td className="is-num">{fmt(fila.umps)}</td>}
                  <td className="is-distritos" title={distritos.titulo || undefined}>{distritos.texto}</td>
                  {conGpsObservado ? <td>{fila.gpsObservado ? <BarraDeProporcion casos={fila.gpsObservado.casos} base={fila.gpsObservado.base} texto={fila.gpsObservado.texto} /> : "—"}</td> : null}
                  <td className="is-num">{fila.cortas == null ? "—" : fmt(fila.cortas)}</td>
                  <td className="is-por-dia">{fila.porDia ? <Sparkline valores={fila.porDia} codigo={fila.codigo} /> : "—"}</td>
                  <td className="is-num">{fila.enObservacion == null ? "—" : fmt(fila.enObservacion)}</td>
                  {coordinacion ? <CeldasDeCoordinacion control={coordinacion.porCodigo.get(fila.codigo.toUpperCase()) ?? null} /> : null}
                  <td><Fecha valor={fila.ultimoIso}>{fila.ultimo || SIN_CIFRA}</Fecha></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {elegida ? (
        <InspectorDeCodigo
          fila={elegida}
          coordinacion={coordinacion ? coordinacion.porCodigo.get(elegida.codigo.toUpperCase()) ?? null : undefined}
          onCerrar={() => escribirFoco(null, { panel: null })}
          onUmp={(ump) => escribirFoco(ump, { seccion: "avance", pestana: "umps", panel: "ump" })}
          onAnular={anular.abrir}
        />
      ) : null}

      {anular.abierto && pedido ? (
        <DialogoDeAnulacion pedido={pedido} phase={phase} panel={anular.props} onCerrar={anular.cerrar} onAplicada={(state) => onStateChange?.(state)} />
      ) : null}
    </section>
  );
}

function CeldasDeCoordinacion({ control }: { control: ControlDeCodigo | null }) {
  if (!control) return <><td className="is-num is-coordinacion is-coordinacion-secundaria">—</td><td className="is-num is-coordinacion">—</td><td className="is-num is-coordinacion is-coordinacion-secundaria">—</td><td className="is-coordinacion is-coordinacion-secundaria">—</td></>;
  return (
    <>
      <td className="is-num is-coordinacion is-coordinacion-secundaria">{control.declaradas}</td>
      <td className="is-num is-coordinacion">{control.noCuadran ? <b className="mon-eq-no-cuadra">{fmt(control.noCuadran)}</b> : "0"}</td>
      <td className="is-num is-coordinacion is-coordinacion-secundaria" title={control.tituloRendimiento}>{control.rendimiento}</td>
      <td className="is-coordinacion is-coordinacion-secundaria">{control.supervision}</td>
    </>
  );
}

function BarraDeProporcion({ casos, base, texto }: { casos: number; base: number; texto: string }) {
  return (
    <span className="mon-eq-proporcion" title={`${fmt(casos)} de ${fmt(base)} casos con GPS`}>
      <span className="mon-eq-proporcion-barra" aria-hidden="true"><i style={{ width: `${base ? Math.min(100, (casos / base) * 100) : 0}%` }} /></span>
      {texto}
    </span>
  );
}

function Sparkline({ valores, codigo }: { valores: readonly number[]; codigo: string }) {
  const maximo = Math.max(1, ...valores);
  const total = valores.reduce((suma, valor) => suma + valor, 0);
  return (
    <svg className="mon-eq-spark" viewBox={`0 0 ${valores.length * 4} 16`} preserveAspectRatio="none" role="img" aria-label={`${codigo}: ${fmt(total)} efectivas en ${fmt(valores.filter(Boolean).length)} días`}>
      {valores.map((valor, indice) => (
        <rect key={indice} x={indice * 4} width={3} y={16 - (valor / maximo) * 16} height={(valor / maximo) * 16} />
      ))}
    </svg>
  );
}

/**
 * Inspector del código. Con él abierto la tabla suelta Estado, "Efectivas por día"
 * y las columnas de coordinación, que se leen aquí (M5, 16/11); con la tabla
 * angosta suelta también Distritos, que aquí van en su lista. Entra deslizando
 * desde su borde y, al cambiar de código, su cuerpo se funde (M4): la `key` del
 * código reinicia la entrada sin volver a deslizar el panel.
 */
function oVacio(valor: number | null | undefined) {
  return valor == null ? SIN_CIFRA : fmt(valor);
}

function InspectorDeCodigo({
  fila,
  coordinacion,
  onCerrar,
  onUmp,
  onAnular,
}: {
  fila: FilaDeEquipo;
  /** `undefined` sin registro de coordinación; `null` si el registro no trae este código. */
  coordinacion?: ControlDeCodigo | null;
  onCerrar: () => void;
  onUmp: (ump: string) => void;
  onAnular: () => void;
}) {
  const porCuotas = useEnvioPorCuotas();
  return (
    <aside className="mon-eq-panel mon-eq-inspector" aria-labelledby="mon-eq-inspector-titulo" data-qa-geometry-member="inspector" data-entra="lado">
      <div key={fila.clave} className="mon-eq-inspector-cuerpo" data-entra="aparece">
        <header className="mon-eq-inspector-cabecera">
          <div>
            <h3 id="mon-eq-inspector-titulo">{fila.codigo}</h3>
            <span className="mon-eq-base">{fila.aplicador}</span>
          </div>
          <button type="button" className="mon-eq-cerrar" aria-label={`Cerrar las señales de ${fila.codigo}`} onClick={onCerrar}>
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <dl className="mon-eq-cifras">
          <div><dt><Termino>Efectivas</Termino></dt><dd>{oVacio(fila.cuentan)}</dd></div>
          {porCuotas ? null : <div><dt><Termino>UMP</Termino></dt><dd>{fmt(fila.umps)}</dd></div>}
          <div><dt>Casos en observación</dt><dd>{oVacio(fila.enObservacion)}</dd></div>
        </dl>
        {fila.porDia ? (
          <section aria-labelledby="mon-eq-por-dia">
            <h4 id="mon-eq-por-dia" className="mon-eq-subtitulo">Efectivas por día</h4>
            <Sparkline valores={fila.porDia} codigo={fila.codigo} />
          </section>
        ) : null}
        {fila.distritos.length ? (
          <section aria-labelledby="mon-eq-distritos">
            <h4 id="mon-eq-distritos" className="mon-eq-subtitulo">{fila.distritos.length === 1 ? "Distrito" : "Distritos"}</h4>
            <ul className="mon-eq-chips">
              {fila.distritos.map((distrito) => <li key={distrito}>{distrito}</li>)}
            </ul>
          </section>
        ) : null}
        <section aria-labelledby="mon-eq-senales">
          <h4 id="mon-eq-senales" className="mon-eq-subtitulo">Motivo principal</h4>
          {fila.senales.length ? (
            <ul className="mon-eq-lista">
              {fila.senales.map((senal) => <li key={senal.tipo}><span>{senal.rotulo}</span><b>{fmt(senal.casos)}</b></li>)}
            </ul>
          ) : (
            <p className="mon-eq-base">Sin casos en observación.</p>
          )}
        </section>
        {fila.umpsConSenal.length ? (
          <section aria-labelledby="mon-eq-umps">
            <h4 id="mon-eq-umps" className="mon-eq-subtitulo">UMP con casos en observación</h4>
            <ul className="mon-eq-umps">
              {fila.umpsConSenal.map((item) => (
                <li key={item.ump}>
                  <button type="button" onClick={() => onUmp(item.ump)}>UMP {item.ump} <b>{fmt(item.casos)}</b></button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {coordinacion !== undefined ? (
          <section aria-labelledby="mon-eq-coordinacion">
            <h4 id="mon-eq-coordinacion" className="mon-eq-subtitulo">Registro de coordinación</h4>
            {coordinacion ? (
              <dl className="mon-eq-cifras is-coordinacion">
                <div><dt title="Efectivas que declara coordinación en su registro; no se suman a la plataforma">Declaradas</dt><dd>{coordinacion.declaradas}</dd></div>
                <div><dt title="UMP donde lo declarado no coincide con la plataforma validada">No cuadran</dt><dd className={coordinacion.noCuadran ? "mon-eq-no-cuadra" : undefined}>{fmt(coordinacion.noCuadran)}</dd></div>
                <div><dt title={coordinacion.tituloRendimiento}>Rendimiento</dt><dd>{coordinacion.rendimiento}</dd></div>
                <div><dt title="Supervisión: aprobadas / no aprobadas">Supervisión</dt><dd>{coordinacion.supervision}</dd></div>
              </dl>
            ) : (
              <p className="mon-eq-base">El registro de coordinación no trae este código.</p>
            )}
          </section>
        ) : null}
        <footer className="mon-eq-pie">
          {fila.anulado ? (
            <p className="mon-eq-base" title="Se revierte en Control › Anulaciones">Producción anulada</p>
          ) : (
            <PulsoButton variant="danger" size="sm" onClick={onAnular}><Ban size={14} aria-hidden="true" />Anular producción</PulsoButton>
          )}
        </footer>
      </div>
    </aside>
  );
}

export const EquipoTab = memo(EquipoTabImpl);
