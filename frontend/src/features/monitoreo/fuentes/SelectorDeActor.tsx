import { Plus } from "../../../vendor/lucide-react";

import { inicialesDeActor } from "./inicialesDeActor";
import { IconoDelEstado } from "./BasesPorPublico";
import { ROTULO_DEL_ESTADO } from "./guionDeConexion";
import type { PublicoEnPieza } from "./guionDeConexion";

/**
 * Elegir el actor con el mismo objeto con que la app ya lo dibuja.
 *
 * Antes esto era un `<input list=datalist>`: un campo de texto que no se
 * parecía a nada del módulo y donde el roster —cuatro nombres conocidos— solo
 * aparecía si desplegabas el autocompletado. Debajo, una frase enumeraba
 * cuáles ya tenían la pieza. Es decir, el estado de cada actor se contaba en
 * prosa en vez de verse en el actor.
 *
 * Ahora el roster son tarjetas con la inicial —el mismo objeto de Fuentes ›
 * Actores— y el "ya la tiene" se escribe en la tarjeta que la tiene, como
 * "ya conectado" bajo el nombre. La frase desaparece porque ya no hace falta
 * leerla.
 *
 * Se conserva el texto libre, que sí hacía falta: un actor puede no estar en
 * el roster. Vive detrás de «Otro actor», y se abre solo cuando el valor
 * actual no es ninguno de los conocidos —el caso de editar una fuente vieja—.
 */
export function SelectorDeActor({
  valor,
  sugeridos,
  yaConectados,
  onElegir,
  textoLibreAbierto,
  onAbrirTextoLibre,
  porPublico = [],
}: {
  valor: string;
  sugeridos: string[];
  yaConectados: string[];
  onElegir: (actor: string) => void;
  textoLibreAbierto: boolean;
  onAbrirTextoLibre: () => void;
  /**
   * En multiactor, el estado de cada público frente a la pieza que se conecta. Con él cada tarjeta dice con
   * palabras si esa pieza ya está, si falta o si no se le pide, en vez de un visto sin rótulo.
   */
  porPublico?: readonly PublicoEnPieza[];
}) {
  const comparable = (nombre: string) => nombre.trim().toLocaleLowerCase("es-PE");
  const conectados = new Set(yaConectados.map(comparable));
  const estadoDe = new Map(porPublico.map((item) => [comparable(item.publico), item.estado]));

  return (
    <div className="fuentes-conectar-actores" role="radiogroup" aria-label="Actor">
      {sugeridos.map((nombre) => {
        const elegido = !textoLibreAbierto && comparable(nombre) === comparable(valor);
        const yaTiene = conectados.has(comparable(nombre));
        const estado = estadoDe.get(comparable(nombre));
        return (
          <button
            key={nombre}
            type="button"
            role="radio"
            aria-checked={elegido}
            className={`fuentes-conectar-actor${elegido ? " is-elegido" : ""}`}
            onClick={() => onElegir(nombre)}
          >
            <span className="fuentes-conectar-actor-inicial" aria-hidden="true">
              {inicialesDeActor(nombre)}
            </span>
            {estado ? (
              <span className="fuentes-conectar-actor-texto">
                <strong>{nombre}</strong>
                <span className={`fuentes-conectar-estado is-${estado}`}>
                  <IconoDelEstado estado={estado} />
                  {ROTULO_DEL_ESTADO[estado]}
                </span>
              </span>
            ) : (
              // En palabras y no con un visto: con varios actores conectados, una fila de vistos se leía como si
              // todos estuvieran elegidos para esta encuesta, cuando el elegido es uno solo.
              <span className="fuentes-conectar-actor-texto">
                <strong>{nombre}</strong>
                {yaTiene ? <small className="fuentes-conectar-actor-marca">ya conectado</small> : null}
              </span>
            )}
          </button>
        );
      })}
      <button
        type="button"
        role="radio"
        aria-checked={textoLibreAbierto}
        className={`fuentes-conectar-actor is-otro${textoLibreAbierto ? " is-elegido" : ""}`}
        onClick={onAbrirTextoLibre}
      >
        <span className="fuentes-conectar-actor-inicial" aria-hidden="true">
          <Plus size={13} />
        </span>
        <strong>Otro actor</strong>
      </button>
    </div>
  );
}
