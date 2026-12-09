// Cierre de la sección activa de una campaña (lo marca el analista, no el sistema). Desde el 09-12 va como
// primera opción del menú de la campaña abierta (MenuDeCampana), no como botón suelto en la barra; la lista
// de campañas pinta el check con este dato.

export type ControlDeCierreProps = {
  /** Rótulo de la sección activa. */
  seccion: string;
  cerrada: boolean;
  ocupado?: boolean;
  onAlternar: () => void;
};

/** "Marcar Origen como cerrada" o "Reabrir Origen". */
export function rotuloDeCierre({ seccion, cerrada }: Pick<ControlDeCierreProps, "seccion" | "cerrada">): string {
  return cerrada ? `Reabrir ${seccion}` : `Marcar ${seccion} como cerrada`;
}
