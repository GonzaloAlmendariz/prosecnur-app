import { useMemo } from "react";
import { GlidingTabList } from "../../../../../components/GlidingTabList";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import { pctConEspacio } from "../../../core/formatoComun";
import { usePanelDireccionable, type PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { resumenDeEquipo } from "../conteoDeEquipo";
import { EquipoMatriz } from "./EquipoMatriz";
import { FAMILIAS_DEL_CLIENTE, rotuloDeRegla } from "./familiasDelCliente";
import { actividadDelEquipo, construirEquipo, familiasDe, statusDe, type Equipo as Modelo, type OperadorDeEquipo } from "./equipoModel";
import { diaLocal } from "../avance/ritmoAlCierre";
import { ChipDeSeveridad } from "./NoBarridos";
import { UMBRALES_NO_BARRIDO, construirNoBarridos, diasLegibles, type OperadorNoBarrido } from "./noBarridosModel";
import "./controlTelefonico.css";
import "./noBarridos.css";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { alClicDeFilaQueReenvia } from "../../../../../components/filaQueReenvia";

/** «Estados por operador» es una vista de la pestaña con dirección: `panel=estados`. */
export const PANEL_ESTADOS: PanelDeclarado = { id: "estados", label: "Estados por operador", clase: "inspector" };

const ETIQUETA = new Map(FAMILIAS_DEL_CLIENTE.map((item) => [item.id, item.etiqueta]));

function n(valor: number | null | undefined) {
  return valor == null ? "—" : formatoConteo(valor);
}

function decimal(valor: number | null | undefined) {
  return valor == null ? "—" : valor.toLocaleString("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** "hoy", "ayer", "hace 5 días". */
function haceDias(dias: number | null) {
  if (dias == null) return "—";
  return dias === 0 ? "hoy" : dias === 1 ? "ayer" : `hace ${formatoConteo(dias)} días`;
}

const HOJA_SIN_ENVIO = "Status Efectivo en la hoja sin envío efectivo en la plataforma";
const ENVIO_SIN_HOJA = "Envíos efectivos en la plataforma que la hoja no marca efectivos";
const CORTAS = "Envíos efectivos de menos del umbral del estudio que hizo en la plataforma; el detalle está en Control › Calidad";
const CONTACTO = "Llamados en que se habló con la persona: efectiva, rechazo, volver a llamar o informante no disponible";

/** Por qué un operador no tiene tasa de contacto. */
function causaSinContacto(modelo: Modelo) {
  if (modelo.contactoSinReglas) return "Sin tasa de contacto: confirma los estados en Insumos, Estados.";
  if (modelo.contactoSinRegla.length) return `Sin tasa de contacto: falta la regla de ${modelo.contactoSinRegla.join(", ")} en Insumos, Estados.`;
  return "Sin tasa de contacto en este corte.";
}

function tituloDeContacto(op: OperadorDeEquipo, modelo: Modelo) {
  if (!op.contacto) return causaSinContacto(modelo);
  if (op.contacto.senal !== "bajo" || modelo.medianaContacto == null) return undefined;
  return `25 % o más por debajo de la mediana del equipo (${pctConEspacio(modelo.medianaContacto)})`;
}

function TablaDeCarga({
  modelo,
  elegido,
  onElegir,
}: {
  modelo: Modelo;
  elegido: string | null;
  onElegir: (nombre: string) => void;
}) {
  const maximo = Math.max(1, ...modelo.operadores.map((op) => op.asignados));
  const conActividad = modelo.operadores.some((op) => op.diasSinActividad != null);
  const conCortas = modelo.operadores.some((op) => op.cortas != null);
  // Sin regla de contacto ninguna fila tiene tasa: dos columnas de guiones no dicen nada. La causa queda en la
  // ficha del operador, bloque Contacto.
  const conContacto = modelo.operadores.some((op) => op.contacto != null);
  return (
    <div className="mon-ctl-tabla-marco">
      <table className="mon-ctl-tabla">
        <thead>
          <tr>
            <th scope="col">Operador</th>
            <th scope="col" className="is-num">Asignados</th>
            <th scope="col">Llamados</th>
            <th scope="col" className="is-num">Sin llamar</th>
            {conActividad ? <th scope="col" className="is-num" title="Días desde el último intento que registró en la hoja, al corte">Último intento</th> : null}
            <th scope="col" className="is-num">Efectivas hoja</th>
            <th scope="col" className="is-num" title={HOJA_SIN_ENVIO}>Hoja sin envío</th>
            <th scope="col" className="is-num" title={ENVIO_SIN_HOJA}>Envío sin hoja</th>
            {conCortas ? <th scope="col" className="is-num" title={CORTAS}>Cortas</th> : null}
            {conContacto ? (
              <>
                <th
                  scope="col"
                  className="is-num"
                  title={`${CONTACTO}${modelo.medianaContacto == null ? "" : `; el equipo, ${pctConEspacio(modelo.medianaContacto)}`}`}
                >
                  Contacto
                </th>
                <th scope="col" className="is-num" title="Efectivas sobre los llamados con contacto">{"Efectivas\u00a0/ contacto"}</th>
              </>
            ) : null}
            <th
              scope="col"
              className="is-num"
              title={`Promedio de intentos entre sus casos en cola${modelo.medianaIntentos == null ? "" : `; el equipo hace ${decimal(modelo.medianaIntentos)}`}`}
            >
              Intentos por caso
            </th>
          </tr>
        </thead>
        <tbody data-filas-reenvian="" data-clic-delegado="la fila entera reenvía al botón de su primera celda; el teclado entra por ese botón" onClick={alClicDeFilaQueReenvia}>
          {modelo.operadores.map((op) => {
            const activo = op.nombre === elegido;
            // No barre: mucho sin llamar o días sin intentos, frente al equipo (`marcarQuienNoBarre`).
            const altoSinLlamar = op.noBarre;
            return (
              <tr key={op.nombre} className={activo ? "is-activo" : undefined} aria-current={activo ? "true" : undefined}>
                <th scope="row"><button type="button" onClick={() => onElegir(op.nombre)}>{op.nombre}</button></th>
                <td className="is-num">{n(op.asignados)}</td>
                <td className="mon-equipo-llamados">
                  <i aria-hidden="true"><b style={{ width: `${(op.llamados / maximo) * 100}%` }} /></i>
                  <span className="is-num">{n(op.llamados)}</span>
                </td>
                <td className={`is-num mon-equipo-sin-llamar${altoSinLlamar ? " is-alto" : ""}`}>
                  {n(op.sinLlamar)}
                  {altoSinLlamar ? <span className="pulso-sr-only">, no barre su lista</span> : null}
                </td>
                {conActividad ? (
                  <td className={`is-num mon-equipo-ultimo${altoSinLlamar && (op.diasSinActividad ?? 0) >= 2 ? " mon-equipo-sin-llamar is-alto" : ""}`}>{haceDias(op.diasSinActividad)}</td>
                ) : null}
                <td className="is-num" title={`${n(op.efectivasKobo)} en la plataforma`}>{n(op.efectivasHoja)}</td>
                <td className={`is-num${op.hojaSinEnvio ? " mon-equipo-brecha" : ""}`} title={op.hojaSinEnvio ? HOJA_SIN_ENVIO : undefined}>{n(op.hojaSinEnvio)}</td>
                <td className={`is-num${op.envioSinHoja ? " mon-equipo-desactualizada" : ""}`} title={op.envioSinHoja ? ENVIO_SIN_HOJA : undefined}>{n(op.envioSinHoja)}</td>
                {conCortas ? (
                  <td className={`is-num${op.cortas ? " mon-equipo-cortas" : ""}`} title={op.cortas ? "Entrevistas cortas" : undefined}>
                    {n(op.cortas)}
                    {op.cortas ? <span className="pulso-sr-only">, entrevistas cortas</span> : null}
                  </td>
                ) : null}
                {conContacto ? (
                  <>
                    <td className={`is-num${op.contacto?.senal === "bajo" ? " mon-equipo-contacto-bajo" : ""}`} title={tituloDeContacto(op, modelo)}>
                      {pctConEspacio(op.contacto?.tasa ?? null)}
                      {op.contacto?.senal === "bajo" ? <span className="pulso-sr-only">, contacto bajo la mediana del equipo</span> : null}
                    </td>
                    <td className="is-num">{pctConEspacio(op.contacto?.efectivasPorContacto ?? null)}</td>
                  </>
                ) : null}
                <td className={`is-num${op.intensidad === "bajo" ? " mon-equipo-insiste-poco" : ""}`} title={op.intensidad === "bajo" ? "Insiste menos que el equipo" : undefined}>
                  {decimal(op.promedioIntentos)}
                  {op.intensidad === "bajo" ? <span className="pulso-sr-only">, insiste menos que el equipo</span> : null}
                </td>
              </tr>
            );
          })}
          {modelo.sinAsignar ? (
            <tr className="is-sin-asignar">
              <th scope="row" title="Casos sin responsable en la hoja">Sin asignar</th>
              <td className="is-num">{n(modelo.sinAsignar.asignados)}</td>
              <td className="is-num">—</td>
              <td className="is-num">{n(modelo.sinAsignar.asignados)}</td>
              {conActividad ? <td className="is-num">—</td> : null}
              <td className="is-num">0</td>
              <td className="is-num">—</td>
              {/* Sin responsable la hoja no marca efectivas: todo envío efectivo de estos casos es un envío sin hoja. */}
              <td className={`is-num${modelo.sinAsignar.efectivasKobo ? " mon-equipo-desactualizada" : ""}`} title={ENVIO_SIN_HOJA}>{n(modelo.sinAsignar.efectivasKobo)}</td>
              {conCortas ? <td className="is-num">—</td> : null}
              {conContacto ? <><td className="is-num">—</td><td className="is-num">—</td></> : null}
              <td className="is-num">—</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

/** Bloque «Sin barrer» de la ficha: cuántos casos asignados no tienen intento y desde cuándo. */
function SinBarrer({ sinBarrer, disponible }: { sinBarrer: OperadorNoBarrido | null; disponible: boolean }) {
  const atrasados = sinBarrer ? sinBarrer.graves + sinBarrer.avisos : 0;
  // Sin el bloque del motor no hay cifra: «—» y la causa, nunca un 0 que
  // parezca medido (un backend anterior al seguimiento pintaba 0 a todos).
  const cifra = (valor: number) => (disponible ? n(valor) : "—");
  return (
    <section className="mon-equipo-bloque mon-equipo-sin-barrer" aria-label="Casos sin barrer">
      <span className="mon-equipo-sin-barrer-titulo">
        <span className="mon-ctl-antetitulo">Sin barrer</span>
        {sinBarrer && sinBarrer.severidad !== "reciente" ? <ChipDeSeveridad severidad={sinBarrer.severidad} /> : null}
      </span>
      <dl className="mon-equipo-datos">
        <div><dt>Casos asignados sin ningún intento</dt><dd>{cifra(sinBarrer?.casos.length ?? 0)}</dd></div>
        <div><dt>{`Sin barrer hace ${UMBRALES_NO_BARRIDO.aviso} días o más`}</dt><dd>{cifra(atrasados)}</dd></div>
        <div><dt>El más antiguo</dt><dd>{sinBarrer ? diasLegibles(sinBarrer.maxDias) : "—"}</dd></div>
      </dl>
      {disponible ? null : (
        <p className="mon-equipo-status-unico">Sin cálculo de atraso todavía: actualiza los datos para leer los casos sin barrer.</p>
      )}
    </section>
  );
}

/** Bloque "Contacto" de la ficha: si llega a la persona o se queda en el no contesta, frente al equipo. */
function Contacto({ operador, modelo }: { operador: OperadorDeEquipo; modelo: Modelo }) {
  const contacto = operador.contacto;
  return (
    <section className="mon-equipo-bloque" aria-label="Contacto">
      <header className="mon-ctl-panel-cabecera mon-equipo-bloque-cabecera">
        <b title={CONTACTO}>Contacto</b>
      </header>
      {contacto ? (
        <dl className="mon-equipo-datos">
          <div><dt>Llamados con contacto</dt><dd>{n(contacto.contactos)} de {n(contacto.llamados)}</dd></div>
          <div className={contacto.senal === "bajo" ? "is-alerta" : undefined}>
            <dt>Tasa de contacto</dt>
            <dd>
              {pctConEspacio(contacto.tasa)}
              {contacto.senal === "bajo" ? <span className="pulso-sr-only">, 25 % o más por debajo de la mediana del equipo</span> : null}
            </dd>
          </div>
          {modelo.medianaContacto == null ? null : <div><dt>Mediana del equipo</dt><dd>{pctConEspacio(modelo.medianaContacto)}</dd></div>}
          <div><dt>Efectivas por contacto</dt><dd>{pctConEspacio(contacto.efectivasPorContacto)}</dd></div>
        </dl>
      ) : (
        <p className="mon-equipo-status-unico">{causaSinContacto(modelo)}</p>
      )}
    </section>
  );
}

function FichaDelOperador({ operador, modelo, sinBarrer, sinBarrerDisponible }: { operador: OperadorDeEquipo | null; modelo: Modelo; sinBarrer: OperadorNoBarrido | null; sinBarrerDisponible: boolean }) {
  if (!operador) {
    return (
      <aside className="mon-ctl-panel mon-equipo-ficha" aria-label="Ficha del operador">
        <span className="mon-ctl-antetitulo">Operador</span>
        <p>Elige un operador de la tabla.</p>
      </aside>
    );
  }
  const familias = familiasDe(modelo, operador.nombre);
  const total = familias.reduce((suma, item) => suma + item.casos, 0) || 1;
  const orden = FAMILIAS_DEL_CLIENTE.map((item) => item.id);
  const ordenadas = [...familias].sort((a, b) => orden.indexOf(a.familia) - orden.indexOf(b.familia));
  const estados = statusDe(modelo, operador.nombre);
  const iniciales = operador.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]?.toLocaleUpperCase("es")).join("");
  const casosEnStatus = estados.reduce((suma, item) => suma + item.casos, 0);
  // §2a-bis: cada unidad de lectura en su tarjeta — cifras en baldosas, y
  // familias, insistencia y status en bloques con su cabecera.
  return (
    <aside className="mon-ctl-panel mon-equipo-ficha" aria-label={`Ficha de ${operador.nombre}`}>
      <header className="mon-equipo-ficha-titulo">
        <span className="mon-equipo-avatar" aria-hidden="true">{iniciales}</span>
        <span>
          <span className="mon-ctl-antetitulo">Operador</span>
          <b>{operador.nombre}</b>
        </span>
      </header>
      <div className="mon-equipo-cifras">
        <span className="mon-equipo-baldosa">
          <span className="mon-ctl-antetitulo">Asignados</span>
          <b className="is-num">{n(operador.asignados)}</b>
          <small>casos de la hoja</small>
        </span>
        <span className="mon-equipo-baldosa">
          <span className="mon-ctl-antetitulo">Llamados</span>
          <b className="is-num">{n(operador.llamados)}</b>
          <small>{pctConEspacio(operador.asignados ? (operador.llamados / operador.asignados) * 100 : null)} de asignados</small>
        </span>
        <span className="mon-equipo-baldosa is-efectiva">
          <span className="mon-ctl-antetitulo">Efectivas</span>
          <b className="is-num">{n(operador.efectivasHoja)}</b>
          <small title={`${n(operador.efectivasHoja)} en la hoja, ${n(operador.efectivasKobo)} en la plataforma`}>{n(operador.efectivasKobo)} en la plataforma</small>
        </span>
      </div>
      <SinBarrer sinBarrer={sinBarrer} disponible={sinBarrerDisponible} />
      {familias.length ? (
        <section className="mon-equipo-bloque" aria-label="Casos asignados por familia">
          <header className="mon-ctl-panel-cabecera mon-equipo-bloque-cabecera">
            <b>Casos por familia</b>
            <span>{n(total)} casos</span>
          </header>
          <span className="mon-equipo-familias-barra" aria-hidden="true">
            {ordenadas.map((item) => (
              <i key={item.familia} className={`is-${item.familia}`} style={{ width: `${(item.casos / total) * 100}%` }} />
            ))}
          </span>
          <dl className="mon-equipo-familias-leyenda">
            {ordenadas.map((item) => (
              <div key={item.familia} className={`is-${item.familia}`}>
                <dt><i aria-hidden="true" />{ETIQUETA.get(item.familia)}</dt>
                <dd>{n(item.casos)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      <Contacto operador={operador} modelo={modelo} />
      <section className="mon-equipo-bloque" aria-label="Insistencia">
        <header className="mon-ctl-panel-cabecera mon-equipo-bloque-cabecera">
          <b>Insistencia</b>
        </header>
        <dl className="mon-equipo-datos">
          <div><dt>Casos en cola</dt><dd>{n(operador.reintentables)}</dd></div>
          <div><dt>No contesta</dt><dd>{n(operador.noContesta)}</dd></div>
          <div className={operador.intensidad === "bajo" ? "is-alerta" : undefined}><dt>Intentos por caso en cola</dt><dd>{decimal(operador.promedioIntentos)}</dd></div>
          {modelo.medianaIntentos == null ? null : <div><dt>Mediana del equipo</dt><dd>{decimal(modelo.medianaIntentos)}</dd></div>}
          <div><dt>Sin efectiva entre los llamados</dt><dd>{pctConEspacio(operador.pctSinEfectiva)}</dd></div>
        </dl>
      </section>
      <section className="mon-equipo-bloque" aria-label="Hoja frente a la plataforma">
        <header className="mon-ctl-panel-cabecera mon-equipo-bloque-cabecera">
          <b>Hoja frente a la plataforma</b>
        </header>
        <dl className="mon-equipo-datos">
          <div className={operador.hojaSinEnvio ? "is-alerta" : undefined}><dt>Status Efectivo sin envío</dt><dd>{n(operador.hojaSinEnvio)}</dd></div>
          <div className={operador.envioSinHoja ? "is-desactualizada" : undefined}><dt>Envíos sin marcar en la hoja</dt><dd>{n(operador.envioSinHoja)}</dd></div>
        </dl>
      </section>
      <section className="mon-equipo-bloque mon-equipo-status" aria-label="Status en la hoja">
        <header className="mon-ctl-panel-cabecera mon-equipo-bloque-cabecera">
          <b>Status en la hoja</b>
          <span>{n(casosEnStatus)} casos</span>
        </header>
        <ul>
          {estados.map((item) => (
            <li key={item.status} className={`is-${item.familia}`}>
              <span className="mon-equipo-status-nombre">
                <span>{item.status}</span>
                {item.porRegla ? <em className="mon-ctl-por-regla">{rotuloDeRegla(item.familia)}</em> : null}
              </span>
              <i aria-hidden="true"><b style={{ width: `${(item.casos / total) * 100}%` }} /></i>
              <strong className="is-num">{n(item.casos)}</strong>
            </li>
          ))}
        </ul>
        {estados.length === 1 ? (
          <p className="mon-equipo-status-unico">Sus {n(estados[0].casos)} casos están en "{estados[0].status}".</p>
        ) : null}
      </section>
    </aside>
  );
}

/**
 * Control › Equipo: cómo rinde cada responsable. «Carga» con la producción y
 * la diferencia con la plataforma en los dos sentidos, ordenada por alerta; "Estados por operador" con la matriz de desvíos.
 * A la derecha, la ficha del operador elegido (`foco`). Sin acciones: la
 * asignación se cambia en la hoja del equipo.
 */
export function Equipo({
  reports,
  state,
}: {
  reports: MonitoreoAcreditacionReports;
  state: MonitoreoState | null | undefined;
}) {
  const reglas = state?.config?.operational_model?.state_rules;
  const noBarridos = useMemo(() => construirNoBarridos(reports, state?.synced_at), [reports, state?.synced_at]);
  // El último intento de cada operador (No barridos) entra al orden: quien lleva días sin llamar sube.
  const actividad = useMemo(
    () => (noBarridos.clave === "lista" ? actividadDelEquipo(noBarridos.operadores, diaLocal(state?.synced_at)) : null),
    [noBarridos, state?.synced_at],
  );
  const modelo = useMemo(() => construirEquipo({ reports, reglas: reglas ?? [], actividad }), [reports, reglas, actividad]);
  const panel = usePanelDireccionable(PANEL_ESTADOS);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const elegido = modelo.operadores.find((op) => op.nombre === foco) ?? modelo.operadores[0] ?? null;
  const equipo = resumenDeEquipo(modelo.operadores.map((op) => op.nombre));
  const hayRotulo = useHayRotulo();

  return (
    <div className="mon-equipo" data-qa-geometry-group="telefonico-control-equipo" data-qa-geometry-contract="intrinsic">
      <section className="mon-ctl-panel mon-equipo-tabla-panel" aria-label="Rendimiento del equipo" {...panel.props}>
        {/* §2a-bis: el rótulo de la pestaña, con sus chips, encabeza la tarjeta; debajo, su vista. */}
        {hayRotulo ? <header className="mon-ctl-panel-cabecera mon-tel-cabecera-rotulo"><RotuloDePestana /></header> : null}
        <header className="mon-ctl-panel-cabecera">
          <b>{panel.abierto ? "Estados por operador" : "Carga por operador"}</b>
          {/* «operadores», como la columna, la ficha y el chip de la cabecera: la misma gente no cambia de nombre en la tarjeta. */}
          <span>{equipo.etiqueta.replace(/\bresponsables?\b/, equipo.personas === 1 ? "operador" : "operadores")}</span>
          {/* Segmentado del kit, como el resto de los selectores dentro de una tarjeta. */}
          <GlidingTabList
            activeKey={panel.abierto ? "estados" : "carga"}
            mode="tabs"
            className="pulso-segmentado is-compacto mon-equipo-vistas"
            role="radiogroup"
            aria-label="Vista del equipo"
            onRovingKeyChange={(key) => { if (key === "estados") panel.abrir(); else if (key === "carga") panel.cerrar(); }}
          >
            <button type="button" role="radio" data-gliding-key="carga" aria-checked={!panel.abierto} onClick={panel.cerrar}>Carga</button>
            <button type="button" role="radio" data-gliding-key="estados" aria-checked={panel.abierto} onClick={panel.abrir}>Estados por operador</button>
          </GlidingTabList>
        </header>
        {panel.abierto ? (
          <EquipoMatriz matriz={modelo.matriz} elegido={elegido?.nombre ?? null} onElegir={(nombre) => escribirFoco(nombre)} />
        ) : (
          // Qué miden "Hoja sin envío", "Envío sin hoja" e "Intentos por caso" va en el tooltip de su columna.
          <TablaDeCarga modelo={modelo} elegido={elegido?.nombre ?? null} onElegir={(nombre) => escribirFoco(nombre)} />
        )}
      </section>
      <FichaDelOperador
        operador={elegido}
        modelo={modelo}
        sinBarrer={noBarridos.clave === "lista" ? noBarridos.operadores.find((op) => op.nombre === elegido?.nombre) ?? null : null}
        sinBarrerDisponible={noBarridos.clave === "lista"}
      />
    </div>
  );
}
