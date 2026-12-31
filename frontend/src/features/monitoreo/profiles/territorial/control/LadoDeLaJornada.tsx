import { Termino } from "../../../../../components/Termino";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { fmt } from "../rotulos";
import {
  avisoDeDistancia,
  fraseDeLaJornada,
  rotuloDeUmpYManzana,
  textoDeDistancia,
  textoDeDuracion,
  type GrupoDeManzana,
  type IndiceDeManzanas,
  type ResumenDeLaJornada,
} from "./gpsJornadaModel";
import type { FormularioDelRecorrido, MarcaDeGps } from "./recorridoModel";
import { lineaDeUmpCorregida } from "./umpCorregida";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";

/**
 * El lateral de GPS de la jornada: quién y cuándo con sus cifras del día, el
 * formulario elegido y los formularios agrupados por la manzana que trabajó,
 * cada grupo con su salto a Recorrido por GPS.
 */
export function LadoDeLaJornada({
  aplicador,
  dia,
  resumen,
  grupos,
  elegido,
  marcas,
  indice,
  onElegir,
  onVerEnRecorrido,
}: {
  aplicador: string;
  dia: string;
  resumen: ResumenDeLaJornada;
  grupos: readonly GrupoDeManzana[];
  elegido: FormularioDelRecorrido | null;
  marcas: ReadonlyMap<string, MarcaDeGps>;
  /** Las manzanas de la muestra con su UMP: el aviso nombra la más cercana por su UMP, no por su código. */
  indice: IndiceDeManzanas;
  onElegir: (id: string) => void;
  /** Abre la UMP en Recorrido por GPS con ese formulario elegido (`foco=<UMP>:<response_id>`). */
  onVerEnRecorrido: (ump: string, id: string) => void;
}) {
  // N30: en un envío por cuotas no hay UMP ni manzana; la jornada se lee por formularios y GPS.
  const porCuotas = useEnvioPorCuotas();
  const aviso = elegido && !porCuotas ? avisoDeDistancia(elegido, indice) : null;
  const conGps = grupos.reduce((s, g) => s + g.formularios.filter((f) => f.lat != null).length, 0);
  const marca = elegido ? marcas.get(elegido.id) : undefined;
  const correccion = elegido ? lineaDeUmpCorregida(elegido) : null;
  return (
    <>
      <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo={aplicador} bajada={fraseDeLaJornada(dia, resumen)}>
        <dl className="mon-gpsj-kpis">
          <div><dt>Formularios</dt><dd>{fmt(resumen.formularios)}</dd></div>
          {porCuotas ? (
            <>
              <div><dt>Con GPS</dt><dd>{fmt(conGps)}</dd></div>
              <div className={resumen.formularios - conGps ? "is-alerta" : ""}><dt>Sin GPS</dt><dd>{fmt(resumen.formularios - conGps)}</dd></div>
            </>
          ) : (
            <>
              <div><dt><Termino>UMP</Termino></dt><dd>{fmt(resumen.umps.length)}</dd></div>
              <div className={resumen.lejos ? "is-alerta" : ""}><dt>A más de 150 m de la manzana de su UMP</dt><dd>{fmt(resumen.lejos)}</dd></div>
              <div><dt>Distancia mediana</dt><dd>{resumen.medianaM == null ? "Sin GPS" : textoDeDistancia(resumen.medianaM)}</dd></div>
            </>
          )}
        </dl>
      </BloqueDeMonitoreo>

      {elegido ? (
        <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo={`Formulario ${fmt(elegido.orden)}`}>
          <dl className="mon-rgps-datos">
            <div><dt>Hora de envío</dt><dd>{elegido.hora || "Sin hora"}</dd></div>
            <div><dt>Duración</dt><dd>{textoDeDuracion(elegido.duracionSegundos)}</dd></div>
            {porCuotas ? (
              <div><dt>GPS</dt><dd>{elegido.lat == null ? "Sin GPS" : "Con GPS"}</dd></div>
            ) : (
              <>
                <div><dt>UMP y manzana</dt><dd>{rotuloDeUmpYManzana(elegido)}</dd></div>
                <div><dt>Distancia a la manzana de su UMP</dt><dd>{elegido.lat == null ? "Sin GPS" : textoDeDistancia(elegido.distanciaM)}</dd></div>
              </>
            )}
            <div><dt>Resultado</dt><dd>{elegido.rotuloDeEstado}</dd></div>
          </dl>
          {correccion ? <p className="mon-rgps-base">{correccion}</p> : null}
          {aviso ? <p className="mon-rgps-aviso"><span>{aviso}</span></p> : null}
          {marca?.noCalza ? <p className="mon-rgps-aviso"><span>{marca.motivo}</span></p> : null}
        </BloqueDeMonitoreo>
      ) : null}

      <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo="Formularios del día" data-qa-geometry-capacity="owned">
        {grupos.map((grupo) => (
          <section key={grupo.clave} className="mon-gpsj-grupo" aria-label={porCuotas ? "Formularios" : grupo.rotulo}>
            {/* N49: por cuotas no hay manzana que agrupe; el rótulo "Sin manzana" sobraba. */}
            {porCuotas ? null : <header className="mon-gpsj-grupo-cabecera">
              <b>{grupo.rotulo}</b>
              {grupo.ump ? (
                <button type="button" data-estilo-propio className="mon-rgps-enlace" onClick={() => onVerEnRecorrido(grupo.ump, (grupo.formularios.find((formulario) => formulario.id === elegido?.id) ?? grupo.formularios[0]).id)}>
                  Ver en Recorrido por GPS
                </button>
              ) : null}
            </header>}
            <ul className="mon-rgps-casos mon-gpsj-casos">
              {grupo.formularios.map((formulario) => (
                <li key={formulario.id}>
                  <button
                    type="button"
                    data-estilo-propio
                    aria-pressed={elegido?.id === formulario.id}
                    aria-label={`Formulario ${formulario.orden}, ${formulario.hora || "sin hora"}, ${formulario.rotuloDeEstado}, ${distanciaEnLista(formulario, porCuotas).toLowerCase()}`}
                    onClick={() => onElegir(formulario.id)}
                  >
                    <b className={`mon-rgps-num mon-gpsj-tramo-${formulario.tramo}`} aria-hidden="true">{formulario.orden}</b>
                    <span className="mon-rgps-cifra">{formulario.hora || "Sin hora"}</span>
                    <span className="mon-gpsj-resultado">
                      <span>{formulario.rotuloDeEstado}</span>
                      {marcas.get(formulario.id)?.noCalza ? <small>{marcas.get(formulario.id)?.motivo}</small> : null}
                    </span>
                    <span className="mon-rgps-cifra mon-rgps-distancia">{distanciaEnLista(formulario, porCuotas)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </BloqueDeMonitoreo>
    </>
  );
}

/** Lo que dice la lista por formulario: la distancia a su manzana o, por cuotas, si trae GPS. */
function distanciaEnLista(formulario: FormularioDelRecorrido, porCuotas: boolean): string {
  if (formulario.lat == null) return "Sin GPS";
  if (porCuotas) return "Con GPS";
  return formulario.distanciaM == null ? "Sin medir" : textoDeDistancia(formulario.distanciaM);
}
