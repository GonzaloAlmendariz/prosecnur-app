// La revisión del servidor llega unos segundos después de cada edición (autosave de 2 s y relectura de la
// publicación). Mientras tanto, la publicación que tiene el editor describe el libro anterior: al elegir una lista,
// la cabecera decía "1 corrección pendiente" por una lista que ya estaba puesta (ítem 82, decisión de Gonzalo
// 09-12). Una publicación vale para el libro que estaba abierto cuando llegó; si el libro cambió después, sus
// correcciones esperan a la siguiente lectura.

import { useRef } from "react";

export function usePublicacionAlDia<L, P>(libro: L, publicacion: P | null): boolean {
  const vista = useRef<{ publicacion: P | null; libro: L } | null>(null);
  if (vista.current === null || vista.current.publicacion !== publicacion) {
    vista.current = { publicacion, libro };
  }
  return publicacion === null || vista.current.libro === libro;
}
