import { useMemo } from "react";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { ListChecks, Loader2, Save } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import { ACREDITACION_ORDEN_FAMILIAS, acreditacionEtiquetaDeFamilia } from "../../../estados/familiasDeLlamada";
import type { AcreditacionFamiliaLlamada } from "../../../estados/familiasDeLlamada";
import { PaletaDeFamilias } from "../../../estados/PaletaDeFamilias";
import { useDeclaracionDeEstados } from "../../../estados/useDeclaracionDeEstados";
import { FAMILIAS_DEL_CLIENTE } from "../control/familiasDelCliente";
import { casosDeCola } from "../control/insistenciaModel";
import { filasDeBloque } from "../navegacion/bloques";
import { entradasDeEstatus, filasDeEstados, intentosDeLaCola, sinReglaDelMotor } from "./estadosModel";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import "../control/controlTelefonico.css";
import "./insumosTelefonico.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";

const ETIQUETA_DEL_MOTOR = Object.fromEntries(FAMILIAS_DEL_CLIENTE.map((familia) => [familia.id, familia.etiqueta]));

function n(valor: number) {
  return formatoConteo(valor);
}

/** `status_from_rules` vive en el perfil pero no en su tipo del frontend. */
function reglasEncendidas(state: MonitoreoState | null | undefined) {
  const perfil = state?.config?.monitoreo_profile as unknown as Record<string, unknown> | undefined;
  return perfil?.status_from_rules === true;
}

/**
 * Insumos › Estados: el vocabulario de status de la hoja del equipo. Se edita
 * lo mismo que hoy —la familia y el color que guarda el definidor— y al lado,
 * en lectura, la familia con la que el motor cuenta cada status (P18: son dos
 * vocabularios y no se reconcilian aquí). A la derecha, si el proyecto cuenta
 * con sus reglas, los intentos que registra la hoja para la cola, que se
 * informan: la app no marca casos agotados (decisión del 2026-11-17).
 */
export function Estados({
  reports,
  state,
  onStateChange,
  onIrA,
}: {
  reports: MonitoreoAcreditacionReports;
  state: MonitoreoState | null | undefined;
  onStateChange?: (state: MonitoreoState) => void;
  onIrA: (seccion: string, pestana: string) => void;
}) {
  const entradas = useMemo(() => entradasDeEstatus(reports), [reports]);
  const declaracion = useDeclaracionDeEstados({ entradas, config: state?.config, onStateChange });
  const reglas = state?.config?.operational_model?.state_rules;
  const filas = useMemo(() => filasDeEstados(declaracion.detectados, reglas ?? []), [declaracion.detectados, reglas]);
  const sinRegla = sinReglaDelMotor(filas);
  const intentos = useMemo(() => intentosDeLaCola(casosDeCola(filasDeBloque(reports, ["cola_insistencia"]))), [reports]);
  const enCola = intentos.reduce((suma, tramo) => suma + tramo.casos, 0);
  const maximo = Math.max(1, ...filas.map((fila) => fila.value));
  const maximoIntentos = Math.max(1, ...intentos.map((tramo) => tramo.casos));
  const encendidas = reglasEncendidas(state);
  const hayRotulo = useHayRotulo();

  if (!entradas.length) {
    return (
      <section className="mon-ctl-panel is-vacio" aria-label="Estados">
        <header className="mon-ctl-panel-cabecera">{hayRotulo ? <RotuloDePestana /> : <b>Estados</b>}</header>
        <EstadoVacio
          tamano="normal"
          icono={<ListChecks size={18} />}
          titulo="Sin estados que leer"
          descripcion="Conecta la hoja de barrido en Insumos, Fuentes, o actualiza el corte."
          accion={<button type="button" className="mon-insumos-boton" onClick={() => onIrA("insumos", "fuentes")}>Ir a Fuentes</button>}
        />
      </section>
    );
  }

  return (
    <div className="mon-insumos mon-estados" data-qa-geometry-group="telefonico-insumos-estados" data-qa-geometry-contract="intrinsic">
      <section className="mon-ctl-panel mon-estados-vocabulario" aria-label="Vocabulario de estados" data-qa-geometry-capacity="owned">
        {/* §2a-bis: el rótulo de la pestaña encabeza su primera tarjeta. */}
        {hayRotulo ? <header className="mon-insumos-cabecera mon-tel-cabecera-rotulo"><RotuloDePestana /></header> : null}
        <header className="mon-insumos-cabecera">
          <strong>Vocabulario de estados</strong>
          <span>
            {declaracion.sinConfirmar
              ? `${n(declaracion.sinConfirmar)} de ${n(filas.length)} sin confirmar`
              : `${n(filas.length)} confirmados`}
          </span>
          <button
            type="button"
            className="mon-insumos-boton is-primario"
            disabled={!declaracion.sucio || declaracion.guardando || !declaracion.puedeGuardar}
            onClick={() => { void declaracion.guardar(); }}
          >
            {declaracion.guardando ? <Loader2 size={14} className="pulso-spin" /> : <Save size={14} />}
            <span>{declaracion.guardando ? "Guardando…" : "Confirmar estados"}</span>
          </button>
        </header>
        {declaracion.error ? <NotaDelModo tono="error" estado className="mon-insumos-error">{declaracion.error}</NotaDelModo> : null}
        <div className="mon-ctl-tabla-marco mon-estados-marco">
          <table className="mon-ctl-tabla mon-estados-tabla">
            <thead>
              <tr>
                <th scope="col">Valor en la hoja</th>
                <th scope="col" className="is-num">Casos</th>
                <th scope="col">Familia en los gráficos</th>
                <th scope="col">Regla</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => {
                const familia = declaracion.familiaDe(fila.crudo, fila.familia);
                return (
                  <tr key={fila.crudo} className={fila.conRegla || fila.motor === "sin-llamar" ? undefined : "is-sin-regla"}>
                    <th scope="row">
                      {/* Tal cual lo escribió el cliente, erratas incluidas: es la llave del cruce. */}
                      <b>{fila.crudo}</b>
                      <small>{declaracion.cambiado(fila.crudo) ? "Cambiado, sin confirmar" : fila.confirmado ? "Confirmado" : "Detectado"}</small>
                    </th>
                    <td className="is-num">
                      <div className="mon-estados-casos">
                        <i aria-hidden="true"><i style={{ width: `${Math.max(2, (fila.value / maximo) * 100)}%` }} /></i>
                        <span>{n(fila.value)}</span>
                      </div>
                    </td>
                    <td>
                      <div className="mon-estados-familia-campo">
                        <span className="mon-estados-familia-muestra" aria-hidden="true" style={{ background: declaracion.colorDe(familia) }} />
                        <select
                          className="mon-estados-familia"
                          value={familia}
                          onChange={(event) => {
                            // El valor se lee antes de actualizar el borrador.
                            const elegida = event.currentTarget.value as AcreditacionFamiliaLlamada;
                            declaracion.asignar(fila.crudo, elegida);
                          }}
                          aria-label={`Familia de ${fila.crudo}`}
                        >
                          {ACREDITACION_ORDEN_FAMILIAS.map((opcion) => (
                            <option key={opcion} value={opcion}>{acreditacionEtiquetaDeFamilia(opcion)}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td>
                      {fila.conRegla || fila.motor === "sin-llamar" ? (
                        <span className={`mon-estados-motor${fila.difiere ? " is-difiere" : ""}`} title={fila.difiere ? "La familia elegida para los gráficos no coincide con la regla del proyecto para este status." : undefined}>
                          {ETIQUETA_DEL_MOTOR[fila.motor]}
                          {fila.difiere ? <em>difiere</em> : null}
                        </span>
                      ) : (
                        <EstadoChip label="sin regla" tone="warn" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mon-insumos-lateral" data-qa-geometry-group="telefonico-insumos-estados-lateral" data-qa-geometry-contract="intrinsic">
        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Reglas de estados">
          <div className="mon-insumos-fila">
            <b>Reglas de estados</b>
            <EstadoChip label={encendidas ? "Encendidas" : "Apagadas"} tone={encendidas ? "success" : "neutral"} />
          </div>
          <p title={encendidas ? undefined : "Se encienden por proyecto"}>
            {encendidas ? "Cada estado se cuenta con la regla declarada en el proyecto." : "Los estados se cuentan con el vocabulario fijo de la app."}
          </p>
          {sinRegla.valores ? (
            <div className="mon-insumos-aviso">
              <strong>{n(sinRegla.valores)} {sinRegla.valores === 1 ? "valor" : "valores"} sin regla, {n(sinRegla.casos)} {sinRegla.casos === 1 ? "caso" : "casos"}</strong>
              <p>{sinRegla.nombres.join(", ")}.</p>
            </div>
          ) : null}
        </section>

        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Intentos que registra la hoja">
          <header className="mon-ctl-panel-cabecera"><b>Intentos que registra la hoja</b></header>
          {enCola ? (
            <>
              <p title="Según la columna Intentos de la hoja, que es el total acumulado">{n(enCola)} casos en la cola</p>
              <ul className="mon-insumos-barras">
                {intentos.map((tramo) => (
                  <li key={tramo.etiqueta}>
                    <span>{tramo.etiqueta}</span>
                    <i aria-hidden="true"><i style={{ width: `${tramo.casos ? Math.max(2, (tramo.casos / maximoIntentos) * 100) : 0}%` }} /></i>
                    <strong className="is-num">{n(tramo.casos)}</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p title="Actualiza para leer los intentos">El corte no trae la cola de insistencia</p>
          )}
          {/* El aviso va dentro de la tarjeta de los intentos, que es de lo que habla. */}
          <NotaDelModo tono="neutro" className="mon-insumos-nota-modo">
            Los intentos se informan. Cerrar un caso lo decide el supervisor en la hoja.
          </NotaDelModo>
        </section>

        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Color de cada familia">
          <header className="mon-ctl-panel-cabecera"><b>Color de cada familia</b></header>
          <PaletaDeFamilias colorDe={declaracion.colorDe} colorear={declaracion.colorear} />
        </section>

      </div>
    </div>
  );
}
