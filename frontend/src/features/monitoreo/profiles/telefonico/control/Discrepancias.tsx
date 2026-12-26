import { formatDate } from "../formato";
import { useMemo, useRef, useState } from "react";
import { Check, Clipboard, Download, GitCompareArrows, Loader2, Save } from "../../../../../vendor/lucide-react";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import { apiMonitoreoTelefonicoDecidirDiscrepancia, type DecisionDeDiscrepancia } from "../../../../../api/monitoreoTelefonico";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { ConflictosDeEnlace } from "./ConflictosDeEnlace";
import {
  casosDeDiscrepancia,
  conflictosDeEnlace,
  csvParaElEquipo,
  porResponsable,
  queDice,
  resumenDeDiscrepancias,
  cuentaDeLaTabla,
  textoParaElEquipo,
  type CasoDeDiscrepancia,
  fueraDeLaBase,
  rotuloDeDecision,
  SIN_RESPONSABLE,
} from "./discrepanciasModel";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import { apiMonitoreoAcreditacionCaseReconciliation } from "../../../../../api/monitoreo";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import { AccionesDeSeleccion } from "../../../../../components/seleccion/AccionesDeSeleccion";
import { CasillaDeSeleccion } from "../../../../../components/seleccion/CasillaDeSeleccion";
import { useSeleccionDeFilas } from "../../../../../components/seleccion/useSeleccionDeFilas";
import { useAccionesDeSupervision } from "./accionesDeSupervision";
import { MarcarParaSupervisar } from "./MarcarParaSupervisar";
import { useMarcadosDeSupervision } from "./marcadosDeSupervision";
import "./controlTelefonico.css";
import "./discrepancias.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { copiarTexto } from "../../../../../lib/portapapeles";
import { archivoCsv } from "../../../../../components/entregables/archivoLocal";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../entregas/useEntrega";
import { alClicDeFilaQueReenvia } from "../../../../../components/filaQueReenvia";

const TODOS = "";

function n(valor: number) {
  return formatoConteo(valor);
}

function fechaHora(iso: string) {
  return iso ? formatDate(iso) : "";
}

/**
 * Control › Discrepancias (T9): los casos en que Kobo y la hoja de barrido no
 * dicen lo mismo, en los dos sentidos (P2), agrupados por responsable para
 * avisar al equipo (copiar o exportar). A la derecha, el caso elegido y la
 * decisión «Cuenta / No cuenta» con nota; mientras no se decide, la efectiva
 * cuenta (P1). «La hoja dice Efectivo sin Kobo» se lista para avisar, pero se
 * resuelve en Avisos (P3): no hay envío que decidir.
 */
export function Discrepancias({
  reports,
  state,
  onStateChange,
}: {
  reports: MonitoreoAcreditacionReports;
  state: MonitoreoState | null | undefined;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const perfil = state?.config?.monitoreo_profile;
  const vigentes = useMemo(() => casosDeDiscrepancia(reports, perfil), [reports, perfil]);
  const resumen = resumenDeDiscrepancias(vigentes);
  const conflictos = useMemo(() => conflictosDeEnlace(reports, perfil?.enumerator_equivalences ?? []), [reports, perfil]);
  const grupos = useMemo(() => porResponsable(vigentes), [vigentes]);
  const [responsable, setResponsable] = useState<string>(TODOS);
  const [aviso, setAviso] = useState<{ tono: "exito" | "error"; texto: string } | null>(null);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const csv = useEntrega("Discrepancias entre la plataforma y la hoja", { formato: "csv", articulo: "las" });
  const visibles = responsable === TODOS ? grupos.flatMap((grupo) => grupo.casos) : grupos.find((grupo) => grupo.responsable === responsable)?.casos ?? [];
  const elegido = vigentes.find((caso) => caso.codigo === foco) ?? visibles[0] ?? null;
  const gruposParaAvisar = responsable === TODOS ? grupos : grupos.filter((grupo) => grupo.responsable === responsable);
  const hayRotulo = useHayRotulo();
  const marco = useRef<HTMLDivElement>(null);
  const seleccion = useSeleccionDeFilas(visibles.map((caso) => caso.codigo));
  const acciones = useAccionesDeSupervision(seleccion.elegidas);

  const copiar = async () => {
    try {
      await copiarTexto(textoParaElEquipo(gruposParaAvisar));
      setAviso({ tono: "exito", texto: "Lista copiada: pégala en el chat del equipo." });
    } catch {
      setAviso({ tono: "error", texto: 'No se pudo copiar; usa "Exportar CSV".' });
    }
  };

  if (!vigentes.length) {
    const vacio = (
      <section className="mon-ctl-panel is-vacio" aria-label="Discrepancias" data-qa-geometry-capacity="owned">
        {hayRotulo ? <header className="mon-ctl-panel-cabecera"><RotuloDePestana /></header> : null}
        <EstadoVacio
          tamano="normal"
          icono={<GitCompareArrows size={22} />}
          titulo="La plataforma y la hoja dicen lo mismo"
          descripcion='Ninguna efectiva de la plataforma sin "Efectivo" en la hoja ni "Efectivo" en la hoja sin envío en la plataforma en este corte.'
        />
      </section>
    );
    if (!conflictos.length) return vacio;
    return (
      <div className="mon-dsc-solo-enlace" data-qa-geometry-group="telefonico-control-discrepancias" data-qa-geometry-contract="intrinsic">
        {vacio}
        <ConflictosDeEnlace conflictos={conflictos} />
      </div>
    );
  }

  return (
    <div className="mon-dsc" data-qa-geometry-group="telefonico-control-discrepancias" data-qa-geometry-contract="intrinsic">
      <div className="mon-dsc-izquierda">
        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Tipos de discrepancia">
          {/* §2a-bis: el rótulo de la pestaña encabeza su primera tarjeta. */}
          {hayRotulo ? <header className="mon-tel-rotulo-de-tarjeta"><RotuloDePestana /></header> : null}
          <span
            className="mon-ctl-antetitulo"
            title='Mientras no se decide, la efectiva de la plataforma cuenta en el avance. "Efectivo" sin envío se sigue en Avisos.'
          >
            Tipos de discrepancia
          </span>
          <dl className="mon-dsc-cifras">
            <div><dt>Efectiva en la plataforma, sin efectiva en la hoja</dt><dd className="is-num">{n(resumen.koboSinHoja)}</dd></div>
            <div><dt>Efectiva en la hoja, sin envío en la plataforma</dt><dd className="is-num">{n(resumen.hojaSinKobo)}</dd></div>
            {conflictos.length ? <div><dt>Enlace con otro código escrito</dt><dd className="is-num">{n(conflictos.length)}</dd></div> : null}
          </dl>
        </section>

        <section className="mon-ctl-panel mon-dsc-avisar" aria-label="Avisar al equipo" data-qa-geometry-capacity="owned">
          <header className="mon-ctl-panel-cabecera">
            <b>Avisar al equipo</b>
            <span>{n(grupos.length)} {grupos.length === 1 ? "responsable" : "responsables"}</span>
          </header>
          <ul className="mon-dsc-responsables">
            <li>
              <button type="button" className={responsable === TODOS ? "is-activo" : undefined} aria-pressed={responsable === TODOS} onClick={() => setResponsable(TODOS)}>
                <span>Todos</span><strong className="is-num">{n(vigentes.length)}</strong>
              </button>
            </li>
            {grupos.map((grupo) => (
              <li key={grupo.responsable}>
                <button
                  type="button"
                  className={responsable === grupo.responsable ? "is-activo" : undefined}
                  aria-pressed={responsable === grupo.responsable}
                  onClick={() => setResponsable(grupo.responsable)}
                >
                  <span>{grupo.responsable}</span><strong className="is-num">{n(grupo.casos.length)}</strong>
                </button>
              </li>
            ))}
          </ul>
          <footer className="mon-dsc-acciones">
            <button type="button" className="mon-insumos-boton" onClick={() => { void copiar(); }} disabled={!visibles.length}>
              <Clipboard size={14} /> Copiar para el equipo
            </button>
            <button
              type="button"
              className="mon-insumos-boton"
              disabled={!visibles.length || csv.enCurso}
              onClick={() => { void csv.ejecutar(async () => archivoCsv(csvParaElEquipo(visibles), "discrepancias-plataforma-hoja.csv")); }}
            >
              <Download size={14} /> Exportar CSV
            </button>
            {aviso ? <NotaDelModo estado tono={aviso.tono} className="mon-dsc-aviso">{aviso.texto}</NotaDelModo> : null}
            <EntregaEnBloque entrega={csv} />
          </footer>
        </section>
      </div>

      <div className="mon-dsc-centro-columna">
      <section className="mon-ctl-panel mon-dsc-centro" aria-label="Casos que no coinciden" data-qa-geometry-capacity="owned">
        <header className="mon-ctl-panel-cabecera">
          <b>{responsable === TODOS ? "Casos que no coinciden" : `Casos de ${responsable}`}</b>
          <span>{cuentaDeLaTabla(resumenDeDiscrepancias(visibles))}</span>
        </header>
        <div className="mon-ctl-tabla-marco mon-dsc-marco" ref={marco}>
          <table className="mon-ctl-tabla mon-dsc-tabla">
            {/* Anchos declarados (L28): con cinco nombres largos la Decisión
                quedaba fuera del marco a 1440. */}
            <colgroup>
              <col className="is-casilla" />
              <col className="is-codigo" />
              <col className="is-hoja" />
              <col className="is-kobo" />
              <col className="is-responsable" />
              <col className="is-decision" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="is-casilla"><CasillaDeSeleccion seleccion={seleccion} nombre="Seleccionar los casos de la tabla" /></th>
                <th scope="col">Código</th>
                <th scope="col">Hoja</th>
                <th scope="col">Plataforma</th>
                {/* Responsable de la hoja y, debajo, el enumerador del envío en
                  * Kobo: en dos columnas, a 1280 las dos cabeceras se salían de
                  * su celda y los nombres quedaban en «Fabio In…». */}
                <th scope="col" title="Responsable en la hoja y, debajo, el operador del envío si es otro">Responsable</th>
                <th scope="col" title="Cómo cuenta el caso hasta que el supervisor decida">Mientras tanto</th>
              </tr>
            </thead>
            <tbody data-filas-reenvian="" data-clic-delegado="la fila entera reenvía al botón de su primera celda; el teclado entra por ese botón" onClick={alClicDeFilaQueReenvia}>
              {visibles.map((caso) => (
                <tr key={`${caso.sentido}-${caso.codigo}`} className={[caso.codigo === elegido?.codigo ? "is-activo" : "", seleccion.esta(caso.codigo) ? "is-seleccionada" : ""].filter(Boolean).join(" ") || undefined} aria-current={caso.codigo === elegido?.codigo ? "true" : undefined}>
                  <td className="is-casilla"><CasillaDeSeleccion seleccion={seleccion} clave={caso.codigo} nombre={`Seleccionar ${caso.codigo}`} /></td>
                  <th scope="row">
                    <button type="button" className="mon-dsc-codigo" onClick={() => escribirFoco(caso.codigo)}>{caso.codigo}</button>
                    {/* proGres bajo el código: en una columna propia la decisión quedaba cortada a 1440. */}
                    {caso.progres ? <small className="mon-dsc-progres" title={`proGres ${caso.progres}`}>{caso.progres}</small> : null}
                  </th>
                  {/* La hoja y Kobo en dos celdas: cada una dice su dato, sin frase
                      que los encadene. La lectura completa va en el tooltip. */}
                  <td className="mon-dsc-una-linea" title={queDice(caso)}>{caso.hojaDice || (caso.sentido === "hoja_sin_kobo" ? "Efectivo" : "Sin estado")}</td>
                  <td className="mon-dsc-una-linea" title={queDice(caso)}>{caso.sentido === "hoja_sin_kobo" ? "Sin envío" : "Efectiva"}</td>
                  <td className="mon-dsc-quien">
                    <span className="mon-dsc-una-linea" title={caso.responsable}>{caso.responsable || "—"}</span>
                    {/* El operador del envío solo si no es el responsable de la hoja: repetir el mismo nombre no dice nada. */}
                    {caso.operador && (caso.enumeradorDistinto || caso.responsable === SIN_RESPONSABLE) ? (
                      <small
                        className={`mon-dsc-una-linea${caso.enumeradorDistinto ? " mon-dsc-distinto" : ""}`}
                        title={caso.enumeradorDistinto
                          ? `Envió ${caso.operador} (usuario ${caso.enumerador} en la plataforma), que no es el responsable de la hoja`
                          : `Envió ${caso.operador} (usuario ${caso.enumerador} en la plataforma)`}
                      >
                        Operador: {caso.operador}
                      </small>
                    ) : null}
                  </td>
                  <td>
                    <span className={`mon-dsc-decision is-${caso.sentido === "hoja_sin_kobo" ? "avisos" : fueraDeLaBase(caso) && caso.decision === "pendiente" ? "no_cuenta" : caso.decision}`}>
                      {rotuloDeDecision(caso)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <AccionesDeSeleccion seleccion={seleccion} acciones={acciones} unidad={["caso", "casos"]} marco={marco} />
        </div>
      </section>
      <ConflictosDeEnlace conflictos={conflictos} />
      </div>

      <FichaDeDiscrepancia caso={elegido} state={state} onStateChange={onStateChange} />
    </div>
  );
}

function FichaDeDiscrepancia({
  caso,
  state,
  onStateChange,
}: {
  caso: CasoDeDiscrepancia | null;
  state: MonitoreoState | null | undefined;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const [borrador, setBorrador] = useState<{ codigo: string; decision: DecisionDeDiscrepancia | ""; nota: string }>({ codigo: "", decision: "", nota: "" });
  const [envio, setEnvio] = useState<{ guardando: boolean; error: string; hecho: boolean }>({ guardando: false, error: "", hecho: false });
  useMarcadosDeSupervision();
  if (!caso) {
    return (
      <aside className="mon-ctl-panel mon-dsc-ficha is-vacia" aria-label="Caso por revisar" data-qa-geometry-capacity="owned">
        <span className="mon-ctl-antetitulo">Caso por revisar</span>
        <p>Elige un caso de la lista.</p>
      </aside>
    );
  }
  const actual = borrador.codigo === caso.codigo ? borrador : { codigo: caso.codigo, decision: "" as const, nota: "" };
  const decidible = caso.sentido === "kobo_sin_hoja" && Boolean(caso.responseId);
  const guardar = async () => {
    if (!actual.decision || !actual.nota.trim()) return;
    setEnvio({ guardando: true, error: "", hecho: false });
    try {
      const result = await apiMonitoreoTelefonicoDecidirDiscrepancia({
        response_id: caso.responseId, codpulso: caso.codigo, decision: actual.decision, note: actual.nota.trim(),
      });
      onStateChange?.(result.state);
      setEnvio({ guardando: false, error: "", hecho: true });
      setBorrador({ codigo: "", decision: "", nota: "" });
      const { responseId: response_id, codigo: codpulso, decision: anterior, nota: note } = caso;
      avisarConDeshacer(`Caso ${codpulso}: ${actual.decision === "cuenta" ? "cuenta" : "no cuenta"}`, async () => {
        const vuelta = anterior === "pendiente"
          ? await apiMonitoreoAcreditacionCaseReconciliation({ response_id, action: "undo" })
          : await apiMonitoreoTelefonicoDecidirDiscrepancia({ response_id, codpulso, decision: anterior, note });
        onStateChange?.(vuelta.state);
      });
    } catch (error) {
      setEnvio({ guardando: false, error: (error as Error).message, hecho: false });
    }
  };

  return (
    <aside className="mon-ctl-panel mon-dsc-ficha" aria-label={`Caso ${caso.codigo}`}>
      <header className="mon-dsc-ficha-cabecera">
        <span className="mon-ctl-antetitulo">Caso por revisar</span>
        <b className="is-num">{caso.codigo}</b>
        {caso.progres ? <small>proGres {caso.progres}</small> : null}
      </header>
      <section className="mon-dsc-ficha-bloque" aria-label="Lo que dice la hoja">
        <span className="mon-ctl-antetitulo">La hoja de barrido</span>
        <dl>
          <div><dt>Estado en la hoja</dt><dd>{caso.hojaDice || "—"}</dd></div>
          <div><dt>Responsable</dt><dd>{caso.responsable}</dd></div>
          <div><dt>Fecha</dt><dd>{caso.fechaHoja || "—"}</dd></div>
        </dl>
      </section>
      <section className="mon-dsc-ficha-bloque" aria-label="Lo que dice la plataforma">
        <span className="mon-ctl-antetitulo">La plataforma</span>
        <dl>
          <div><dt>Envío</dt><dd>{caso.sentido === "hoja_sin_kobo" ? "Sin envío" : caso.fechaKobo || "Efectiva"}</dd></div>
          <div><dt>Operador</dt><dd className={caso.enumeradorDistinto ? "mon-dsc-distinto" : undefined} title={caso.enumerador ? `Usuario ${caso.enumerador} en la plataforma` : undefined}>{caso.operador || "—"}</dd></div>
        </dl>
      </section>
      <section className="mon-dsc-ficha-bloque mon-dsc-decidir" aria-label="Decisión del supervisor">
        <span className="mon-ctl-antetitulo">Decisión del supervisor</span>
        {decidible ? (
          <>
            <p className="mon-dsc-estado">
              Ahora: <b>{rotuloDeDecision(caso)}</b>
              {caso.decididoEl ? ` (${fechaHora(caso.decididoEl)})` : ""}
            </p>
            {caso.nota ? <p className="mon-dsc-nota-guardada">"{caso.nota}"</p> : null}
            <div className="mon-dsc-opciones" role="radiogroup" aria-label="Decisión">
              {(["cuenta", "no_cuenta"] as const).map((opcion) => (
                <button
                  key={opcion}
                  type="button"
                  role="radio"
                  aria-checked={actual.decision === opcion}
                  className={actual.decision === opcion ? "is-activo" : undefined}
                  onClick={() => setBorrador({ ...actual, decision: opcion })}
                >
                  {opcion === "cuenta" ? "Cuenta" : "No cuenta"}
                </button>
              ))}
            </div>
            <label className="mon-dsc-nota">
              <span>Nota</span>
              <textarea
                rows={3}
                value={actual.nota}
                placeholder="Por qué: lo que dijo el responsable o la persona"
                onChange={(event) => setBorrador({ ...actual, nota: event.currentTarget.value })}
              />
            </label>
            <button
              type="button"
              className="mon-insumos-boton is-primario"
              disabled={!actual.decision || !actual.nota.trim() || envio.guardando}
              onClick={() => { void guardar(); }}
            >
              {envio.guardando ? <Loader2 size={14} className="pulso-spin" /> : envio.hecho ? <Check size={14} /> : <Save size={14} />}
              <span>{envio.guardando ? "Guardando…" : "Guardar decisión"}</span>
            </button>
            {envio.error ? <NotaDelModo tono="error" estado>{envio.error}</NotaDelModo> : null}
            <p className="mon-dsc-pie" title='Se guarda con la fecha y la nota. "No cuenta" la saca del avance al actualizar.'>Se guarda en el proyecto</p>
          </>
        ) : caso.sentido === "hoja_sin_kobo" ? (
          <NotaDelModo tono="aviso">
            <span title="El caso sigue en Avisos hasta que llegue su envío o se corrija la hoja">Sin envío en la plataforma: se sigue en Avisos</span>
          </NotaDelModo>
        ) : (
          <NotaDelModo tono="neutro"><span title="Actualiza para decidir">El corte no trae su envío de la plataforma</span></NotaDelModo>
        )}
      </section>
      <section className="mon-dsc-ficha-bloque" aria-label="Supervisión">
        <span className="mon-ctl-antetitulo">Supervisión</span>
        <MarcarParaSupervisar codigo={caso.codigo} />
      </section>
      {state?.config ? null : <NotaDelModo tono="neutro">Sin configuración cargada.</NotaDelModo>}
    </aside>
  );
}
