/**
 * Lo que Recorridos pone en la barra del módulo: el control "Armar, Leer, Presentar" (`ModoDeRecorridos`), en el
 * extremo derecho, donde Diseño tiene "Vista previa" y "Presentar" (auditoría del editor, K1 y K3). Sin herramientas
 * propias a su izquierda: lo que se edita de una escena está en su panel.
 *
 * En Leer, "Presentar" está también en la barra de la lectura (la del tablero publicado, `envoltura/BarraDelRecorrido`),
 * que parte de la escena a la vista; el de la barra parte de la escena de `foco`.
 */

import { ModoDeRecorridos } from "./ModoDeRecorridos";

export function HerramientasDeRecorridos() {
  return <ModoDeRecorridos />;
}
