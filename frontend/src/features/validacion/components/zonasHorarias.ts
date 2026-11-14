// Las zonas horarias que ofrece "Fechas de campo". El motor recibe el nombre
// IANA ("America/Lima"); el analista ve la ciudad. Una zona guardada que no
// está en la lista se conserva como opción con su nombre IANA, para que abrir
// el panel no la cambie.

export type ZonaHoraria = { value: string; label: string };

export const ZONAS_HORARIAS: readonly ZonaHoraria[] = [
  { value: "America/Lima", label: "Lima" },
  { value: "America/Bogota", label: "Bogotá" },
  { value: "America/Guayaquil", label: "Quito y Guayaquil" },
  { value: "America/La_Paz", label: "La Paz" },
  { value: "America/Santiago", label: "Santiago de Chile" },
  { value: "America/Argentina/Buenos_Aires", label: "Buenos Aires" },
  { value: "America/Asuncion", label: "Asunción" },
  { value: "America/Montevideo", label: "Montevideo" },
  { value: "America/Sao_Paulo", label: "São Paulo" },
  { value: "America/Caracas", label: "Caracas" },
  { value: "America/Panama", label: "Panamá" },
  { value: "America/Mexico_City", label: "Ciudad de México" },
  { value: "America/New_York", label: "Nueva York" },
  { value: "Europe/Madrid", label: "Madrid" },
  { value: "UTC", label: "UTC" },
];

export function opcionesDeZona(actual: string): ZonaHoraria[] {
  const valor = actual.trim();
  if (!valor || ZONAS_HORARIAS.some((z) => z.value === valor)) return [...ZONAS_HORARIAS];
  return [{ value: valor, label: valor }, ...ZONAS_HORARIAS];
}
