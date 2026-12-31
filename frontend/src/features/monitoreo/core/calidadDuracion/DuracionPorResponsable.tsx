import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { ChevronDown, Clipboard } from "../../../../vendor/lucide-react";
import { copiarTexto } from "../../../../lib/portapapeles";
import { mensajeDeCasosCortos } from "./copiaDeCasos";
import { EstadoChip } from "../../../../components/EstadoChip";
import { formatoDecimal } from "../../../../lib/formatoNumero";
import { alClicDeFilaQueReenvia } from "../../../../components/filaQueReenvia";
import { BloqueDeMonitoreo } from "../BloqueDeMonitoreo";
import { useFocoMonitoreo } from "../../useMonitoreoDireccion";
import {
  fechaDelEnvio,
  corteEnTexto,
  duracionDeCaso,
  type CasoDeDuracion,
  type ModeloCalidadDuracion,
  type ResponsableDeDuracion,
  type SeccionDelResponsable,
} from "./calidadDuracionModelo";
import { claveDe, codigoALaVista, FichaDelCaso, fmt, minutos, ROTULO_DE_ORIGEN } from "./FichaDelCaso";
import { FILAS_DE_LISTA, useFilasALaVista } from "./filasALaVista";
import { Fecha } from "../../../../components/Fecha";

/** Una columna más en la tabla de casos (territorial: distrito, UMP y GPS). */
export type ColumnaDelCaso = { titulo: string; valor: (caso: CasoDeDuracion) => ReactNode };

/** Filas a la vista antes de "Ver todos". */
const FILAS_A_LA_VISTA = 15;

/** "10.1 %" con un espacio que no se parte: la cifra y su signo quedan en la misma línea. */
const pct = (parte: number, base: number) => (base > 0 ? `${formatoDecimal((100 * parte) / base, 1)}\u00a0%` : "0\u00a0%");
/** "Operador" da "operadores", "Responsable" da "responsables". */
const plural = (rotulo: string) => { const r = rotulo.toLowerCase(); return /[aeiou]$/.test(r) ? `${r}s` : `${r}es`; };

/** Bajo el umbral del estudio: la alerta. */
const enAlerta = (caso: CasoDeDuracion) => caso.clase === "corta" || caso.clase === "muy_corta";

/**
 * Control › Calidad, la duración por responsable: una fila por encuestador u operador con cada efectiva en escala
 * como un punto sobre los minutos. Una entrevista larga o media no es un problema, así que solo se resaltan dos
 * cosas: el 10 % más corto del equipo y las que bajan del umbral del estudio, que son la alerta. La fila abierta
 * muestra su desempeño frente al equipo y sus casos de esa cola baja, con la ficha al lado.
 *
 * Reemplaza a la tabla por responsable y a la lista "Caso por caso", que con cientos de casos no se podía leer.
 */
export function DuracionPorResponsable({ modelo, rotulo, onAbrirCaso, accionDelCaso, nombreDe = (nombre) => nombre, columnasDelCaso = [], cifraDelResponsable }: {
  modelo: ModeloCalidadDuracion;
  rotulo: string;
  onAbrirCaso?: (caso: CasoDeDuracion) => void;
  accionDelCaso?: (caso: CasoDeDuracion) => ReactNode;
  /** Cómo se muestra el nombre del responsable (territorial: "P108, Nombre"). */
  nombreDe?: (responsable: string) => string;
  columnasDelCaso?: ColumnaDelCaso[];
  /** Una cifra más del perfil en el tablero de cada responsable (territorial: el GPS). */
  cifraDelResponsable?: (responsable: string) => ReactNode;
}) {
  const [foco] = useFocoMonitoreo();
  const umbral = corteEnTexto(modelo.umbralSegundos);
  // Primero quien tiene alertas; después quien concentra más del 10 % más corto.
  const filas = useMemo(() => [...modelo.responsables].sort((a, b) =>
    b.menosDelUmbral - a.menosDelUmbral || b.enColaBaja - a.enColaBaja || a.responsable.localeCompare(b.responsable)), [modelo.responsables]);
  const casoEnFoco = modelo.casosParteBaja.find((caso) => claveDe(caso) === foco) ?? null;
  const [abierto, setAbierto] = useState<string | null>(
    () => casoEnFoco?.responsable ?? filas.find((fila) => fila.menosDelUmbral > 0 || fila.enColaBaja > 0)?.responsable ?? null,
  );
  const [todos, setTodos] = useState(false);
  const { tope, recortada } = useMemo(() => topeDeEscala(modelo), [modelo]);
  const indiceAbierto = filas.findIndex((fila) => fila.responsable === abierto);
  // La fila abierta queda a la vista aunque esté más abajo del corte.
  const visibles = todos || indiceAbierto >= FILAS_A_LA_VISTA ? filas : filas.slice(0, FILAS_A_LA_VISTA);
  const p10 = modelo.p10Minutos;
  const posicion = (valor: number) => `${Math.min(100, Math.max(0, (valor / tope) * 100))}%`;

  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-cdur-panel"
      aria-labelledby="mon-cdur-responsables"
      data-qa-geometry-member="responsables"
      titulo={`Duración por ${rotulo.toLowerCase()}`}
      tituloId="mon-cdur-responsables"
      bajada={`Cada punto es un envío válido de hasta ${corteEnTexto(modelo.apartarSegundos)}. Se resaltan el 10 % más corto del equipo${p10 != null ? ` (menos de ${minutos(p10)})` : ""} y los de menos de ${umbral}`}
      acciones={(
        <span className="mon-cdur-leyenda mon-cdur-leyenda--puntos" aria-hidden="true">
          <span className="is-alerta">{`Menos de ${umbral}`}</span>
          <span className="is-cola">10 % más corto</span>
          <span className="is-resto">Resto</span>
        </span>
      )}
    >
      <div className="mon-cdur-resp">
        <div className="mon-cdur-resp-cabecera" aria-hidden="true">
          <span>{rotulo}</span>
          <span className="mon-cdur-resp-escala">
            <span>0 min</span>
            {p10 != null ? <span className="is-p10" style={{ left: posicion(p10) }}>{`P10 ${minutos(p10)}`}</span> : null}
            <span>{`${formatoDecimal(tope, 0)} min${recortada ? " o más" : ""}`}</span>
          </span>
          <span className="is-num">Mediana</span>
        </div>
        <ul className="mon-cdur-resp-lista">
          {visibles.map((fila) => {
            const esAbierta = fila.responsable === abierto;
            const idTablero = `mon-cdur-tablero-${slug(fila.responsable)}`;
            return (
              <li key={fila.responsable} className={esAbierta ? "is-abierta" : undefined}>
                <button
                  type="button"
                  className="mon-cdur-resp-fila"
                  data-estilo-propio=""
                  aria-expanded={esAbierta}
                  aria-controls={esAbierta ? idTablero : undefined}
                  onClick={() => setAbierto(esAbierta ? null : fila.responsable)}
                >
                  <span className="mon-cdur-resp-nombre">
                    <b>{nombreDe(fila.responsable)}</b>
                    <span>
                      {`${fmt(fila.conDuracion)} ${fila.conDuracion === 1 ? "envío válido" : "envíos válidos"}, ${fmt(fila.enColaBaja)} en el 10 % más corto`}
                      {fila.menosDelUmbral ? <>{", "}<em>{`${fmt(fila.menosDelUmbral)} de menos de ${umbral}`}</em></> : null}
                    </span>
                  </span>
                  <Puntos fila={fila} modelo={modelo} posicion={posicion} />
                  <span className="mon-cdur-resp-mediana">{minutos(fila.medianaMinutos)}</span>
                  <ChevronDown size={15} aria-hidden="true" className="mon-cdur-resp-chevron" />
                </button>
                {esAbierta ? (
                  <TableroDelResponsable
                    id={idTablero}
                    fila={fila}
                    nombre={nombreDe(fila.responsable)}
                    modelo={modelo}
                    umbral={umbral}
                    onAbrirCaso={onAbrirCaso}
                    accionDelCaso={accionDelCaso}
                    columnas={columnasDelCaso}
                    cifraExtra={cifraDelResponsable?.(fila.responsable)}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
        {filas.length > FILAS_A_LA_VISTA && indiceAbierto < FILAS_A_LA_VISTA ? (
          <button type="button" className="mon-cdur-ver-todos" data-estilo-propio="" onClick={() => setTodos((valor) => !valor)}>
            {todos ? `Ver los primeros ${FILAS_A_LA_VISTA}` : `Ver los ${fmt(filas.length)} ${plural(rotulo)}`}
          </button>
        ) : null}
      </div>
    </BloqueDeMonitoreo>
  );
}

/**
 * El tope de la escala: el percentil 95 del equipo redondeado hacia arriba a 5 min, para que unas pocas entrevistas
 * largas no aplasten la parte baja, que es la que se mira. Las que lo pasan quedan en el borde derecho.
 */
function topeDeEscala(modelo: ModeloCalidadDuracion): { tope: number; recortada: boolean } {
  const todos = modelo.responsables.flatMap((fila) => fila.minutos).sort((a, b) => a - b);
  const mayor = todos.length ? todos[todos.length - 1] : 0;
  const p95 = todos.length ? todos[Math.min(todos.length - 1, Math.floor(0.95 * (todos.length - 1)))] : 0;
  const minimo = Math.max((modelo.umbralSegundos / 60) * 1.5, (modelo.p10Minutos ?? 0) * 1.5, 1);
  const tope = Math.max(minimo, Math.ceil(p95 / 5) * 5);
  return mayor > tope ? { tope, recortada: true } : { tope: Math.max(minimo, Math.ceil(mayor / 5) * 5), recortada: false };
}

const slug = (texto: string) => texto.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sin-nombre";

/** Cada efectiva como un punto; la altura varía un poco para que los puntos iguales no se tapen. */
function Puntos({ fila, modelo, posicion }: { fila: ResponsableDeDuracion; modelo: ModeloCalidadDuracion; posicion: (valor: number) => string }) {
  const p10 = modelo.p10Minutos;
  return (
    <span
      className="mon-cdur-puntos"
      // C1: los puntos son variantes de un mismo marco (7 x 7 px) y se declaran `equal`; la línea del P10 no es
      // miembro. Sin puntos no hay grupo: un grupo visible sin miembros es una laguna para el gate.
      data-qa-geometry-group={fila.minutos.length ? "calidad-duracion/puntos" : undefined}
      data-qa-geometry-contract={fila.minutos.length ? "equal" : undefined}
      role="img"
      aria-label={fila.minutos.length
        ? `${fmt(fila.minutos.length)} envíos válidos entre ${formatoDecimal(fila.minutos[0], 1)} y ${formatoDecimal(fila.minutos[fila.minutos.length - 1], 1)} min`
        : "Sin envíos válidos en escala"}
    >
      {p10 != null ? <i className="mon-cdur-puntos-p10" style={{ left: posicion(p10) }} /> : null}
      {fila.minutos.map((valor, i) => (
        <i
          key={i}
          className={fila.clasesDePunto[i] === "alerta" ? "is-alerta" : fila.clasesDePunto[i] === "cola" ? "is-cola" : undefined}
          style={{ "--x": posicion(valor), "--y": `${((i * 7) % 5) * 2.5 - 5}px` } as CSSProperties}
          data-qa-geometry-member=""
        />
      ))}
    </span>
  );
}

/** El desempeño del responsable frente al equipo y sus casos de la cola baja con la ficha. */
function TableroDelResponsable({ id, fila, nombre, modelo, umbral, onAbrirCaso, accionDelCaso, columnas, cifraExtra }: {
  id: string;
  fila: ResponsableDeDuracion;
  nombre: string;
  modelo: ModeloCalidadDuracion;
  umbral: string;
  onAbrirCaso?: (caso: CasoDeDuracion) => void;
  accionDelCaso?: (caso: CasoDeDuracion) => ReactNode;
  columnas: ColumnaDelCaso[];
  cifraExtra?: ReactNode;
}) {
  const [foco, escribirFoco] = useFocoMonitoreo();
  const casos = useMemo(() => modelo.casosParteBaja.filter((caso) => caso.responsable === fila.responsable), [modelo, fila.responsable]);
  const elegido = onAbrirCaso ? null : casos.find((caso) => claveDe(caso) === foco) ?? casos[0] ?? null;
  const enFocoAbajo = elegido != null && casos.indexOf(elegido) >= FILAS_DE_LISTA;
  const { visibles, boton } = useFilasALaVista(casos, { siempre: enFocoAbajo });
  const abrir = (caso: CasoDeDuracion) => (onAbrirCaso ? onAbrirCaso(caso) : escribirFoco(claveDe(caso)));
  // Monitoreo no reasigna: los casos cortos se copian para mandárselos al supervisor.
  const [copia, setCopia] = useState<"exito" | "error" | null>(null);
  const copiar = async () => {
    try {
      await copiarTexto(mensajeDeCasosCortos(nombre, casos, umbral));
      setCopia("exito");
    } catch {
      setCopia("error");
    }
  };
  const secciones = modelo.seccionesPorResponsable[fila.responsable] ?? [];
  const apartar = corteEnTexto(modelo.apartarSegundos);
  const enEscala = Math.max(0, fila.conDuracion - fila.apartadas);
  const enEscalaEquipo = Math.max(0, modelo.conDuracion - modelo.apartadas);
  const masLargas = fila.apartadas
    ? `${fmt(fila.apartadas)} de más de ${apartar}${modelo.conAuditoria && fila.recuperadas ? `; ${fmt(fila.recuperadas)} ${fila.recuperadas === 1 ? "recuperada" : "recuperadas"} por auditoría` : ""}`
    : `De ${fmt(modelo.conDuracion)} del equipo`;
  return (
    <div className="mon-cdur-tablero" id={id} role="region" aria-label={`Desempeño de ${nombre}`}>
      <ul className="mon-cdur-tablero-cifras">
        <li>
          <span>Envíos válidos con duración</span>
          <b>{fmt(fila.conDuracion)}</b>
          <small>{masLargas}</small>
        </li>
        <li>
          <span>En el 10 % más corto del equipo</span>
          <b>{`${fmt(fila.enColaBaja)} (${pct(fila.enColaBaja, enEscala)})`}</b>
          <small>{`De ${fmt(enEscala)} de hasta ${apartar}. Equipo: ${pct(modelo.enColaBaja, enEscalaEquipo)}`}</small>
        </li>
        <li className={fila.menosDelUmbral ? "is-alerta" : undefined}>
          <span>{`Menos de ${umbral}`}</span>
          <b>{`${fmt(fila.menosDelUmbral)} (${pct(fila.menosDelUmbral, fila.conDuracion)})`}</b>
          <small>{`De ${fmt(fila.conDuracion)} con duración. Equipo: ${pct(modelo.menosDelUmbral, modelo.conDuracion)}`}</small>
        </li>
        <li>
          <span>Mediana</span>
          <b>{minutos(fila.medianaMinutos)}</b>
          <small>{`Equipo: ${minutos(modelo.medianaMinutos)}`}</small>
        </li>
        {fila.desplazamiento.conUbicacion ? (
          <li>
            <span>Más de 150 m durante la entrevista</span>
            <b>{`${fmt(fila.desplazamiento.masDe150)} (${pct(fila.desplazamiento.masDe150, fila.desplazamiento.conUbicacion)})`}</b>
            <small>
              {`De ${fmt(fila.desplazamiento.conUbicacion)} con ubicación; mediana ${fmt(fila.desplazamiento.medianaM ?? 0)} m. Equipo: ${pct(modelo.desplazamiento.masDe150, modelo.desplazamiento.conUbicacion)}`}
            </small>
          </li>
        ) : null}
        {cifraExtra}
      </ul>

      {secciones.length ? <SeccionesFrenteAlEquipo secciones={secciones} modelo={modelo} /> : null}

      {casos.length ? (
        <div className={`mon-cdur-casos${elegido ? " con-ficha" : ""}`}>
          <div className="mon-cdur-tabla-marco" data-qa-geometry-capacity="owned">
            <table className="mon-cdur-tabla" aria-label={`Envíos válidos de ${nombre} en el 10 % más corto o de menos de ${umbral}`}>
              <thead>
                <tr>
                  <th scope="col">Caso</th>
                  <th scope="col">Envío</th>
                  <th scope="col" className="is-num">Duración</th>
                  {modelo.conAuditoria ? <th scope="col">Origen</th> : null}
                  {columnas.map((columna) => <th key={columna.titulo} scope="col">{columna.titulo}</th>)}
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody data-filas-reenvian="" data-clic-delegado="la fila entera elige o abre su caso" onClick={alClicDeFilaQueReenvia}>
                {visibles.map((caso) => {
                  const activo = elegido != null && claveDe(caso) === claveDe(elegido);
                  return (
                    <tr key={claveDe(caso)} className={activo ? "is-activa" : undefined}>
                      <th scope="row">
                        <button
                          type="button"
                          className="mon-cdur-caso"
                          data-estilo-propio=""
                          aria-pressed={onAbrirCaso ? undefined : activo}
                          aria-label={onAbrirCaso ? `Abrir la ficha del caso ${caso.caso || caso.responseId}` : `Ver la ficha del caso ${caso.caso || caso.responseId}`}
                          title={caso.caso || caso.responseId || undefined}
                          onClick={() => abrir(caso)}
                        >
                          {codigoALaVista(caso.caso || caso.responseId) || "Sin código"}
                        </button>
                      </th>
                      <td className="is-fecha"><Fecha valor={caso.fecha}>{caso.fecha ? fechaDelEnvio(caso.fecha) : "Sin fecha"}</Fecha></td>
                      <td className="is-num">{duracionDeCaso(caso.segundos)}</td>
                      {modelo.conAuditoria ? <td>{ROTULO_DE_ORIGEN[caso.origen ?? ""]}</td> : null}
                      {columnas.map((columna) => <td key={columna.titulo}>{columna.valor(caso)}</td>)}
                      <td><ChipDelCaso caso={caso} umbral={umbral} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="mon-cdur-tabla-pie">
              {boton}
              <button type="button" className="mon-cdur-ver-todos mon-cdur-copiar" data-estilo-propio="" onClick={() => { void copiar(); }} title="Un caso por línea, con su fecha, su duración y por qué entra">
                <Clipboard size={13} aria-hidden="true" /> Copiar los casos
              </button>
              {copia ? <em className={`mon-cdur-copia is-${copia}`} role="status">{copia === "exito" ? "Copiados" : "No se pudo copiar"}</em> : null}
            </div>
          </div>
          {elegido ? <FichaDelCaso caso={elegido} modelo={modelo} umbral={umbral} accion={accionDelCaso?.(elegido)} /> : null}
        </div>
      ) : (
        <p className="mon-cdur-base" data-qa-geometry-empty="legitimo">{`Ningún envío válido de ${nombre} cae en el 10 % más corto del equipo ni baja de ${umbral}.`}</p>
      )}
      {modelo.notaParteBaja ? <p className="mon-cdur-pie">{modelo.notaParteBaja}</p> : null}
    </div>
  );
}

/** Estado del caso: bajo el umbral (alerta) o solo en la cola baja del equipo. */
function ChipDelCaso({ caso, umbral }: { caso: CasoDeDuracion; umbral: string }) {
  if (enAlerta(caso)) return <EstadoChip label={`Menos de ${umbral}`} tone={caso.clase === "muy_corta" ? "danger" : "warn"} />;
  return <EstadoChip label="10 % más corto" tone="neutral" />;
}

/** Más rápido que el equipo en esta proporción o más: se marca, porque una sección apurada es lo que se revisa. */
const MUCHO_MAS_RAPIDO = -0.3;
/** Tope de la barra de diferencia: ±50 % llena la mitad. */
const TOPE_DIFERENCIA = 0.5;

/**
 * El tiempo del responsable en cada sección frente al equipo, las dos medianas en minutos y una barra centrada en
 * cero (a la izquierda, más rápido; a la derecha, más lento). Sin porcentajes: se leen mejor los minutos.
 */
function SeccionesFrenteAlEquipo({ secciones, modelo }: { secciones: SeccionDelResponsable[]; modelo: ModeloCalidadDuracion }) {
  const delEquipo = new Map(modelo.secciones.map((seccion) => [seccion.seccion, seccion.medianaMinutos]));
  const base = Math.max(...secciones.map((s) => s.encuestas));
  return (
    <div className="mon-cdur-tablero-secciones">
      <h5>{`Tiempo por sección frente al equipo, mediana sobre ${fmt(base)} ${base === 1 ? "envío válido" : "envíos válidos"} con auditoría`}</h5>
      <div className="mon-cdur-tabla-marco" data-qa-geometry-capacity="owned">
        <table className="mon-cdur-tabla mon-cdur-frente">
          <thead>
            <tr>
              <th scope="col">Sección</th>
              <th scope="col" className="is-num">Mediana</th>
              <th scope="col" className="is-num">Equipo</th>
              <th scope="col" className="is-barra">
                <span className="mon-cdur-frente-eje" aria-hidden="true"><span>Más rápido</span><span>Más lento</span></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {secciones.map((seccion) => {
              const equipo = delEquipo.get(seccion.seccion) ?? null;
              const propio = seccion.medianaMinutos;
              const diferencia = propio != null && equipo != null && equipo > 0 ? (propio - equipo) / equipo : null;
              const ancho = diferencia == null ? 0 : (Math.min(Math.abs(diferencia), TOPE_DIFERENCIA) / TOPE_DIFERENCIA) * 50;
              const rapido = diferencia != null && diferencia <= MUCHO_MAS_RAPIDO;
              return (
                <tr key={seccion.seccion}>
                  <th scope="row">{seccion.seccion}</th>
                  <td className={`is-num${rapido ? " is-rapido" : ""}`}>{minutos(propio)}</td>
                  <td className="is-num">{minutos(equipo)}</td>
                  <td className="is-barra" aria-hidden="true">
                    <span className="mon-cdur-frente-barra">
                      {diferencia != null && ancho > 0 ? (
                        <i
                          className={rapido ? "is-rapido" : undefined}
                          style={diferencia < 0 ? { right: "50%", width: `${ancho}%` } : { left: "50%", width: `${ancho}%` }}
                        />
                      ) : null}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
