import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardCheck, Loader2, X } from "../../../../../vendor/lucide-react";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import type { CorteElegido, RondaDeSupervisionApi } from "../../../../../api/monitoreoTelefonico";
import { useFoco } from "../../../../../lib/navegacion/useFoco";
import { corteDelFoco } from "./corteDelFoco";
import { apiMonitoreoState } from "../../../../../api/monitoreo";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { DialogoNuevaRonda } from "./DialogoNuevaRonda";
import { DialogoPublicarRonda } from "./DialogoPublicarRonda";
import { RondasDeSupervision, PANEL_NUEVA_RONDA, PANEL_PUBLICAR_RONDA } from "./RondasDeSupervision";
import {
  avisosDeSupervision,
  baseDeSupervision,
  casosDeRondaApi,
  claveDeCodigo,
  efectivasSinRonda,
  haySospechososPendientes,
  hojaDeSupervision,
  lineaDeMotivos,
  PORCENTAJE_POR_DEFECTO,
  repartoDeRondaApi,
  rondasDesdeApi,
  rondasDesdeBloques,
  ROTULO_DE_MOTIVO,
  textoHojaSinResultados,
  type FilaDeRonda,
} from "./rondasModel";
import { useMarcadosDeSupervision } from "./marcadosDeSupervision";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { CargaDeBloque } from "../../../../../components/CargaDeBloque";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import { construirSupervision, porcentajeLegible } from "./supervisionModel";
import { proximaRondaDelEstudio, reportesDelPublico } from "./supervisionPorPublico";
import { usePanelEnLaVista } from "./panelEnLaVista";
import { nombreEnLaHoja } from "./discrepanciasModel";
import "./controlTelefonico.css";
import "./supervision.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import * as formatoFecha from "../../../../../lib/formatoFecha";
import { SIN_CIFRA } from "../../../../../lib/formatoNumero";

function n(valor: number) {
  return formatoConteo(valor);
}

/**
 * Control › Supervisión (T9): qué efectivas se vuelven a llamar. A la
 * izquierda, el sorteo (base, cantidad declarada y su porcentaje, semilla y
 * regla), el reparto por enumerador (efectivas y casos, misma escala) y los
 * resultados; a la derecha, los casos sorteados con el resultado de la
 * rellamada si hay hoja de supervisión.
 */
/** «2026-07-01» → «01/07», como el resto de fechas del perfil; otro formato pasa tal cual. */
function fechaDeEnvio(valor: string | null | undefined) {
  return valor ? formatoFecha.fechaCorta(valor.slice(0, 10)) || valor : SIN_CIFRA;
}

export function Supervision({
  reports,
  state,
  onStateChange,
  onIrAFuentes,
  publico,
  publicoId,
  corteInicial = null,
}: {
  /** Multiactor: el público telefónico de las rondas (su Actor). Sin él, el telefónico de siempre. */
  publico?: string;
  /** Multiactor: el id del público (con él Material ata su campaña telefónica). */
  publicoId?: string;
  /** Multiactor: el corte de Material con que llegó la dirección; abre "Nueva ronda" sobre él. */
  corteInicial?: CorteElegido | null;
  reports: MonitoreoAcreditacionReports;
  state?: MonitoreoState | null;
  onStateChange?: (state: MonitoreoState) => void;
  onIrAFuentes?: () => void;
}) {
  // Multiactor: los bloques de supervisión de un solo público (supervisionPorPublico.ts).
  const vista = useMemo(() => (publico ? reportesDelPublico(reports, publico) : reports), [reports, publico]);
  const modelo = useMemo(() => construirSupervision(vista), [vista]);
  // El operador con su nombre de la hoja (equivalencias confirmadas en Reglas), no el usuario de la plataforma.
  const equivalencias = state?.config?.monitoreo_profile?.enumerator_equivalences;
  const operador = (usuario: string) => (usuario ? nombreEnLaHoja(usuario, equivalencias ?? []) : usuario);
  // Tras generar o publicar, las rondas que devuelve la API mandan hasta el
  // próximo corte (los bloques del reporte se regeneran al Actualizar).
  // Atadas al corte en que se pidieron: al Actualizar, los bloques vuelven a mandar.
  const [desdeApi, setDesdeApi] = useState<{ corte: string; rondas: RondaDeSupervisionApi[] } | null>(null);
  const rondasApi = desdeApi && desdeApi.corte === (reports.generated_at ?? "") ? desdeApi.rondas : null;
  const [elegida, setElegida] = useState<number | null>(null);
  const hayRotulo = useHayRotulo();
  // Multiactor: Supervisión es la sub-vista `panel=supervision`, así que sus diálogos no van en la dirección.
  const nuevaEnDireccion = usePanelDireccionable(PANEL_NUEVA_RONDA);
  const publicarEnDireccion = usePanelDireccionable(PANEL_PUBLICAR_RONDA);
  const nuevaEnVista = usePanelEnLaVista(PANEL_NUEVA_RONDA);
  const publicarEnVista = usePanelEnLaVista(PANEL_PUBLICAR_RONDA);
  const panelNueva = publico ? nuevaEnVista : nuevaEnDireccion;
  // "Elegir los casos en Monitoreo" desde un corte de Material: en el telefónico llega en el foco con
  // `panel=nueva-ronda`; en el multiactor lo pasa la vista del público y el diálogo se abre una vez.
  const [focoDeDireccion] = useFoco();
  const corteDeLaDireccion = useMemo(() => corteInicial ?? (publico ? null : corteDelFoco(focoDeDireccion)), [corteInicial, publico, focoDeDireccion]);
  const abrirConCorte = useRef(Boolean(publico && corteInicial));
  useEffect(() => {
    if (!abrirConCorte.current) return;
    abrirConCorte.current = false;
    nuevaEnVista.abrir();
  }, [nuevaEnVista]);
  const panelPublicar = publico ? publicarEnVista : publicarEnDireccion;
  const todas = rondasApi ? rondasDesdeApi(rondasApi) : rondasDesdeBloques(vista);
  // Las rondas de otros públicos no se muestran, pero cuentan para el número: la pestaña "Ronda N" es una por número.
  const rondas = publico && rondasApi ? todas.filter((ronda) => ronda.publico === publico) : todas;
  const base = useMemo(() => baseDeSupervision(vista), [vista]);
  const actual = elegida ?? rondas.at(-1)?.numero ?? null;
  const proxima = publico
    ? proximaRondaDelEstudio((rondasApi ? todas : rondasDesdeBloques(reports)).filter((ronda) => ronda.guardada).map((ronda) => ronda.numero))
    : (rondas.filter((ronda) => ronda.guardada).at(-1)?.numero ?? 0) + 1;
  // Sin rondas guardadas, «efectivas sin ronda» del motor vale 0: la primera
  // sale de todas las efectivas y el diálogo las cuenta desde la base.
  const hayGuardadas = rondas.some((ronda) => ronda.guardada);
  // Publicar va sobre la elegida si se puede publicar; si no (o si el diálogo se
  // abrió por dirección), sobre la última guardada sin publicar.
  const publicables = rondas.filter((ronda) => ronda.guardada && !ronda.publicadaEn);
  const aPublicar = publicables.find((ronda) => ronda.numero === actual)?.numero ?? publicables.at(-1)?.numero ?? null;
  const hoja = hojaDeSupervision(state?.sources ?? []);
  const koboId = (state?.sources ?? []).find((fuente) => fuente.enabled && fuente.kind === "kobo")?.id ?? "";
  const preguntas = (state?.source_metadata?.variables_by_source?.[koboId] ?? [])
    .filter((stat) => stat.name && !/^(_|\.|meta\/|formhub|__version__|start$|end$)/.test(stat.name))
    .map((stat) => ({ nombre: stat.name, etiqueta: stat.label && stat.label !== stat.name ? stat.label : "" }));
  const marcados = useMarcadosDeSupervision();
  const [recarga, setRecarga] = useState<{ enCurso: boolean; error: string }>({ enCurso: false, error: "" });
  const hecha = (nuevas: RondaDeSupervisionApi[], estado: MonitoreoState | null) => {
    setDesdeApi({ corte: reports.generated_at ?? "", rondas: nuevas });
    setElegida(nuevas.at(-1)?.numero ?? null);
    if (estado) {
      onStateChange?.(estado);
      return;
    }
    // Guardar la ronda ya no rearma el reporte: se pide detrás, con el scope que
    // muestra esta vista, y mientras tanto mandan las rondas que devolvió la API.
    setRecarga({ enCurso: true, error: "" });
    apiMonitoreoState({ includeReports: true, reportScope: reports.report_scope ?? "phone_summary", force: true })
      .then((siguiente) => {
        onStateChange?.(siguiente);
        setRecarga({ enCurso: false, error: "" });
      })
      .catch(() => setRecarga({ enCurso: false, error: "La ronda quedó guardada, pero no se pudo actualizar el corte: actualiza para ver sus bloques." }));
  };

  if (!modelo || !modelo.base) {
    return (
      <section className="mon-ctl-panel is-vacio" aria-label="Supervisión" data-qa-geometry-capacity="owned">
        {hayRotulo ? <header className="mon-ctl-panel-cabecera"><RotuloDePestana /></header> : null}
        <EstadoVacio
          tamano="normal"
          icono={<ClipboardCheck size={22} />}
          titulo="Sin efectivas para seleccionar"
          descripcion={modelo ? "El corte no trae efectivas de la plataforma: la muestra de supervisión sale de ellas." : "El corte es anterior a la supervisión por operador; actualiza para seleccionar."}
        />
      </section>
    );
  }

  // Un corte anterior a las rondas no trae `supervision_rondas`: su sorteo es la
  // Ronda 1 sin guardar, con el porcentaje que resultó sobre todas las efectivas.
  const rondasVisibles: FilaDeRonda[] = rondas.length || !modelo.casos ? rondas : [{
    numero: 1, guardada: false, generadaEl: "", porcentaje: modelo.porcentaje, semilla: Number(modelo.semilla) || null,
    universo: modelo.base, corte: "", sorteados: modelo.casos, agregados: 0, casos: modelo.casos, publicadaEn: "", publicadaEl: "", lectura: "", leidaEl: "", campana: "",
    seleccion: "sorteo", porMotivo: { corta: 0, efectiva_sin_envio: 0, marcado: 0, sospecha: 0, aleatorio: modelo.casos },
  }];
  const rondaActual = rondasVisibles.find((ronda) => ronda.numero === actual) ?? null;
  const hayRondas = modelo.reparto.some((fila) => fila.ronda != null) || modelo.sorteados.some((caso) => caso.ronda != null);
  const repartoDelCorte = hayRondas && actual != null ? modelo.reparto.filter((fila) => fila.ronda === actual) : modelo.reparto;
  const casosDelCorte = hayRondas && actual != null ? modelo.sorteados.filter((caso) => caso.ronda === actual) : modelo.sorteados;
  // Una ronda recién generada todavía no está en los bloques: sus casos vienen de la API.
  const deLaApi = rondasApi?.find((ronda) => ronda.numero === actual);
  const casosDeRonda = casosDelCorte.length || !deLaApi ? casosDelCorte : casosDeRondaApi(deLaApi);
  const repartoVisible = repartoDelCorte.length || !deLaApi ? repartoDelCorte : repartoDeRondaApi(deLaApi);
  const maximo = Math.max(1, ...repartoVisible.map((fila) => fila.efectivas));
  // proGres es una llave del proyecto (RMS), no del modo: la columna sólo
  // aparece si algún caso la trae.
  const conProgres = casosDeRonda.some((caso) => caso.progres);
  // Con un solo valor (el nombre de la encuesta en todas), la columna no distingue nada.
  const conCategoria = new Set(casosDeRonda.map((caso) => caso.categoria || "")).size > 1;
  const minimos = repartoVisible.filter((fila) => fila.minimo).length;
  // Ronda dirigida: el panel reparte todos sus casos por operador (sospecha y azar), no solo el sorteo.
  const dirigida = rondaActual?.seleccion === "dirigida";
  const maximoCasos = Math.max(1, ...repartoVisible.map((fila) => fila.casos));

  return (
    <div className="mon-sup" data-qa-geometry-group="telefonico-control-supervision" data-qa-geometry-contract="intrinsic">
      {/* Dos columnas que terminan juntas: a la izquierda el sorteo, el reparto
        * (que toma el alto que queda y desplaza) y los resultados; al centro la
        * lista de casos. Sin tarjetas estiradas. */}
      <div className="mon-sup-izquierda">
          <RondasDeSupervision
            rondas={rondasVisibles}
            actual={actual}
            proxima={proxima}
            nuevas={hayGuardadas ? efectivasSinRonda(vista) : null}
            pendientes={haySospechososPendientes(vista, marcados.marcados.length)}
            onElegir={setElegida}
            onNueva={panelNueva.abrir}
            onPublicar={(numero) => { setElegida(numero); panelPublicar.abrir(); }}
            onGuardada={hecha}
            hojaConectada={Boolean(hoja)}
            avisos={avisosDeSupervision(vista).map((fila) => fila.aviso)}
            onIrAFuentes={onIrAFuentes}
            publico={publico}
          />
        <section className="mon-ctl-panel mon-insumos-tarjeta mon-sup-marcados" aria-label="Marcados para la próxima ronda">
          <header className="mon-ctl-panel-cabecera">
            <b>Marcados para la próxima ronda</b>
            <span className="is-num">{marcados.cargado ? n(marcados.marcados.length) : ""}</span>
          </header>
          {marcados.marcados.length ? (
            <ul className="mon-sup-marcados-lista">
              {marcados.marcados.map((marcado) => {
                const quitando = marcados.enCurso.includes(claveDeCodigo(marcado.codigo));
                return (
                  <li key={marcado.codigo}>
                    <span className="mon-sup-marcado-texto">
                      <b>{marcado.codigo}</b>
                      {marcado.nota ? <small title={marcado.nota}>{marcado.nota}</small> : null}
                    </span>
                    <button
                      type="button"
                      className="mon-sup-quitar"
                      disabled={quitando}
                      aria-label={`Quitar ${marcado.codigo} de la supervisión`}
                      title="Quitar de la supervisión"
                      onClick={() => { void marcados.quitar(marcado.codigo); }}
                    >
                      {quitando ? <Loader2 size={14} className="pulso-spin" /> : <X size={14} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mon-sup-marcados-nota">
              {marcados.cargado ? (
                <EstadoVacio
                  icono={<ClipboardCheck size={15} />}
                  titulo="Sin casos marcados"
                  descripcion="Se marcan desde la ficha del caso en Respuestas, Calidad o Discrepancias."
                />
              ) : marcados.error ? null : <CargaDeBloque label="Leyendo los marcados" />}
            </div>
          )}
          {marcados.error ? <NotaDelModo tono="error" estado>{marcados.error.texto}</NotaDelModo> : null}
        </section>
        <section className="mon-ctl-panel mon-sup-reparto" aria-label="Por operador" data-qa-geometry-capacity="owned">
          <header className="mon-ctl-panel-cabecera">
            <b>Por operador</b>
            <span>{n(repartoVisible.length)} {dirigida ? "con casos" : "con envíos"}</span>
          </header>
          {/* El aviso va dentro de su tarjeta, bajo el título (§2a-bis). */}
          {minimos ? (
            <NotaDelModo tono="info" className="mon-sup-reparto-nota">
              {minimos === 1 ? "Un operador sube" : `${n(minimos)} operadores suben`} a un caso por el mínimo.
            </NotaDelModo>
          ) : null}
          {/* Las cifras van rotuladas en su cabecera y cada barra dice qué mide:
            * no hace falta leyenda al pie. */}
          <div className="mon-sup-lista-cabeza" aria-hidden="true">
            <span>Operador</span>
            {/* La base del sorteo son los únicos por código de cada enumerador (la ronda lo declara). */}
            <span>{dirigida ? <>Por sospecha y <b>al azar</b></> : <>Únicos y <b>seleccionados</b></>}</span>
          </div>
          <ul className="mon-sup-lista">
            {dirigida ? repartoVisible.map((fila) => (
              <li key={fila.enumerador}>
                <span className="mon-sup-nombre">
                  <span className="mon-sup-nombre-texto" title={fila.enumerador}>{operador(fila.enumerador)}</span>
                  {fila.minimo ? <em className="mon-sup-minimo" title="El caso al azar existe por el mínimo de uno por operador">mínimo</em> : null}
                </span>
                <i className="mon-sup-barras" title={`${n(fila.casos)} ${fila.casos === 1 ? "caso" : "casos"} en la ronda: ${n(fila.porSospecha)} por sospecha y ${n(fila.alAzar)} al azar`}>
                  <i className="is-efectivas" style={{ width: `${(fila.casos / maximoCasos) * 100}%` }} />
                  <i className="is-casos" style={{ width: `${(fila.alAzar / maximoCasos) * 100}%` }} />
                </i>
                <span className="mon-sup-cifras is-num" aria-label={`${n(fila.porSospecha)} por sospecha, ${n(fila.alAzar)} al azar`}>{n(fila.porSospecha)} y <b>{n(fila.alAzar)}</b></span>
              </li>
            )) : repartoVisible.map((fila) => (
              <li key={fila.enumerador}>
                <span className="mon-sup-nombre">
                  <span className="mon-sup-nombre-texto" title={fila.enumerador}>{operador(fila.enumerador)}</span>
                  {fila.minimo ? <em className="mon-sup-minimo" title="El caso existe por el mínimo de uno por operador">mínimo</em> : null}
                </span>
                <i className="mon-sup-barras" title={`${n(fila.efectivas)} únicos por código; ${n(fila.casos)} ${fila.casos === 1 ? "caso seleccionado" : "casos seleccionados"}`}>
                  <i className="is-efectivas" style={{ width: `${(fila.efectivas / maximo) * 100}%` }} />
                  <i className="is-casos" style={{ width: `${(fila.casos / maximo) * 100}%` }} />
                </i>
                <span className="mon-sup-cifras is-num" aria-label={`${n(fila.efectivas)} únicos por código, ${n(fila.casos)} seleccionados`}>{n(fila.efectivas)} y <b>{n(fila.casos)}</b></span>
              </li>
            ))}
          </ul>
        </section>
          {/* Sin hoja, la explicación vive una sola vez, en la tarjeta de casos. */}
          {modelo.hojaConectada ? (
          <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Resultados de la rellamada">
            <header className="mon-ctl-panel-cabecera"><b>Resultados de la rellamada</b></header>
              <dl className="mon-sup-sorteo">
                {modelo.enHoja != null ? <div><dt>En la hoja</dt><dd className="is-num">{n(modelo.enHoja)} de {n(modelo.casos)}</dd></div> : null}
              <div><dt>Coinciden con la plataforma</dt><dd className="is-num">{n(modelo.resultados.coinciden)}</dd></div>
                <div><dt>No coinciden</dt><dd className="is-num">{n(modelo.resultados.noCoinciden)}</dd></div>
                <div><dt>Sin rellamar todavía</dt><dd className="is-num">{n(modelo.resultados.sinResultado)}</dd></div>
              </dl>
          </section>
          ) : null}
      </div>

      <section className="mon-ctl-panel mon-sup-casos" aria-label="Casos seleccionados" data-qa-geometry-capacity="owned">
        <header className="mon-ctl-panel-cabecera">
          <b>Casos seleccionados</b>
          <span title="Para volver a llamar">{actual != null ? `Ronda ${n(actual)}, ` : ""}{n(casosDeRonda.length)} {casosDeRonda.length === 1 ? "caso" : "casos"}</span>
        </header>
        {rondaActual ? <p className="mon-sup-motivos-linea mon-sup-casos-motivos">{lineaDeMotivos(rondaActual.porMotivo, rondaActual.seleccion)}</p> : null}
        {recarga.enCurso ? (
          <p className="mon-sup-pendiente mon-sup-casos-motivos" aria-live="polite"><Loader2 size={12} className="pulso-spin" /> Actualizando el corte con la ronda nueva</p>
        ) : null}
        {recarga.error ? <NotaDelModo tono="aviso" className="mon-sup-casos-nota">{recarga.error}</NotaDelModo> : null}
        {/* 19 nov 2026: el corte dice "conectada" sólo cuando la hoja ya trae filas. Una hoja recién conectada
          * está vacía hasta que se publica la ronda en ella; decir "Sin hoja" y mandar a conectarla otra vez
          * confundía. Sin fuente con papel de supervisión, falta conectarla; con fuente y sin filas, falta publicar. */}
        {modelo.hojaConectada ? null : hoja ? (
          <NotaDelModo tono="neutro" className="mon-sup-casos-nota">
            <span>{textoHojaSinResultados(rondaActual)}</span>
          </NotaDelModo>
        ) : (
          <NotaDelModo tono="neutro" className="mon-sup-casos-nota">
            <span title="El resultado de cada rellamada aparece cuando el proyecto la conecta">Sin hoja de supervisión</span>
            {onIrAFuentes ? <button type="button" className="mon-sup-enlace" onClick={onIrAFuentes}>Conectar la hoja en Fuentes</button> : null}
          </NotaDelModo>
        )}
        <div className="mon-ctl-tabla-marco mon-sup-marco">
          <table className="mon-ctl-tabla mon-sup-tabla">
            <thead>
              <tr>
                <th scope="col" className="is-num is-compacta">N</th>
                <th scope="col" className="is-compacta">Código</th>
                {conProgres ? <th scope="col" className="is-compacta">proGres</th> : null}
                {/* Sin las columnas de la hoja, la última toma el ancho que sobra y las demás van juntas. */}
                <th scope="col" className={modelo.hojaConectada ? undefined : "is-compacta"}>Operador</th>
                <th scope="col" className="is-compacta">Motivo</th>
                {conCategoria ? <th scope="col" className="is-compacta">Categoría</th> : null}
                <th scope="col" className={modelo.hojaConectada ? "is-compacta" : undefined}>Envío</th>
                {/* Sin hoja de supervisión las dos columnas eran una raya por fila:
                  * la nota de arriba ya dice que falta conectarla. */}
                {modelo.hojaConectada ? <th scope="col">Resultado de la rellamada</th> : null}
                {modelo.hojaConectada ? <th scope="col" className="is-compacta">Controles</th> : null}
              </tr>
            </thead>
            <tbody>
              {casosDeRonda.map((caso) => (
                <tr key={caso.codigo}>
                  <td className="is-num is-compacta">{n(caso.n)}</td>
                  <th scope="row" className="is-compacta">{caso.codigo}</th>
                  {conProgres ? <td className="is-compacta">{caso.progres || "—"}</td> : null}
                  <td className={modelo.hojaConectada ? "mon-sup-una-linea" : "mon-sup-una-linea is-compacta"} title={caso.enumerador}>{operador(caso.enumerador)}</td>
                  <td
                    className={`mon-sup-motivo is-compacta is-${caso.motivo}`}
                    title={caso.motivos.length > 1 ? caso.motivos.map((motivo) => ROTULO_DE_MOTIVO[motivo]).join("; ") : undefined}
                  >
                    {ROTULO_DE_MOTIVO[caso.motivo]}
                  </td>
                  {conCategoria ? <td className="is-compacta">{caso.categoria || "—"}</td> : null}
                  <td className={modelo.hojaConectada ? "is-compacta" : undefined} title={caso.fechaKobo || undefined}>{fechaDeEnvio(caso.fechaKobo)}</td>
                  {modelo.hojaConectada ? (<>
                  <td>
                    {caso.resultado || caso.statusFinal ? (
                      <span className={`mon-sup-resultado${caso.coincide === "No" ? " is-no" : caso.coincide === "Sí" ? " is-si" : ""}`} title={caso.observacion || undefined}>
                        {/* Dato, no explicación: resultado, status y si coincide (P7). */}
                        {[caso.resultado, caso.statusFinal].filter(Boolean).join(", ")}
                        {caso.coincide ? ` (${caso.coincide === "Sí" ? "coincide" : "no coincide"})` : ""}
                      </span>
                    ) : <span className="mon-sup-pendiente">Sin rellamar</span>}
                  </td>
                  <td
                    className={caso.controlesQueNoCoinciden.length ? "mon-sup-controles is-compacta is-no" : "mon-sup-controles is-compacta"}
                    title={caso.controlesQueNoCoinciden.length ? `No coinciden: ${caso.controlesQueNoCoinciden.join("; ")}` : undefined}
                  >
                    {caso.controles || "—"}
                  </td>
                  </>) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {panelNueva.abierto ? (
        <DialogoNuevaRonda
          numero={proxima}
          publico={publico}
          publicoId={publicoId}
          corteInicial={corteDeLaDireccion}
          base={base}
          nuevas={hayGuardadas ? efectivasSinRonda(vista) : null}
          porcentajeInicial={PORCENTAJE_POR_DEFECTO}
          onCerrar={panelNueva.cerrar}
          onHecha={(nuevas, estado, quedan, supervisados) => { panelNueva.cerrar(); marcados.reemplazar(quedan, supervisados); hecha(nuevas, estado); }}
        />
      ) : null}
      {panelPublicar.abierto && aPublicar != null ? (
        <DialogoPublicarRonda
          numero={aPublicar}
          hoja={hoja}
          preguntas={preguntas}
          onCerrar={panelPublicar.cerrar}
          onIrAFuentes={() => { panelPublicar.cerrar(); onIrAFuentes?.(); }}
          onHecha={(nuevas, estado) => { hecha(nuevas, estado); panelPublicar.cerrar(); }}
        />
      ) : null}
    </div>
  );
}
