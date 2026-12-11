import { useMemo, type ReactNode } from "react";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { UmbralDeDuracion } from "../../../core/calidadDuracion/UmbralDeDuracion";
import "../../../core/calidadDuracion/calidad-duracion.css";
import { CheckCircle2, ListChecks } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { NotaDelModo } from "../../../core/NotaDelModo";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import { pctConEspacio } from "../../../core/formatoComun";
import { segmentoDelCorte } from "../control/montaje";
import { ROTULO_DE_LLAVE, construirRespuestas, mermaDeRepetidos } from "../control/respuestasModel";
import {
  UMBRAL_DE_CRUCE,
  cruceDeLlave,
  ejemplosDeLlave,
  enviosPorLlave,
  filtroDePrueba,
  llaveDeclarada,
  llaveSinIdentificador,
  porRevisarEnLaLlave,
} from "./llaveModel";
import { CodigoDeLaPersona } from "./CodigoDeLaPersona";
import { estadoDelCodigo, fuentesDeRespuestas } from "./codigoDePersonaModel";
import { EquivalenciasDeNombres } from "./EquivalenciasDeNombres";
import { OrigenDeLaMuestra } from "./OrigenDeLaMuestra";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import "../control/controlTelefonico.css";
import "./insumosTelefonico.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { enviosValidos } from "../vocabularioDeEfectivas";


function n(valor: number) {
  return formatoConteo(valor);
}

function Columnas({ titulo, columnas }: { titulo: string; columnas: string[] }) {
  return (
    <div className="mon-llave-columnas">
      <span className="mon-ctl-antetitulo">{titulo}</span>
      {columnas.length ? (
        <p>
          <data value={columnas[0]}>{columnas[0]}</data>
          {columnas.length > 1 ? <span title={columnas.slice(1).join(", ")}> y {n(columnas.length - 1)} más si no la encuentra</span> : null}
        </p>
      ) : <p>Sin columna declarada</p>}
    </div>
  );
}

/**
 * Insumos › Reglas: con qué columna cruza cada respuesta con la hoja
 * (en lectura: hoy no se edita desde la app), cómo cruzaron las efectivas de
 * este corte, qué cuenta como efectiva (el editor de siempre) y cada efectiva
 * con su cruce. A la derecha, la encuesta conectada y lo que no cruzó tal cual.
 */
export function LlaveYFiltros({
  reports,
  state,
  filtro,
  tarjetaKobo,
  onIrA,
  onStateChange,
}: {
  reports: MonitoreoAcreditacionReports;
  state: MonitoreoState | null | undefined;
  /** Para guardar el origen de la muestra en el perfil. */
  onStateChange?: (state: MonitoreoState) => void;
  /** El editor del filtro de efectiva que ya existe. */
  filtro: ReactNode;
  /** La tarjeta de la encuesta, con «Cambiar conexión»; como función recibe lo que la encabeza. */
  tarjetaKobo: ReactNode | ((encabezado: ReactNode) => ReactNode);
  onIrA: (seccion: string, pestana: string) => void;
}) {
  const declarada = llaveDeclarada(state);
  // La columna de las respuestas es la misma que muestra «Pregunta con el código personal»
  // (declarada, detectada o sugerida): antes aquí salía la lista genérica de la regla
  // («CodPulso y 7 más») y las dos tarjetas parecían cruzar por columnas distintas.
  const enUso = fuentesDeRespuestas(state?.sources)
    .map((fuente) => estadoDelCodigo(fuente, state?.source_metadata?.variables_by_source?.[fuente.id] ?? []).actual)
    .filter(Boolean);
  const llave = { ...declarada, respuestas: [...new Set([...enUso, ...declarada.respuestas])] };
  const ejemplos = useMemo(() => ejemplosDeLlave(reports), [reports]);
  const respuestas = useMemo(() => construirRespuestas({ reports, segmento: segmentoDelCorte(reports) }), [reports]);
  const cruce = cruceDeLlave(respuestas);
  const envios = useMemo(() => enviosPorLlave(respuestas.envios), [respuestas.envios]);
  const porRevisar = useMemo(() => porRevisarEnLaLlave(respuestas.envios), [respuestas.envios]);
  const prueba = filtroDePrueba(state);
  const bajo = cruce.tasa != null && cruce.tasa < UMBRAL_DE_CRUCE;
  // Sin nada por revisar, la columna lateral sería una tarjeta estirada con una
  // línea: la vista se recompone en una columna y la encuesta va arriba.
  const conRevision = porRevisar.length > 0;
  // §2a-bis: el rótulo de la pestaña encabeza la primera tarjeta, que es la de
  // la encuesta cuando no hay nada por revisar y la de la llave cuando sí.
  const hayRotulo = useHayRotulo();
  const kobo = (encabezado: ReactNode) => (typeof tarjetaKobo === "function" ? tarjetaKobo(encabezado) : tarjetaKobo);
  // La pregunta con el código de la persona, una por fuente de respuestas.
  const codigos = fuentesDeRespuestas(state?.sources).map((fuente) => (
    <CodigoDeLaPersona key={fuente.id} fuente={fuente} state={state} cruce={cruce} onStateChange={onStateChange} />
  ));

  return (
    <div className={`mon-insumos mon-llave${conRevision ? "" : " is-sin-revision"}`} data-qa-geometry-group="telefonico-insumos-llave" data-qa-geometry-contract="intrinsic">
      <div className="mon-insumos-columna">
        {conRevision ? null : <div className="mon-llave-kobo" data-qa-geometry-member>{kobo(hayRotulo ? <RotuloDePestana /> : null)}</div>}
        {conRevision ? null : codigos}
        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Cruce por código personal" data-qa-geometry-member>
          {conRevision && hayRotulo ? <header className="mon-tel-rotulo-de-tarjeta"><RotuloDePestana /></header> : null}
          <div className="mon-insumos-fila">
            <strong>Cruce por código personal</strong>
            <EstadoChip label={llave.automatica ? "Detectado por la app" : "Declarado en el proyecto"} tone="neutral" />
          </div>
          <div className="mon-llave-pares">
            <Columnas titulo="Columna en la base" columnas={llave.base} />
            <Columnas titulo="Columna en las respuestas" columnas={llave.respuestas} />
          </div>
          <dl className="mon-llave-ejemplos">
            <div><dt>Ejemplo en la base</dt><dd><data value={ejemplos.base.join(", ")}>{ejemplos.base.join(", ") || "—"}</data></dd></div>
            <div><dt>Ejemplo en las respuestas</dt><dd><data value={ejemplos.respuestas.join(", ")}>{ejemplos.respuestas.join(", ") || "—"}</data></dd></div>
            <div><dt>Distintos en la base</dt><dd className="is-num">{n(ejemplos.distintosEnLaBase)}</dd></div>
          </dl>
          {llaveSinIdentificador(ejemplos) ? (
            <NotaDelModo tono="aviso">
              Las {n(ejemplos.filasEnLaBase)} filas de la base tienen el mismo código: la llave no encontró una columna que identifique a cada
              caso.
            </NotaDelModo>
          ) : null}
          <NotaDelModo tono="neutro">La columna de la base sale del listado conectado en Fuentes; la de las respuestas se elige en "Pregunta con el código personal".</NotaDelModo>
        </section>

        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Cruce con la base" data-qa-geometry-member>
          <strong>Cruce de los envíos válidos con la base</strong>
          {cruce.total ? (
            <div className="mon-llave-cruce">
              <ul className="mon-llave-pasos">
                <li><span>Coincidencia exacta</span><strong className="is-num">{n(cruce.exacta)}</strong></li>
                <li>
                  <span title="Un código sin prefijo que señala un único caso">Por sus dígitos</span>
                  <strong className="is-num">{cruce.normalizada ? `+${n(cruce.normalizada)}` : "0"}</strong>
                </li>
                <li className="is-total"><span>Cruzan con la base</span><strong className="is-num">{n(cruce.cruzan)} de {n(cruce.total)}</strong></li>
              </ul>
              <div className={`mon-llave-tasa${bajo ? " is-bajo" : ""}`}>
                <span className="mon-ctl-antetitulo">Tasa de cruce</span>
                <strong className="is-num">{pctConEspacio((cruce.tasa ?? 0) * 100)}</strong>
                <i aria-hidden="true">
                  <i style={{ width: `${(cruce.tasa ?? 0) * 100}%` }} />
                  <b style={{ left: `${UMBRAL_DE_CRUCE * 100}%` }} />
                </i>
                <small>aviso por debajo del 50 %</small>
              </div>
            </div>
          ) : (
            <NotaDelModo tono="neutro">El corte no trae envíos válidos para cruzar.</NotaDelModo>
          )}
          {cruce.total && !conRevision ? (
            <NotaDelModo tono="exito">Todos los envíos válidos cruzan tal cual con la hoja.</NotaDelModo>
          ) : null}
        </section>

        <div className="mon-ctl-panel mon-llave-filtro" data-qa-geometry-member>
          {filtro}
          <ul className="mon-llave-fuera">
            {prueba ? <li>{prueba}</li> : null}
            <li>
              <span>Un envío por código</span>
              {respuestas.repetidos ? (
                <strong className="is-num" title={`${mermaDeRepetidos(respuestas)} ${respuestas.repetidos === 1 ? "queda fuera" : "quedan fuera"}`}>
                  −{n(respuestas.repetidos)}
                </strong>
              ) : null}
            </li>
          </ul>
        </div>
        <section className="mon-ctl-panel mon-insumos-tarjeta" aria-label="Umbrales de calidad" data-qa-geometry-member>
          <div className="mon-insumos-fila"><strong>Umbrales de calidad</strong></div>
          <UmbralDeDuracion config={state?.config} ambito="estudio" onStateChange={onStateChange} />
        </section>
        <EquivalenciasDeNombres reports={reports} state={state} onStateChange={onStateChange} />
        <OrigenDeLaMuestra reports={reports} state={state} onStateChange={onStateChange} />
        <section className="mon-ctl-panel mon-llave-envios" aria-label="Envíos válidos y su cruce" data-qa-geometry-member data-qa-geometry-capacity="owned">
          <header className="mon-insumos-cabecera">
            <strong>Envíos válidos y su cruce</strong>
            <span>{envios.length ? enviosValidos(envios.length, n) : ""}</span>
          </header>
          {envios.length ? (
            <div className="mon-llave-marco">
              <table className="mon-ctl-tabla mon-llave-tabla">
                <thead>
                  <tr>
                    <th scope="col">Código en la plataforma</th>
                    <th scope="col">Cómo cruzó</th>
                    <th scope="col">Caso en la hoja</th>
                    <th scope="col">La hoja dice</th>
                    <th scope="col">Responsable</th>
                  </tr>
                </thead>
                <tbody>
                  {envios.map((envio, i) => (
                    <tr key={`${envio.codigo}-${envio.responseId}-${i}`} className={`is-${envio.llave}`}>
                      <th scope="row"><data value={envio.codigo}>{envio.codigo}</data></th>
                      <td className="mon-llave-como">{ROTULO_DE_LLAVE[envio.llave]}</td>
                      <td><data value={envio.codigoEnHoja}>{envio.codigoEnHoja || "—"}</data></td>
                      <td>{envio.hojaDice || "—"}</td>
                      <td>{envio.responsable || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EstadoVacio icono={<ListChecks size={15} />} titulo="Sin envíos válidos en el corte." />
          )}
        </section>
      </div>

      {conRevision ? (
        <div className="mon-insumos-lateral">
          <div className="mon-llave-kobo" data-qa-geometry-member>{kobo(null)}</div>
          {codigos}
          <section className="mon-ctl-panel mon-llave-revisar" aria-label="Por revisar en el cruce" data-qa-geometry-member data-qa-geometry-capacity="owned">
            <header className="mon-insumos-cabecera">
              <strong>Por revisar en el cruce</strong>
              <span>{porRevisar.length ? n(porRevisar.length) : ""}</span>
              <button type="button" className="mon-insumos-boton" onClick={() => onIrA("control", "respuestas")}>Respuestas</button>
            </header>
            {porRevisar.length ? (
              <ul className="mon-llave-lista">
                {porRevisar.map((item, i) => (
                  <li key={`${item.codigo}-${i}`} className={`is-${item.llave}`}>
                    <data value={item.codigo}>{item.codigo}</data>
                    <span>{ROTULO_DE_LLAVE[item.llave]}</span>
                    <small>{item.lectura}</small>
                  </li>
                ))}
              </ul>
            ) : cruce.total ? (
              <EstadoVacio icono={<CheckCircle2 size={15} />} titulo="Todos los envíos válidos cruzan tal cual con la hoja." />
            ) : (
              <EstadoVacio icono={<ListChecks size={15} />} titulo="Sin envíos válidos, no hay cruces que revisar." />
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
