const normalizarTextoComparable = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export type AccionDeSeleccion = {
  id: string;
  rotulo: string;
  /** Filas elegidas a las que se aplica. Con 0 la acción no se ofrece. */
  aplica: number;
  /** Otros nombres con los que se la busca. */
  sinonimos?: readonly string[];
  /** Borra o retira algo: va al final de la lista. */
  peligro?: boolean;
  ejecutar: () => void | Promise<void>;
};

/** Las acciones disponibles que responden a lo escrito, con las que borran al final. */
export function accionesPara(acciones: readonly AccionDeSeleccion[], busqueda: string): AccionDeSeleccion[] {
  const palabras = normalizarTextoComparable(busqueda).split(/\s+/).filter(Boolean);
  const responde = (accion: AccionDeSeleccion) => {
    const texto = normalizarTextoComparable([accion.rotulo, ...(accion.sinonimos ?? [])].join(" "));
    return palabras.every((palabra) => texto.includes(palabra));
  };
  const visibles = acciones.filter((accion) => accion.aplica > 0 && responde(accion));
  return [...visibles.filter((a) => !a.peligro), ...visibles.filter((a) => a.peligro)];
}
