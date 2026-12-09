// La revisión del servidor llega unos segundos después de cada edición (autosave de 2 s y relectura de la
// publicación). Mientras tanto, la publicación que tiene el editor describe el libro anterior: al elegir una lista,
// la cabecera decía "1 corrección pendiente" por una lista que ya estaba puesta (ítem 82, decisión de Gonzalo
// 09-12). Una publicación vale para el libro abierto cuando llegó solo si ese libro ya estaba guardado: la relectura
// que sale al editar (antes del autosave) trae el libro anterior y no da por vigente al editado.

import { useRef } from "react";

export function usePublicacionAlDia<L, P>(libro: L, publicacion: P | null, guardado: boolean): boolean {
  const vista = useRef<{ publicacion: P | null; libro: L | null } | null>(null);
  if (vista.current === null || vista.current.publicacion !== publicacion) {
    vista.current = { publicacion, libro: guardado ? libro : null };
  }
  return publicacion === null || vista.current.libro === libro;
}
