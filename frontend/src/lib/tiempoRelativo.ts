// Cuánto hace de un guardado o de una lectura, en una sola forma para toda la app (9 dic 2026).
// El chip del proyecto decía "hace 9 h" (horas truncadas) y el Home "guardado hace 10 h" (redondeadas)
// para el mismo guardado, y pasadas 24 h el chip saltaba a "6/12/2026".
//
//   < 1 min   "hace un momento"
//   < 1 h     "hace 12 min"
//   < 24 h    "hace 9 h"          (horas completas)
//   día antes "ayer"
//   < 7 días  "hace 3 días"
//   después   "6 dic"             (con el año si no es el de ahora)

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"] as const;

function inicioDelDia(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "" si la fecha no se puede leer; la superficie decide qué decir entonces. */
export function haceCuanto(valor: string | null | undefined, ahora: number = Date.now()): string {
  if (!valor) return "";
  const fecha = new Date(valor);
  const t = fecha.getTime();
  if (Number.isNaN(t)) return "";
  const segundos = Math.max(0, (ahora - t) / 1000);
  if (segundos < 60) return "hace un momento";
  if (segundos < 3600) return `hace ${Math.floor(segundos / 60)} min`;
  if (segundos < 86400) return `hace ${Math.floor(segundos / 3600)} h`;
  const dias = Math.round((inicioDelDia(new Date(ahora)) - inicioDelDia(fecha)) / 86400000);
  if (dias <= 1) return "ayer";
  if (dias < 7) return `hace ${dias} días`;
  return fechaDelDia(valor, ahora);
}

/** "6 dic", con el año si no es el de ahora; "" si la fecha no se puede leer. */
export function fechaDelDia(valor: string | null | undefined, ahora: number = Date.now()): string {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";
  const base = `${fecha.getDate()} ${MESES[fecha.getMonth()]}`;
  return fecha.getFullYear() === new Date(ahora).getFullYear() ? base : `${base} ${fecha.getFullYear()}`;
}
