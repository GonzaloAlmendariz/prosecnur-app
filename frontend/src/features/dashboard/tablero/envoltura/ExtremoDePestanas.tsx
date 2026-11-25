/**
 * Lo que va al final de la fila de las pestañas de página: la entrada a los recorridos (cabecera compacta, R18). En la
 * Vista previa de la app las pestañas las monta el editor, lejos de quien sabe de los recorridos: el módulo las ofrece
 * por este contexto. El tablero publicado las pasa directo a `PestanasDelTablero`.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { createContext, useContext, type ReactNode } from "react";

const Extremo = createContext<ReactNode>(null);

export function ConExtremoDePestanas({ extremo, children }: { extremo: ReactNode; children: ReactNode }) {
  return <Extremo.Provider value={extremo}>{children}</Extremo.Provider>;
}

export const useExtremoDePestanas = (): ReactNode => useContext(Extremo);
