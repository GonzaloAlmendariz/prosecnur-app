/** Texto para comparar en un buscador: sin tildes, sin mayúsculas y sin espacios alrededor. */
export function paraBuscar(texto: string | null | undefined): string {
  return (texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
