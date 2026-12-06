import type { ReactNode } from "react";

// Cabecera común de los bloques de Avance › Correo: título con su id (lo usa el aria-labelledby de la sección),
// una línea de contexto y, a la derecha, lo que el bloque necesite (filtro, leyenda o umbrales).
export function CabezaBloqueCorreo({ id, titulo, meta, children }: { id: string; titulo: ReactNode; meta: ReactNode; children?: ReactNode }) {
  return (
    <header className="mon-correo-bloque-cabeza">
      <div>
        <h3 id={id}>{titulo}</h3>
        <p className="mon-correo-bloque-meta">{meta}</p>
      </div>
      {children}
    </header>
  );
}
