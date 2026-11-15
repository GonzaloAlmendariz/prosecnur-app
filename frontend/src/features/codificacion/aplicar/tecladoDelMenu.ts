// Teclado del menú Archivos de Aplicar (QA 5, H2): al abrir, el foco entra al
// primer ítem; las flechas recorren en ciclo, Inicio y Fin van a los extremos y
// Esc o Tab cierran devolviendo el foco al disparador. Enter y Espacio los
// atiende el propio botón del ítem.

export type MovimientoDelMenu =
  | { tipo: "ir"; indice: number }
  | { tipo: "cerrar" }
  | { tipo: "nada" };

export function movimientoDelMenu(tecla: string, actual: number, total: number): MovimientoDelMenu {
  if (tecla === "Escape" || tecla === "Tab") return { tipo: "cerrar" };
  if (total <= 0) return { tipo: "nada" };
  switch (tecla) {
    case "ArrowDown":
      return { tipo: "ir", indice: actual < 0 ? 0 : (actual + 1) % total };
    case "ArrowUp":
      return { tipo: "ir", indice: actual < 0 ? total - 1 : (actual - 1 + total) % total };
    case "Home":
      return { tipo: "ir", indice: 0 };
    case "End":
      return { tipo: "ir", indice: total - 1 };
    default:
      return { tipo: "nada" };
  }
}
