import { useMemo } from "react";
import { EstadoChip } from "../../../../../../components/EstadoChip";
import { Download, Loader2, Mail, RefreshCw } from "lucide-react";
import type { MonitoreoMailchimpAudiencia, MonitoreoMailchimpEstado } from "../../../../../../api/monitoreoMailchimp";
import { useFocoMonitoreo } from "../../../../useMonitoreoDireccion";
import { corteCorto } from "../../../../core/barraComun";
import { AvanceCorreoVista } from "../../AvanceCorreoVista";
import { fechaCorta } from "../../avanceCorreoMatriz";
import { posicionesDeTramos, rotuloDelEnvio, tramosDelPublico } from "../../avanceCorreoEmbudoModelo";
import { cifra, faseCorreo, marcaReadiness, motivoInvalido, nombreAudiencia, porcentaje, RITMO, type AvanceDeLectura } from "../../avanceCorreoModelo";
import { archivoCsv } from "../../../../../../components/entregables/archivoLocal";
import { EntregaEnBloque } from "../../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../../entregas/useEntrega";
import { pctConEspacio } from "../../../../core/formatoComun";
import { aperturaAutomatica, campanas, csvDeInvalidos, papelesQueInforman, rotuloDeColumna, secuenciaDeEnvios, tasasPorPublico } from "./correoModelo";
import { useCorreoMailchimp } from "./useCorreoMailchimp";
import "../../avance/avance.css";
import "../../paletaPublicos.css";
import "./contacto.css";
import { CabeceraDeTarjeta } from "../../navegacion/rotuloDePestana";
import { AvisosDeTarjeta, VacioDeBloque } from "../../piezas/AvisoDeTarjeta";
import { clasePublico, paletaDePublicos } from "../../paletaPublicos";
import { alClicDeFilaQueReenvia } from "../../../../../../components/filaQueReenvia";

type PropsDeVista = {
  estado: MonitoreoMailchimpEstado;
  audiencias: readonly MonitoreoMailchimpAudiencia[];
  foco: string | null;
  lectura: AvanceDeLectura | null;
  aviso?: string;
  error?: string;
  onElegirPublico: (publico: string) => void;
  onLeer: () => void;
  onCambiarAudiencia: () => void;
};

/** El tono que pintaba `.acr-co-ritmo.is-*` (contacto.css); «Sin envíos» iba sin color. */
const TONO_DE_RITMO = { ready: "success", warning: "warn", danger: "danger", neutral: "neutral" } as const;

function Paso({ rotulo, valor, base, aviso }: { rotulo: string; valor: number | null; base: number | null; aviso?: string }) {
  const ancho = valor != null && base ? Math.min(100, (valor / base) * 100) : 0;
  return (
    <li className={aviso ? "is-dudoso" : undefined}>
      <span className="acr-co-paso">{rotulo}{aviso ? <span className="acr-co-chip is-warning" title={aviso} tabIndex={0} aria-label={`No mide lectura. ${aviso}`}>No mide lectura</span> : null}</span>
      <span className="acr-av-pista is-gruesa"><i style={{ width: `${ancho}%` }} /></span>
      <b className="acr-av-num">{valor == null ? "—" : cifra(valor)}</b>
      <span className="acr-av-tenue acr-av-num">{valor != null && base ? porcentaje(valor / base) : ""}</span>
    </li>
  );
}

export function CorreoVista({ estado, audiencias, foco, lectura, aviso, error, onElegirPublico, onLeer, onCambiarAudiencia }: PropsDeVista) {
  const secuencia = useMemo(() => secuenciaDeEnvios(estado.publicos, estado.envios), [estado]);
  const listaDeCampanas = useMemo(() => campanas(estado.publicos, estado.envios), [estado]);
  const tasas = tasasPorPublico(estado.publicos);
  const maxTasa = Math.max(0.0001, ...tasas.map((item) => item.tasa ?? 0));
  const elegido = secuencia.filas.find((fila) => fila.publico.actor === foco)?.publico ?? secuencia.filas[0]?.publico ?? null;
  const tramos = elegido ? tramosDelPublico(estado.envios, elegido.actor) : [];
  const posiciones = elegido ? posicionesDeTramos(tramos, elegido.actor) : [];
  const respuestasAtribuidas = estado.envios.reduce((suma, envio) => suma + (envio.respuestas ?? 0), 0);
  const titulos = new Map(estado.envios.map((envio) => [envio.campaign_id, envio.titulo || envio.campaign_id]));
  const invalidos = estado.invalidos.total ?? estado.invalidos.filas.length;
  const u = estado.umbrales;
  const paleta = paletaDePublicos(estado.publicos.map((publico) => publico.actor));
  const csv = useEntrega("Correos inválidos", { formato: "csv", articulo: "los" });
  return (
    <div className="acr-co" data-qa-geometry-group="acreditacion-control-correo" data-qa-geometry-contract="intrinsic">
      <span hidden data-audit-ready={marcaReadiness("listo")} />
      <div className="acr-co-izquierda">
        <section className="acr-av-panel" aria-label="Secuencia de envíos por público">
          <CabeceraDeTarjeta primera>
            <h3>Secuencia de envíos por público <span className="acr-av-tenue">Entregados y respuestas atribuidas, en el orden de envío de cada público</span></h3>
          </CabeceraDeTarjeta>
          {/* Lo que la lectura de Mailchimp avisa va en la tarjeta que esa lectura llena. */}
          <AvisosDeTarjeta avisos={[
            ...(aviso ? [{ texto: aviso }] : []),
            ...(error ? [{ kind: "error" as const, texto: error }] : []),
            ...estado.avisos.map((texto) => ({ kind: "warn" as const, texto })),
          ]} />
          <div className="acr-pr-cola-marco" data-qa-geometry-capacity="owned">
            <table className="acr-pub-tabla acr-co-matriz">
              <thead>
                <tr>
                  <th scope="col">Público</th>
                  <th scope="col" className="is-num" title="Personas del universo con un correo válido en la audiencia">Alcanzable</th>
                  {Array.from({ length: secuencia.columnas }, (_, indice) => <th key={indice} scope="col" className="acr-co-col">{rotuloDeColumna(indice + 1)}</th>)}
                  <th scope="col">Ritmo</th>
                </tr>
              </thead>
              <tbody data-filas-reenvian="" data-clic-delegado="la fila entera elige o abre su caso" onClick={alClicDeFilaQueReenvia}>
                {secuencia.filas.map((fila) => {
                  const activa = fila.publico.actor === elegido?.actor;
                  const ritmo = RITMO[fila.publico.ritmo];
                  return (
                    <tr key={fila.publico.actor} className={activa ? "is-activa" : undefined}>
                      <th scope="row">
                        <button type="button" className={`acr-co-publico ${clasePublico(paleta, fila.publico.actor)}`} aria-pressed={activa} onClick={() => onElegirPublico(fila.publico.actor)}><i className="mon-publico-punto" aria-hidden="true" />{fila.publico.actor}</button>
                      </th>
                      <td className="is-num">
                        <span className="acr-celda-doble is-num">
                          <span>{cifra(fila.publico.alcanzable)}</span>
                          {fila.publico.universo != null && fila.publico.alcanzable != null && fila.publico.universo !== fila.publico.alcanzable
                            ? <small>{`de ${cifra(fila.publico.universo)}`}</small> : null}
                        </span>
                      </td>
                      {fila.celdas.map((celda, indice) => (
                        <td key={indice} className="acr-co-col">
                          {celda ? (
                            <span className="acr-co-celda" title={`${celda.titulo}, ${fechaCorta(celda.fecha)}`}>
                              <b className="acr-av-num">{cifra(celda.entregados)}</b>
                              <small className="acr-av-num">{`${cifra(celda.respuestas)} resp.`}</small>
                            </span>
                          ) : <span className="acr-co-celda is-vacia">Por enviar</span>}
                        </td>
                      ))}
                      <td><EstadoChip label={ritmo.etiqueta} tone={TONO_DE_RITMO[ritmo.tono]} detail={fila.publico.ritmo_motivo || undefined} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        {elegido ? (
          <section className={`acr-av-panel acr-co-del-publico ${clasePublico(paleta, elegido.actor)}`} aria-label={`Envíos a ${elegido.actor}`}>
            <header className="acr-av-panel-cabecera">
              <h3><i className="mon-publico-punto" aria-hidden="true" />{elegido.actor}</h3>
              <span className="acr-co-chips">
                <span className="acr-co-chip">{`Base alcanzable de ${cifra(elegido.alcanzable)}`}</span>
                {elegido.efectivas != null ? <EstadoChip label={`${cifra(elegido.efectivas)} efectivas, el ${porcentaje(elegido.tasa_alcanzable)}`} tone="success" /> : null}
              </span>
            </header>
            {tramos.length ? (
              <div className="acr-co-embudos">
                {tramos.map((tramo, indice) => {
                  const c = tramo.cifras;
                  const sinApple = c.aperturas_sin_proxy;
                  return (
                    <article key={tramo.envio.campaign_id} className="acr-co-embudo">
                      <h4>{rotuloDelEnvio(tramo.envio, posiciones[indice] ?? indice + 1)} <span className="acr-av-tenue">{`${fechaCorta(tramo.envio.enviado_at)}, ${cifra(c.enviados)} enviados`}</span></h4>
                      <ul>
                        <Paso rotulo="Entregados" valor={c.entregados} base={c.entregados} />
                        <Paso
                          rotulo={sinApple == null ? "Aperturas" : "Aperturas sin Apple"}
                          valor={sinApple ?? c.aperturas}
                          base={c.entregados}
                          aviso={aperturaAutomatica(sinApple ?? c.aperturas, c.entregados)
                            ? "Casi todos los entregados figuran como abiertos: los filtros de seguridad del correo institucional abren cada mensaje al recibirlo. El clic es la primera señal de lectura."
                            : undefined}
                        />
                        <Paso rotulo="Clic en la encuesta" valor={c.clics} base={c.entregados} />
                        <Paso rotulo="Respondieron" valor={c.respuestas} base={c.entregados} />
                      </ul>
                      <span className="acr-co-chips">
                        <span className="acr-co-chip">{`${cifra(c.rebotes_duros)} rebotes duros`}</span>
                        <span className="acr-co-chip">{`${cifra(c.rebotes_blandos)} blandos`}</span>
                        <span className="acr-co-chip">{`${cifra(c.bajas)} bajas`}</span>
                        <span className="acr-co-chip">{`${cifra(c.quejas)} quejas`}</span>
                      </span>
                    </article>
                  );
                })}
              </div>
            ) : <VacioDeBloque icono={<Mail size={15} />} titulo="Este público todavía no recibe envíos." descripcion="La invitación aparece aquí cuando Mailchimp la registra." />}
          </section>
        ) : null}
        <section className="acr-av-panel" aria-label="Campañas">
          <header className="acr-av-panel-cabecera"><h3>Campañas <span className="acr-av-tenue">En el orden en que salieron</span></h3></header>
          <div className="acr-pr-cola-marco" data-qa-geometry-capacity="owned">
            <table className="acr-pub-tabla">
              <thead>
                <tr>
                  <th scope="col">Campaña</th>
                  <th scope="col">Salió</th>
                  <th scope="col" className="is-num">Entregados</th>
                  <th scope="col" className="is-num">Respuestas</th>
                  <th scope="col" className="is-num" title="Respuestas sobre entregados">Tasa</th>
                </tr>
              </thead>
              <tbody>
                {listaDeCampanas.map((campana) => {
                  // El papel sólo se dice cuando no es la invitación de un único público: si no, repite el título.
                  const papeles = papelesQueInforman(campana);
                  return (
                    <tr key={campana.campaignId}>
                      <th scope="row">
                        {campana.titulo}
                        {/* La etiqueta sólo si dice algo que el título no dice. */}
                        {campana.etiqueta && !campana.titulo.toLowerCase().includes(campana.etiqueta.toLowerCase()) ? <div className="acr-co-papeles">{campana.etiqueta}</div> : null}
                        {papeles.length ? (
                          <ul className="acr-co-papeles">
                            {papeles.map((papel) => (
                              <li key={papel.publico}>
                                {`${papel.publico}: ${papel.rotulo.toLowerCase()}`}
                                {papel.recordatorioDe ? ` de "${papel.recordatorioDe}"` : ""}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </th>
                      <td>{campana.fecha ? fechaCorta(campana.fecha) : "—"}</td>
                      <td className="is-num">{cifra(campana.entregados)}</td>
                      <td className="is-num">{cifra(campana.respuestas)}</td>
                      <td className="is-num">{campana.entregados && campana.respuestas != null ? pctConEspacio((campana.respuestas / campana.entregados) * 100) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <aside className="acr-co-derecha" aria-label="Audiencia y umbrales">
        <section className="acr-av-panel" aria-label="Audiencia">
          <header className="acr-av-panel-cabecera">
            <h3>Audiencia</h3>
            <EstadoChip label="Conectada" tone="success" />
          </header>
          <div className="acr-co-cuerpo">
            {/* Sin la lista de audiencias de la cuenta no hay nombre que mostrar: no se pone el identificador en su lugar. */}
            <strong className="acr-co-audiencia" title={`Lista ${estado.list_id}`}>{audiencias.some((item) => item.id === estado.list_id) ? nombreAudiencia(estado.list_id, audiencias) : "Audiencia de Mailchimp"}</strong>
            <span className="acr-av-tenue">{estado.leido_at ? `Leída el ${corteCorto(estado.leido_at)}` : "Sin leer"}</span>
            <dl className="acr-co-cifras">
              <div><dt>Envíos leídos</dt><dd className="acr-av-num">{cifra(estado.envios.length)}</dd></div>
              <div><dt>Respuestas atribuidas</dt><dd className="acr-av-num">{cifra(respuestasAtribuidas)}</dd></div>
              <div><dt>Inválidos</dt><dd className="acr-av-num">{cifra(invalidos)}</dd></div>
            </dl>
            <span className="acr-co-acciones">
              <button type="button" className="acr-av-boton" onClick={onLeer} disabled={Boolean(lectura)}>
                {lectura ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
                {lectura ? `Leyendo${lectura.percent != null ? ` ${Math.round(lectura.percent)} %` : ""}` : "Leer Mailchimp"}
              </button>
              <button type="button" className="acr-av-boton" onClick={onCambiarAudiencia} disabled={Boolean(lectura)}>Cambiar audiencia</button>
            </span>
          </div>
        </section>
        <section className="acr-av-panel" aria-label="Umbrales de ritmo">
          <header className="acr-av-panel-cabecera"><h3>Umbrales de ritmo <span className="acr-av-tenue">Sobre el último envío</span></h3></header>
          <ul className="acr-co-cuerpo acr-co-umbrales">
            {/* Una fila por regla, con la acción en el chip: las quejas tienen dos umbrales y no se repite el rótulo. */}
            <li><span>Bajas, para espaciar</span><EstadoChip label={`Desde ${porcentaje(u.baja_espaciar)}`} tone="warn" /></li>
            <li><span>Quejas, para espaciar</span><EstadoChip label={`Desde ${porcentaje(u.queja_espaciar)}`} tone="warn" /></li>
            <li><span>Quejas, para detener</span><EstadoChip label={`Desde ${porcentaje(u.queja_detener)}`} tone="danger" /></li>
            <li><span>Respuestas menores que bajas</span><EstadoChip label="Espaciar" tone="warn" /></li>
          </ul>
        </section>
        <section className="acr-av-panel" aria-label="Tasa sobre la base alcanzable">
          <header className="acr-av-panel-cabecera"><h3>Tasa sobre la base alcanzable</h3></header>
          <ul className="acr-co-cuerpo acr-co-tasas">
            {tasas.map((item) => (
              <li key={item.publico} className={clasePublico(paleta, item.publico)}>
                <span><i className="mon-publico-punto" aria-hidden="true" />{item.publico}</span>
                <span className="acr-av-pista"><i style={{ width: `${((item.tasa ?? 0) / maxTasa) * 100}%` }} /></span>
                <b className="acr-av-num">{item.tasa == null ? "—" : pctConEspacio(item.tasa * 100)}</b>
              </li>
            ))}
          </ul>
        </section>
        <section className="acr-av-panel" aria-label="Correos inválidos">
          <header className="acr-av-panel-cabecera">
            <h3>Correos inválidos <span className="acr-av-tenue acr-av-num">{cifra(invalidos)}</span></h3>
            <button
              type="button"
              className="acr-av-boton"
              disabled={!estado.invalidos.filas.length || csv.enCurso}
              onClick={() => { void csv.ejecutar(async () => archivoCsv(csvDeInvalidos(estado.invalidos.filas, titulos, motivoInvalido), "correos-invalidos.csv")); }}
            >
              <Download size={14} aria-hidden="true" /> Exportar CSV
            </button>
          </header>
          <EntregaEnBloque entrega={csv} inset />
          {estado.invalidos.por_actor.some((item) => (item.n ?? 0) > 0) ? (
            <ul className="acr-co-cuerpo acr-co-umbrales">
              {estado.invalidos.por_actor.filter((item) => (item.n ?? 0) > 0).sort((a, b) => (b.n ?? 0) - (a.n ?? 0)).map((item) => (
                <li key={item.actor}><span>{item.actor}</span><b className="acr-av-num">{cifra(item.n)}</b></li>
              ))}
            </ul>
          ) : null}
        </section>
      </aside>
    </div>
  );
}

/**
 * Control › Correo (ficha Ctl1): cómo rinde cada envío y cuándo insistir.
 * Con la audiencia leída, la secuencia por público, el embudo de cada envío al
 * público elegido (`foco`) y las campañas; a la derecha, audiencia, umbrales,
 * tasa sobre la base alcanzable e inválidos. Conectar, elegir audiencia y los
 * estados vacíos siguen en la vista de siempre (`AvanceCorreoVista`).
 */
export function Correo() {
  const correo = useCorreoMailchimp();
  const [foco, escribirFoco] = useFocoMonitoreo();
  const { s } = correo;
  const fase = faseCorreo({ estado: s.estado, cargando: s.cargando, error: s.error });
  if (fase !== "listo" || !s.estado || correo.cambiando) return <AvanceCorreoVista {...correo} />;
  return (
    <CorreoVista
      estado={s.estado}
      audiencias={s.audiencias}
      foco={foco}
      lectura={s.lectura}
      aviso={s.aviso}
      error={s.error}
      onElegirPublico={(publico) => escribirFoco(publico)}
      onLeer={correo.onActualizar}
      onCambiarAudiencia={correo.onCambiar}
    />
  );
}
