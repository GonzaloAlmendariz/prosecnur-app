/**
 * Rótulo vigente de un paso del embudo de cursos-horario.
 *
 * El motor arma el rótulo al construir el marco y lo guarda dentro de él
 * (mismo caso que `segmentoRotulo.ts`), así que un `.pulso` construido antes de
 * corregir la redacción sigue trayendo el punto medio entre la variable y su
 * resumen, el código interno del criterio delante ("c8") o "Facultad del curso:
 * sólo 16 facultad(es) del estudio". El motor ya publica la forma nueva; esta función lleva a esa misma
 * forma los rótulos guardados, sin migrar el proyecto.
 */

/** Resúmenes del motor que van en minúscula detrás de los dos puntos. */
const RESUMEN_EN_MINUSCULA = /^(Todas|Sin filtro|Sin rango|Sin exclusiones|Excluye)\b/;

function facultadesDeclaradas(n: number, verbo: "entre" | "fuera de"): string {
  if (n === 1) return verbo === "entre" ? "Facultad del curso en la facultad declarada" : "Facultad del curso fuera de la facultad declarada";
  return `Facultad del curso ${verbo} las ${n} facultades declaradas`;
}

export function rotuloPasoAula(label: string): string {
  let t = String(label ?? "").trim();
  if (!t) return t;

  // Concordancia del total: el motor publicaba "Curso-horario únicos".
  if (/^curso-horario únicos$/i.test(t)) return "Cursos-horario únicos";

  // Código interno del criterio delante (c7, c8) seguido de punto medio.
  t = t.replace(/^c\d+\s*\u00B7\s*/i, "");

  // Signo de porcentaje pegado a la cifra ("≥ 80%"): la casa escribe "80 %".
  t = t.replace(/(\d)(?=%)/g, "$1 ");

  const solo = t.match(/^Facultad del curso: s[oó]lo (\d+) facultad\(es\) del estudio$/);
  if (solo) return facultadesDeclaradas(Number(solo[1]), "entre");
  const excluye = t.match(/^Facultad del curso: excluye (\d+) facultad\(es\) del estudio$/);
  if (excluye) return facultadesDeclaradas(Number(excluye[1]), "fuera de");

  // "Variable", punto medio y resumen pasa a "Variable: resumen"; un segundo
  // punto medio (entre las excepciones y su rango) se separa con coma.
  const partes = t.split(/\s*\u00B7\s*/);
  if (partes.length > 1) {
    const [cabeza, primera, ...resto] = partes;
    const resumen = primera.replace(RESUMEN_EN_MINUSCULA, (m) => m.toLowerCase());
    t = `${cabeza}: ${[resumen, ...resto].join(", ")}`;
  }
  return t.charAt(0).toUpperCase() + t.slice(1);
}
