import type { ReactNode } from "react";
import "./avanceSinCorte.css";

/**
 * Avance de cursos-horario sin corte (auditoría estética N4, 09-12).
 *
 * Sin ninguna lectura del campo, cada pestaña de Avance pintaba tres o cuatro
 * tarjetas con una línea "todavía no…", cifras en cero y dos tercios de la
 * pantalla en blanco: el perfil vacío se veía roto. Ahora la pestaña es un
 * solo vacío del kit con su causa y su salida (importar el plan o sincronizar
 * el campo), el mismo que ya usaban Modelo y Agenda sin tablero.
 *
 * Salidas queda fuera: ya declara por qué está bloqueada y enseña lo que
 * saldrá. Control entra solo sin plan importado: con plan, la agenda, el
 * contacto y el registro se trabajan antes del primer corte; sin plan, cada
 * pestaña pintaba cifras en cero y bloques "todavía no…". Distribución queda
 * fuera porque depende de los aplicadores y ya dice cómo resolverlo.
 */
export function esAvanceSinCorte({ seccion, pestana, corte, cargando, planImportado = true }: {
  seccion: string;
  pestana: string;
  corte: string | null | undefined;
  cargando: boolean;
  planImportado?: boolean;
}): boolean {
  if (cargando || corte) return false;
  if (seccion === "avance") return pestana !== "salidas";
  if (seccion === "control") return !planImportado && pestana !== "distribucion";
  return false;
}

export function AvanceSinCorte({ titulo, vacio }: { titulo: string; vacio: ReactNode }) {
  return (
    <section className="aulas-sin-corte" aria-label={titulo} data-audit-ready="vacio:sin-corte">
      {vacio}
    </section>
  );
}
