/**
 * Imagen: un logo de la identidad del tablero, por su id (`aspecto.imagen`,
 * que apunta a `identidad.logos[].id`), con su texto alternativo
 * (`aspecto.alt` o el `alt` del logo).
 *
 * La dirección del archivo la resuelve quien monta la vista y la pasa en el
 * contexto (`imagenes`): el paquete por el id del archivo y la app, cuando
 * `dashboard_config` guarde cada logo con un identificador (hoy lo guarda
 * como data URI sin id: dependencia del motor). Sin dirección, el bloque lo
 * dice en su marco y no dibuja una imagen rota.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { BloqueMarco, textoDelAspecto } from "./BloqueMarco";
import { EstadoPorCompletar, EstadoVacio } from "./estados";

export function Imagen({ bloque, contexto }: BloqueProps) {
  const id = textoDelAspecto(bloque.aspecto, "imagen");
  const src = id ? contexto.imagenes?.[id] : undefined;
  const alt = textoDelAspecto(bloque.aspecto, "alt") ?? "";
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} tituloOpcional>
      {!id ? (
        <EstadoPorCompletar titulo="Sin imagen" instruccion="Se elige en el panel uno de los logos del tablero." modo={contexto.modo} />
      ) : !src ? (
        <EstadoVacio titulo="Imagen sin cargar" detalle="El logo elegido todavía no llega a la vista." />
      ) : (
        <div className="tb-imagen">
          <img src={src} alt={alt} />
        </div>
      )}
    </BloqueMarco>
  );
}
