import { SIN_CIFRA } from "../../../../../../lib/formatoNumero";
import { useMemo, useState } from "react";
import { Download, Search, SearchX, Users } from "lucide-react";
import { Termino } from "../../../../../../components/Termino";
import type { MonitoreoInternalQueries } from "../../../../../../api/client";
import { useFocoMonitoreo } from "../../../../useMonitoreoDireccion";
import { fmt } from "../../formato";
import { fechaCorta } from "../../avance/graficosDeAvance";
import {
  conRespuestaPor,
  csvDePersonas,
  estadoPorPublico,
  filtrarPersonas,
  ORDEN_DE_ESTADOS,
  pagina,
  personasDe,
  ROTULO_DE_ESTADO,
  type EstadoDePersona,
} from "./personasModelo";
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
import { alClicDeFilaQueReenvia } from "../../../../../../components/filaQueReenvia";
import { Fecha } from "../../../../../../components/Fecha";

/** Estados que van como columna en «Estado por público»; los demás aparecen si hay. */
const COLUMNAS_FIJAS: readonly EstadoDePersona[] = ["efectiva", "sin-respuesta", "parcial", "rechazo"];

function Barras({ titulo, filas }: { titulo: string; filas: Array<{ rotulo: string; casos: number }> }) {
  const maximo = Math.max(1, ...filas.map((fila) => fila.casos));
  return (
    <section className="acr-cr-lista" aria-label={titulo}>
      <span className="acr-av-antetitulo">{titulo}</span>
      {filas.length ? (
        <ul>
          {filas.map((fila) => (
            <li key={fila.rotulo}>
              <span>{fila.rotulo}</span>
              {/* Con una sola categoría la barra siempre está llena: no dice nada (K1). */}
              {filas.length > 1 ? <span className="acr-av-pista"><i style={{ width: `${(fila.casos / maximo) * 100}%` }} /></span> : null}
              <b className="acr-av-num">{fmt(fila.casos)}</b>
            </li>
          ))}
        </ul>
      ) : <VacioDeBloque icono={<Users size={15} />} titulo="Nadie de este público respondió todavía." />}
    </section>
  );
}

/**
 * Control › Personas (ficha Ctl8): en qué está cada persona del padrón. A la
 * izquierda el estado por público, que filtra la tabla (`foco=<público>`), y
 * el canal y el cruce de quienes respondieron; a la derecha la tabla
 * paginada con buscador, estados y exportación.
 */
export function Personas({ consultas }: { consultas: MonitoreoInternalQueries }) {
  const casos = consultas.case_rollup?.length ? consultas.case_rollup : consultas.cases;
  const personas = useMemo(() => personasDe(casos), [casos]);
  const filas = useMemo(() => estadoPorPublico(personas), [personas]);
  const paleta = useMemo(() => paletaDePublicos(personas.map((persona) => persona.publico)), [personas]);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const publico = foco && filas.some((fila) => fila.publico === foco) ? foco : null;
  const [estado, setEstado] = useState<EstadoDePersona | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [numero, setNumero] = useState(1);
  const csv = useEntrega("Personas del padrón", { formato: "csv", articulo: "las" });
  const delPublico = useMemo(() => (publico ? personas.filter((persona) => persona.publico === publico) : personas), [personas, publico]);
  const filtradas = useMemo(() => filtrarPersonas(personas, { publico, estado, busqueda }), [personas, publico, estado, busqueda]);
  // Si todos los que respondieron entraron por el mismo canal y cruzaron igual, la columna repetiría lo mismo en cada fila.
  const canalVaria = useMemo(() => {
    const vistos = new Set(personas.filter((persona) => persona.canal || persona.comoCruzo).map((persona) => `${persona.canal}|${persona.comoCruzo}`));
    return vistos.size > 1;
  }, [personas]);
  const vista = pagina(filtradas, numero);
  const columnas = ORDEN_DE_ESTADOS.filter((clave) => COLUMNAS_FIJAS.includes(clave) || filas[0]?.porEstado[clave]);
  const elegir = (valor: string | null) => {
    escribirFoco(valor);
    setNumero(1);
  };

  if (!personas.length) {
    return (
      <PestanaSinContenido titulo="Estado por público" icono={<Users size={18} />} motivo="El corte todavía no trae el cruce del padrón persona por persona." descripcion="Aparece al actualizar, cuando cada público tiene su padrón conectado." />
    );
  }

  return (
    <div className="acr-ps" data-qa-geometry-group="acreditacion-control-personas" data-qa-geometry-contract="intrinsic">
      <div className="acr-ps-izquierda">
        <section className="acr-av-panel" aria-label="Estado por público">
          <CabeceraDeTarjeta primera><h3>Estado por público</h3></CabeceraDeTarjeta>
          <table className="acr-pub-tabla acr-ps-estados">
            <thead>
              <tr>
                <th scope="col"><Termino>Público</Termino></th>
                {columnas.map((clave) => <th key={clave} scope="col" className="is-num">{ROTULO_DE_ESTADO[clave]}</th>)}
              </tr>
            </thead>
            <tbody data-filas-reenvian="" data-clic-delegado="la fila entera elige o abre su caso" onClick={alClicDeFilaQueReenvia}>
              {filas.map((fila) => {
                const activa = fila.publico === publico;
                return (
                  <tr key={fila.publico ?? "todos"} className={activa ? "is-activa" : undefined}>
                    <th scope="row">
                      <button type="button" className={`acr-pub-nombre${fila.publico ? ` acr-celda-publico ${clasePublico(paleta, fila.publico)}` : ""}`} aria-pressed={activa} onClick={() => elegir(fila.publico)}>
                        {fila.publico ? <i className="mon-publico-punto" aria-hidden="true" /> : null}
                        {fila.publico ?? "Todos los públicos"}
                      </button>
                      <span className="acr-av-apilada acr-ps-barra" role="img" aria-label={columnas.map((clave) => `${ROTULO_DE_ESTADO[clave]}: ${fmt(fila.porEstado[clave])}`).join("; ")}>
                        {ORDEN_DE_ESTADOS.map((clave) => (fila.porEstado[clave] ? <span key={clave} className={`is-${clave}`} style={{ flexGrow: fila.porEstado[clave] }} /> : null))}
                      </span>
                    </th>
                    {columnas.map((clave) => <td key={clave} className="is-num">{fmt(fila.porEstado[clave])}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section className="acr-av-panel acr-ps-respondieron" aria-label="Quiénes respondieron">
          <header className="acr-av-panel-cabecera">
            <h3>Quiénes respondieron <span className="acr-av-tenue">{publico ?? "Todos los públicos"}</span></h3>
          </header>
          <div className="acr-cr-listas">
            <Barras titulo="Por canal" filas={conRespuestaPor(delPublico, "canal")} />
            <Barras titulo="Cómo cruzó" filas={conRespuestaPor(delPublico, "comoCruzo")} />
          </div>
        </section>
      </div>

      <section className="acr-av-panel acr-ps-tabla" aria-label="Personas del padrón">
        <header className="acr-av-panel-cabecera acr-ps-filtros">
          <label className="acr-pr-buscador">
            <Search size={14} aria-hidden="true" />
            <input type="search" value={busqueda} onChange={(event) => { setBusqueda(event.target.value); setNumero(1); }} placeholder="Código personal, canal o cruce" aria-label="Buscar personas" />
          </label>
          <div className="acr-ps-chips" role="group" aria-label="Estado">
            <button type="button" className={`acr-av-chip${estado == null ? " is-activo" : ""}`} aria-pressed={estado == null} onClick={() => { setEstado(null); setNumero(1); }}>Todos</button>
            {columnas.map((clave) => (
              <button key={clave} type="button" className={`acr-av-chip${estado === clave ? " is-activo" : ""}`} aria-pressed={estado === clave} onClick={() => { setEstado(clave); setNumero(1); }}>
                {ROTULO_DE_ESTADO[clave]}
              </button>
            ))}
          </div>
          <button type="button" className="acr-av-boton" onClick={() => { void csv.ejecutar(async () => archivoCsv(csvDePersonas(filtradas), "personas-del-padron.csv")); }} disabled={!filtradas.length || csv.enCurso}>
            <Download size={14} aria-hidden="true" /> Exportar CSV
          </button>
        </header>
        <EntregaEnBloque entrega={csv} inset />
        <MarcoDesplazable etiqueta="Personas del padrón">
          {vista.filas.length ? (
            <table className="acr-pub-tabla">
              <thead>
                <tr>
                  <th scope="col">Código personal</th>
                  <th scope="col"><Termino>Público</Termino></th>
                  <th scope="col">Estado</th>
                  {canalVaria ? <th scope="col">Canal y cruce</th> : null}
                  <th scope="col" className="is-num">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {vista.filas.map((persona) => (
                  <tr key={persona.clave}>
                    <th scope="row" className="acr-av-num">{persona.llave}</th>
                    <td><span className={`acr-celda-publico ${clasePublico(paleta, persona.publico)}`}><i className="mon-publico-punto" aria-hidden="true" />{persona.publico}</span></td>
                    <td><span className="acr-ps-estado"><i className={`acr-av-punto is-${persona.estado}`} aria-hidden="true" />{ROTULO_DE_ESTADO[persona.estado]}</span></td>
                    {canalVaria ? (
                      <td>
                        <span className="acr-celda-doble">
                          <span>{persona.canal || "—"}</span>
                          {persona.comoCruzo ? <small>{persona.comoCruzo}</small> : null}
                        </span>
                      </td>
                    ) : null}
                    <td className="is-num"><Fecha valor={persona.fecha}>{persona.fecha ? fechaCorta(persona.fecha) : SIN_CIFRA}</Fecha></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <VacioDeBloque vacio="sin-coincidencias" icono={<SearchX size={15} />} titulo="Nadie coincide con estos filtros." descripcion="Quita el estado o el público elegido, o cambia la búsqueda." />}
        </MarcoDesplazable>
        <footer className="acr-ps-pie">
          <span className="acr-av-tenue">{`${fmt(filtradas.length)} ${filtradas.length === 1 ? "persona" : "personas"}`}</span>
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
