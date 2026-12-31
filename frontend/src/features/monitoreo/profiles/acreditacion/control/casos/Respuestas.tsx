import { useEffect, useMemo, useState } from "react";
import { useFocoMonitoreo } from "../../../../useMonitoreoDireccion";
import { EstadoChip } from "../../../../../../components/EstadoChip";
import { Download, Inbox, Search, SearchX } from "lucide-react";
import type { MonitoreoInternalQueries } from "../../../../../../api/client";
import { fmt } from "../../formato";
import { fechaCorta } from "../../avance/graficosDeAvance";
import { pagina } from "./personasModelo";
import { conteoDeFaceta, csvDeRespuestas, FACETAS, filtrarRespuestas, respuestasDe, type Seleccion } from "./respuestasModelo";
import { archivoCsv } from "../../../../../../components/entregables/archivoLocal";
import { EntregaEnBloque } from "../../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../../entregas/useEntrega";
import "../../avance/avance.css";
import "./cruce.css";
import "./personas.css";
import { CabeceraDeTarjeta } from "../../navegacion/rotuloDePestana";
import { PestanaSinContenido, VacioDeBloque } from "../../piezas/AvisoDeTarjeta";
import { MarcoDesplazable } from "../../piezas/MarcoDesplazable";
import { clasePublico, paletaDePublicos } from "../../paletaPublicos";
import "../../paletaPublicos.css";

/**
 * Control › Respuestas (ficha Ctl9): qué llegó de cada plataforma. Facetas
 * con su conteo a la izquierda; la tabla, la más reciente primero, con
 * buscador, páginas y exportación.
 */
export function Respuestas({ consultas }: { consultas: MonitoreoInternalQueries }) {
  const respuestas = useMemo(() => respuestasDe(consultas.cases), [consultas.cases]);
  const [seleccion, setSeleccion] = useState<Seleccion>({});
  // `foco` trae la respuesta que se buscó en el buscador general.
  const [foco] = useFocoMonitoreo();
  const [busqueda, setBusqueda] = useState(foco ?? "");
  useEffect(() => { if (foco) setBusqueda(foco); }, [foco]);
  const [numero, setNumero] = useState(1);
  const csv = useEntrega("Respuestas recibidas", { formato: "csv", articulo: "las" });
  const filtradas = useMemo(() => filtrarRespuestas(respuestas, seleccion, busqueda), [respuestas, seleccion, busqueda]);
  const vista = pagina(filtradas, numero);
  const cuentan = respuestas.filter((respuesta) => respuesta.cuenta).length;
  const paleta = useMemo(() => paletaDePublicos(respuestas.map((respuesta) => respuesta.publico)), [respuestas]);
  // Con un solo canal la columna repite lo mismo en cada fila (la faceta ya lo dice) y empuja la tabla a desplazarse a 1024.
  const variosCanales = useMemo(() => new Set(respuestas.map((respuesta) => respuesta.canal)).size > 1, [respuestas]);

  if (!respuestas.length) {
    return (
      <PestanaSinContenido titulo="Respuestas recibidas" icono={<Inbox size={18} />} motivo="El corte todavía no trae respuestas de las plataformas." descripcion="Llegan al actualizar, desde las encuestas conectadas en Insumos › Fuentes." />
    );
  }

  return (
    <div className="acr-ps is-respuestas" data-qa-geometry-group="acreditacion-control-respuestas" data-qa-geometry-contract="intrinsic">
      <nav className="acr-av-panel acr-pr-filtros" aria-label="Facetas de las respuestas">
        {/* El rótulo va en la primera tarjeta, la de la izquierda, como en el resto de Control (K6): en la cola saltaba al centro. */}
        <CabeceraDeTarjeta primera>{null}</CabeceraDeTarjeta>
        <div className="acr-pr-filtros-cuerpo" data-qa-geometry-capacity="owned">
          <p className="acr-rs-total">
            <b className="acr-av-num">{fmt(respuestas.length)}</b>
            <span className="acr-av-tenue">respuestas</span>
            <EstadoChip label={`${fmt(cuentan)} cuentan`} tone="info" detail="Respuestas que cuentan en el avance" />
          </p>
          {FACETAS.map(({ id, rotulo }) => (
            <section key={id} className="acr-pr-grupo">
              <h3 className="acr-av-antetitulo">{rotulo}</h3>
              <ul>
                {conteoDeFaceta(respuestas, id, seleccion).map(({ valor, casos }) => {
                  const activa = seleccion[id] === valor;
                  return (
                    <li key={valor}>
                      <button
                        type="button"
                        className={activa ? "is-activo" : undefined}
                        aria-pressed={activa}
                        onClick={() => { setSeleccion((previa) => ({ ...previa, [id]: activa ? undefined : valor })); setNumero(1); }}
                      >
                        <span>{valor}</span>
                        <b className="acr-av-num">{fmt(casos)}</b>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </nav>
      <section className="acr-av-panel acr-ps-tabla" aria-label="Respuestas recibidas">
        <CabeceraDeTarjeta className="acr-ps-filtros">
          <label className="acr-pr-buscador">
            <Search size={14} aria-hidden="true" />
            <input type="search" value={busqueda} onChange={(event) => { setBusqueda(event.target.value); setNumero(1); }} placeholder="Respuesta, público o encuesta" aria-label="Buscar respuestas" />
          </label>
          <span className="acr-av-tenue acr-ps-chips">Las más recientes primero</span>
          <button type="button" className="acr-av-boton" onClick={() => { void csv.ejecutar(async () => archivoCsv(csvDeRespuestas(filtradas), "respuestas-recibidas.csv")); }} disabled={!filtradas.length || csv.enCurso}>
            <Download size={14} aria-hidden="true" /> Exportar CSV
          </button>
        </CabeceraDeTarjeta>
        <EntregaEnBloque entrega={csv} inset />
        <MarcoDesplazable etiqueta="Respuestas recibidas">
          {vista.filas.length ? (
            <table className="acr-pub-tabla">
              <thead>
                <tr>
                  <th scope="col">Respuesta</th>
                  <th scope="col">Público y encuesta</th>
                  {variosCanales ? <th scope="col">Canal</th> : null}
                  <th scope="col">Estado</th>
                  <th scope="col">Cruce</th>
                  <th scope="col">Avance</th>
                </tr>
              </thead>
              <tbody>
                {vista.filas.map((respuesta) => (
                  <tr key={respuesta.clave}>
                    <th scope="row">
                      <span className="acr-celda-doble">
                        <span className="acr-av-num">{respuesta.id}</span>
                        <small>{respuesta.recibida ? `Recibida el ${fechaCorta(respuesta.recibida)}` : "Sin fecha"}</small>
                      </span>
                    </th>
                    <td>
                      <span className="acr-celda-doble">
                        <span className={`acr-celda-publico ${clasePublico(paleta, respuesta.publico)}`}><i className="mon-publico-punto" aria-hidden="true" />{respuesta.publico}</span>
                        {respuesta.encuesta ? <small>{respuesta.encuesta}</small> : null}
                      </span>
                    </td>
                    {variosCanales ? <td>{respuesta.canal}</td> : null}
                    <td>{respuesta.estado}</td>
                    <td>{respuesta.cruce}</td>
                    <td><EstadoChip label={respuesta.cuenta ? "Cuenta" : "No cuenta"} tone={respuesta.cuenta ? "success" : "neutral"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <VacioDeBloque vacio="sin-coincidencias" icono={<SearchX size={15} />} titulo="Ninguna respuesta coincide con estos filtros." descripcion="Quita una faceta o cambia la búsqueda." />}
        </MarcoDesplazable>
        <footer className="acr-ps-pie">
          <span className="acr-av-tenue">{`${fmt(filtradas.length)} ${filtradas.length === 1 ? "respuesta" : "respuestas"}`}</span>
          <span className="acr-ps-paginas">
            <button type="button" className="acr-av-boton" disabled={vista.actual <= 1} onClick={() => setNumero(vista.actual - 1)}>Anterior</button>
            <span className="acr-av-num">{`Página ${fmt(vista.actual)} de ${fmt(vista.paginas)}`}</span>
            <button type="button" className="acr-av-boton" disabled={vista.actual >= vista.paginas} onClick={() => setNumero(vista.actual + 1)}>Siguiente</button>
          </span>
        </footer>
      </section>
    </div>
  );
}
