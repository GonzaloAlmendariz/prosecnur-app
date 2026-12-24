import { Termino } from "../../../../components/Termino";
import { formatoDecimal } from "../../../../lib/formatoNumero";
import { useMemo } from "react";

import type { MonitoreoAulasPlanRow } from "../../../../api/monitoreo";
import { ChipHora } from "./AulasSistemaPabellon";
import { colaDeContacto } from "./colaDeContacto";
import { NombreDeFacultad } from "./NombreDeFacultad";
import type { FocoDeCuota } from "./AulasCuotasResumen";
import { fmt } from "./kpisDeAulas";
import { AulasGestionesPorAula } from "./AulasGestionesPorAula";
import { agendamiento } from "./agendamiento";
import { EstadoChip } from "../../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../../components/ModuleCommandBar";

/** El tono de cada estado de la cola, por el color que ya pintaba (P6). */
const TONO_DE_LA_COLA: Record<string, ChromeStatusTone> = {
  "es-sin-empezar": "neutral",
  "es-insistiendo": "warn",
  "es-citada": "success",
  "es-aplicada": "success",
};

/**
 * A quién llamar hoy, y cuánto ha costado agendar.
 *
 * Cuando no queda nadie por llamar, el panel NO se queda vacío: enseña el
 * esfuerzo ya gastado por facultad, que es lo único que el ciclo de contacto
 * todavía puede decir y sirve para la próxima ola.
 */

/**
 * La fecha de una cita, en calendario y no en ISO.
 *
 * `scheduled_date` llega como «2026-09-01», que es el formato en que la guarda
 * el libro pero no en el que nadie agenda: para saber si una cita cae en día
 * laborable hay que leer el día de la semana, y ahí no está.
 *
 * **Lo que no parsea se devuelve entero.** Ese campo lo puede escribir a mano
 * quien edita la agendación en el Excel, así que puede traer «1/9», «lunes» o
 * cualquier cosa; enseñarla tal cual deja ver el error, e inventarle una fecha
 * lo escondería.
 */
const CALENDARIO = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short" });

function diaLegible(iso: string): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return iso;
  return CALENDARIO.format(d).replace(/\.$/, "");
}

export function AulasColaDeContacto({ filas, conReservas, facultadEnFoco, onFoco }: {
  filas: ReadonlyArray<MonitoreoAulasPlanRow>;
  /**
   * El pool con las reservas de cadena — solo para que el rechazo de un
   * titular despierte a su relevo en la cola (caso A). Opcional: sin él, la
   * cola busca el relevo entre sus propias filas.
   */
  conReservas?: ReadonlyArray<MonitoreoAulasPlanRow>;
  /**
   * La facultad enfocada. **Resalta, no filtra**, como en las cinco listas de
   * Avance: ésta es la última lista de facultad del perfil que no participaba
   * del foco, y con ella la pregunta «¿cómo va Derecho?» se contesta también
   * desde Modelo, sin volver a buscar su fila a ojo.
   */
  facultadEnFoco?: string;
  /** Pulsar un nombre pone el foco. Sin esto, los nombres son sólo texto. */
  onFoco?: (foco: FocoDeCuota) => void;
}) {
  const { pendientes, citadas, esfuerzo, yaAplicadasSinCita, rechazadas } = useMemo(() => colaDeContacto(filas, conReservas ?? filas), [filas, conReservas]);
  const distribucionDeGestiones = useMemo(() => agendamiento(filas as never).distribucionDeGestiones, [filas]);
  // Los cuatro estados con su conteo, sin los que valen cero: un «0 con cita»
  // permanente entrena a no mirar la banda.
  const resumen = useMemo(() => {
    const insistiendo = pendientes.filter((p) => p.intentos > 0).length;
    const aplicadas = citadas.filter((c) => c.aplicada).length;
    return [
      { clase: "es-sin-empezar", etiqueta: "Sin contactar", n: pendientes.length - insistiendo },
      { clase: "es-insistiendo", etiqueta: "Insistiendo", n: insistiendo },
      { clase: "es-citada", etiqueta: "Agendados", n: citadas.length - aplicadas },
      // «Aplicados»: la unidad es el curso-horario. Los otros tres peldaños no
      // llevan género —«Sin contactar», «Insistiendo», «Con cita»— y éste se
      // quedó en el femenino de «aula».
      { clase: "es-aplicada", etiqueta: "Aplicados", n: aplicadas },
    ].filter((x) => x.n > 0);
  }, [pendientes, citadas]);
  // Hay desglose sólo si algún grupo mezcla estados; si cada grupo es de un
  // solo color, los chips serían los conteos de las tablas repetidos.
  const desglosa = useMemo(() => {
    const insistiendo = pendientes.filter((p) => p.intentos > 0).length;
    const aplicadas = citadas.filter((c) => c.aplicada).length;
    return (insistiendo > 0 && insistiendo < pendientes.length)
      || (aplicadas > 0 && aplicadas < citadas.length);
  }, [pendientes, citadas]);

  // **Dos causas, y ninguna era la que decía el mensaje.** Con filas presentes la
  // cola sólo queda vacía si TODAS quedan fuera por una razón buena —banco,
  // reserva dormida, ya citada o ya reemplazada—, no porque «no declaren su ciclo
  // de contacto». Ese texto mandaba a rellenar un campo del libro que está bien.
  if (!pendientes.length && !esfuerzo.length) {
    return (
      <p className="mon-profile-muted" data-qa-geometry-capacity="owned" data-qa-geometry-member="true">
        {filas.length
          ? `No queda ningún curso-horario a quien llamar: los ${fmt(filas.length)} del plan están citados, en reserva o ya reemplazados.`
          : "El plan todavía no trae cursos-horario a los que contactar."}
      </p>
    );
  }

  return (
    <div className="aulas-cola" data-qa-geometry-group="aulas-cola" data-qa-geometry-contract="intrinsic">
      <p className="aulas-medio-titulo">A quién llamar</p>
      <p className="aulas-cola-lectura">
        {pendientes.length ? (
          <>
            <strong>{fmt(pendientes.length)}</strong>{" "}
            {pendientes.length === 1 ? "curso-horario sigue" : "cursos-horario siguen"} sin cita,
            el que más lleva va por <strong>{fmt(pendientes[0].intentos)}</strong>{" "}
            {pendientes[0].intentos === 1 ? "intento" : "intentos"}
            {/* Las que salieron de la cola por estar ya aplicadas se DICEN. Si
                el contador baja de 183 a 145 sin explicar por qué, quien lo
                estaba usando para repartir llamadas no sabe si mejoró el dato o
                se perdió trabajo. */}
            {yaAplicadasSinCita ? (
              <em>,{" "}{fmt(yaAplicadasSinCita)} más ya se aplicaron sin cita registrada,
                así que no están en la cola</em>
            ) : null}
            {/* B13b (dictado 2026-09-03, CH 90): el rechazo tecleado sale de
                la cola y se DICE, no se calla. Sin coletilla explicativa —
                veredicto del mismo día: «no me parece un producto profesional
                y sobrio» — el dato del rol es lo que informa: un titular
                rechazado abre su reemplazo. */}
            {rechazadas.total ? (
              <em>,{" "}{fmt(rechazadas.total)}{" "}
                {rechazadas.total === 1 ? "docente rechazó" : "docentes rechazaron"}
                {" "}({fmt(rechazadas.titulares)}{" "}
                {rechazadas.titulares === 1 ? "titular" : "titulares"})</em>
            ) : null}
          </>
        ) : (
          <>Todos los cursos-horario del plan tienen cita: no queda nadie a quien llamar.</>
        )}
      </p>
      {/* **El reparto por estado, antes de la tabla.**
       *
       * La tabla mide 6.877 px y su ventana 526: para ver las citadas —que van
       * al final, porque delante va lo accionable— hay que bajar 6.500. Lo
       * conseguido quedaba invisible.
       *
       * El resumen usa los MISMOS chips que las filas, así que la vista de
       * conjunto y el detalle se reconocen entre sí; y sólo muestra los estados
       * que existen, para no llenar la banda de ceros.
       *
       * **Y sólo cuando desglosa algo que las dos tablas no dicen ya.** Cada
       * tabla lleva su conteo en el rótulo del grupo —«Citas fijadas 10», «Por
       * contactar 183»—, así que con los dos grupos homogéneos los chips
       * repetían esas mismas dos cifras dos centímetros más arriba. Aparecen
       * cuando dentro de algún grupo hay más de un estado: ahí sí dicen algo
       * nuevo —cuántos de los pendientes ya se están atascando, cuántas citas
       * siguen sin aplicarse—. */}
      {desglosa ? (
        <p className="aulas-cola-resumen">
          {resumen.map(({ clase, etiqueta, n }) => (
            <EstadoChip key={clase} label={`${fmt(n)} ${etiqueta.toLowerCase()}`} tone={TONO_DE_LA_COLA[clase]} />
          ))}
        </p>
      ) : null}
      {/* **Con cabeceras, y el estado en su columna.**
       *
       * La lista pintaba cuatro columnas sin encabezar: código, docente, «—» y
       * «0». Sin decir qué es cada una, el «—» y el «0» no significan nada, y
       * con 193 filas iguales la pantalla no dice en qué punto está la
       * agendación. Gonzalo, 2026-08-24: «formato profesional con los estados
       * adecuados y una interfaz que muestre el estado de la agendación, las
       * llamadas y los horarios fijados».
       *
       * Las citadas entran con su fecha y hora: antes no salían nunca porque el
       * panel enseñaba sólo la cola, y quien agenda necesita ver lo conseguido
       * además de lo que falta. */}
      {/* **Dos tablas, no una con dos naturalezas de fila.**
       *
       * La columna se llamaba «Contacto» y servía dos contenidos distintos: el
       * teléfono en las filas pendientes y la fecha de la cita en las citadas.
       * Un rótulo que promete un contenido y entrega otro es el defecto más
       * repetido de este módulo, y aquí además obligaba a redactar el
       * encabezado en abstracto para que cubriera las dos cosas.
       *
       * Separadas, cada encabezado dice exactamente lo que hay debajo, y el
       * orden pasa a tener sentido: **primero lo comprometido** —una fecha con
       * hora es un compromiso, y son diez— y después la cola de 183. Antes las
       * citadas iban al final, a 6.500 px de scroll de la primera fila. */}
      {citadas.length ? (
        <div className="aulas-cola-bloque">
          <p className="aulas-cola-grupo">
            Citas fijadas <span>{fmt(citadas.length)}</span>
          </p>
          <table className="aulas-cola-tabla" data-qa-geometry-capacity="owned" data-qa-geometry-member>
            <thead>
              <tr>
                <th scope="col"><Termino>Curso-horario</Termino></th>
                <th scope="col">Docente</th>
                <th scope="col">Día y hora</th>
                <th scope="col" className="es-num">Gestiones</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {citadas.map((c) => (
                <tr key={`c-${c.codigo}`} className="es-citada">
                  <td className="aulas-cola-codigo">{c.codigo}</td>
                  <td className="aulas-cola-quien" title={`${c.docente}, ${c.facultad}`}>
                    {c.docente || "—"}
                    <em>{c.facultad}</em>
                  </td>
                  <td className="aulas-cola-cita">
                    {/* La hora con el chip del Sistema Pabellón (B33): es la
                        identidad del compromiso, y el mismo cuadrito que la
                        Agenda. El día queda en texto — densidad manda. */}
                    {diaLegible(c.fecha)}
                    {c.hora ? <> <ChipHora>{c.hora}</ChipHora></> : null}
                  </td>
                  <td className="aulas-cola-intentos es-num">
                    {c.intentos > 0 ? <strong>{fmt(c.intentos)}</strong> : <span className="es-vacio">—</span>}
                  </td>
                  <td>
                    <EstadoChip label={c.aplicada ? "Aplicado" : "Agendado"} tone="success" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {pendientes.length ? (
        <div className="aulas-cola-bloque">
          <p className="aulas-cola-grupo">
            Por contactar <span>{fmt(pendientes.length)}</span>
          </p>
          <table className="aulas-cola-tabla" data-qa-geometry-capacity="owned" data-qa-geometry-member>
            <thead>
              <tr>
                <th scope="col"><Termino>Curso-horario</Termino></th>
                <th scope="col">Docente</th>
                <th scope="col">Teléfono</th>
                <th scope="col" className="es-num">Gestiones</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {pendientes.map((p) => (
                <tr key={`p-${p.codigo}`} className={p.relevoDe ? "es-caso-a" : undefined}>
                  <td className="aulas-cola-codigo">
                    {p.codigo}
                    {/* El relevo del rechazo directo se presenta como tal: a
                        quién reemplaza es lo que el llamador necesita saber
                        antes de marcar (caso A, dictado 2026-09-03). */}
                    {p.relevoDe ? <em className="aulas-cola-releva">releva a {p.relevoDe}</em> : null}
                  </td>
                  <td className="aulas-cola-quien" title={`${p.docente}, ${p.facultad}`}>
                    {p.docente || "—"}
                    <em>{p.facultad}</em>
                  </td>
                  {/* El teléfono y el medio JUNTOS: es lo que se necesita en la
                      mano para hacer la llamada. */}
                  <td className="aulas-cola-como">
                    {p.telefono || "—"}
                    {p.medio ? <em>, {p.medio}</em> : null}
                    {/* Si el correo de gestión llegó, en las palabras del
                        equipo — la otra mitad del canal de contacto. */}
                    {p.correo ? <em>, correo: {p.correo}</em> : null}
                  </td>
                  <td className="aulas-cola-intentos es-num">
                    {p.intentos > 0 ? <strong>{fmt(p.intentos)}</strong> : <span className="es-vacio">—</span>}
                    {p.ultimaLlamada ? <em>última: {p.ultimaLlamada}</em> : null}
                  </td>
                  <td>
                    {/* Sin gestiones aún no es lo mismo que insistiendo: la
                        primera está sin empezar y la segunda se está atascando.
                        Y cuando el libro dice POR QUÉ («No contesta»,
                        «Apagado»…), mandan las palabras del equipo — el
                        genérico «Insistiendo» es el fallback, no el titular. */}
                    <EstadoChip label={p.estadoLlamada || (p.intentos > 0 ? "Insistiendo" : "Sin contactar")} tone={p.intentos > 0 ? "warn" : "neutral"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {esfuerzo.length ? (
        <>
          {/* Lo que costó agendar, que es lo que este ciclo puede decir cuando
              ya no queda cola. Una facultad que costó cuatro intentos por aula
              va a costar lo mismo la próxima ola. */}
          {/* La unidad, en el subtítulo. Las celdas decían «2 med.» y aquí no hay
              ni cabecera de columna que lo declare: la abreviatura era lo único
              que se leía, y se lee como «medios». */}
          <p className="aulas-cola-subtitulo">
            Lo que costó agendar, por facultad (<em>mediana de intentos</em>)
          </p>
          <ul className="aulas-cola-esfuerzo" data-qa-geometry-capacity="owned" data-qa-geometry-member>
            {esfuerzo.map((e) => (
              <li key={e.facultad} className={e.facultad === facultadEnFoco ? "es-en-foco" : undefined}>
                <NombreDeFacultad facultad={e.facultad} className=""
                  enFoco={e.facultad === facultadEnFoco} />
                <span>
                  {e.intentos == null ? "—" : `${formatoDecimal(e.intentos, 3)} ${e.intentos === 1 ? "intento" : "intentos"}`}
                  {/* «cursos-horario», que es lo que cuenta el plan y lo que
                      dice el vacío de este mismo componente tres líneas arriba
                      —«Todos los cursos-horario del plan tienen cita»—. Decía
                      «aulas», y en este perfil no son la misma unidad. */}
                  <em>, {fmt(e.aulas)} {e.aulas === 1 ? "curso-horario" : "cursos-horario"}</em>
                </span>
              </li>
            ))}
          </ul>
          {/* La OTRA mitad de «lo que cuesta»: la mediana dice el centro y el
              histograma enseña la cola cara — de la tercera llamada en
              adelante el aula se cae el doble (medido 2025). El componente
              existía sin montar; el guardia de componentes lo destapó. */}
          {distribucionDeGestiones.length ? (
            <>
              <p className="aulas-cola-subtitulo">
                Cuántas llamadas cuesta cerrar (<em>todas las gestiones anotadas</em>)
              </p>
              <AulasGestionesPorAula distribucion={distribucionDeGestiones} />
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
