/**
 * Lo que Recorridos pone en la barra del módulo: el control "Armar, Leer, Presentar" (`ModoDeRecorridos`), en el
 * extremo derecho, donde Diseño tiene "Vista previa" y "Presentar" (auditoría del editor, K1 y K3). Sin herramientas
 * propias a su izquierda: lo que se edita de una escena está en su panel.
 *
 * En Leer, "Presentar" solo está aquí: la barra de la lectura no lo repite (T8). Parte de la escena de `foco`, que la
 * lectura escribe con la escena a la vista.
 */

import { ModoDeRecorridos } from "./ModoDeRecorridos";

export function HerramientasDeRecorridos() {
  return <ModoDeRecorridos />;
}
