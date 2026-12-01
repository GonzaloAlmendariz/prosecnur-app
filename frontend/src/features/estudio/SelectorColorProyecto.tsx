// Color del proyecto en la Ficha del estudio (2026-12-01). Doce isotipos repartidos a todo el ancho, cada uno ya
// en su color: se elige el logo tal como se verá en el selector de proyectos y en el chip. El nombre del color va
// bajo el elegido. Es un grupo de radio: flechas para moverse, clic o espacio para elegir.

import { useRef, type CSSProperties, type KeyboardEvent } from "react";

import { IsotipoTrenza } from "../../app/marca/IsotipoTrenza";
import { COLORES_DE_PROYECTO, colorDeProyecto, fondoDeProyecto } from "../../lib/coloresDeProyecto";

export function SelectorColorProyecto({
  valor,
  onCambiar,
  deshabilitado = false,
}: {
  valor: string;
  onCambiar: (clave: string) => void;
  deshabilitado?: boolean;
}) {
  const actual = colorDeProyecto(valor);
  const botones = useRef<Array<HTMLButtonElement | null>>([]);

  const mover = (ev: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    const paso = ev.key === "ArrowRight" || ev.key === "ArrowDown" ? 1 : ev.key === "ArrowLeft" || ev.key === "ArrowUp" ? -1 : 0;
    if (!paso) return;
    ev.preventDefault();
    const siguiente = (indice + paso + COLORES_DE_PROYECTO.length) % COLORES_DE_PROYECTO.length;
    onCambiar(COLORES_DE_PROYECTO[siguiente].clave);
    botones.current[siguiente]?.focus();
  };

  return (
    <div className="estudio-color" role="radiogroup" aria-label="Color del proyecto">
      {COLORES_DE_PROYECTO.map((color, i) => {
        const elegido = color.clave === actual;
        return (
          <div className="estudio-color__celda" key={color.clave}>
            <button
              ref={(el) => { botones.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={elegido}
              aria-label={color.rotulo}
              title={color.rotulo}
              tabIndex={elegido ? 0 : -1}
              disabled={deshabilitado}
              className={`estudio-color__opcion${elegido ? " is-elegido" : ""}`}
              style={{ "--muestra": fondoDeProyecto(color.clave) } as CSSProperties}
              onClick={() => onCambiar(color.clave)}
              onKeyDown={(ev) => mover(ev, i)}
            >
              <IsotipoTrenza fondo={fondoDeProyecto(color.clave)} size={36} />
            </button>
            <span className="estudio-color__nombre" aria-hidden="true">{elegido ? color.rotulo : ""}</span>
          </div>
        );
      })}
    </div>
  );
}
