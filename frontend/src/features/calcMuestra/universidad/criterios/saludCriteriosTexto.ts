/**
 * Textos de "Salud de los criterios", redactados en la pantalla a partir de los
 * campos que publica el motor (`calc_muestra_aulas_salud_criterios_v1`).
 *
 * El motor también publica un `aviso` ya armado, pero nombraba la variable por
 * su clave interna (`teacher_type`), entre comillas angulares, con "NINGUNA" en
 * mayúsculas, cifras sin separador de miles y "1 categorías". Con los campos
 * estructurados la pantalla nombra la variable con el rótulo de Variables y
 * concuerda cada cifra con su número.
 */
import type { CalcMuestraSaludCriterioFila } from "../../../../api/calcMuestra";
import { fmtInt } from "../../sharedCore";
import { UNIVERSITY_REQUIRED_VARIABLES } from "../shared/constants";

/** Rótulos de criterios que no tienen variable propia en Variables. */
const ROTULO_CRITERIO: Readonly<Record<string, string>> = {
  venue: "Aula asignada",
};

/** El nombre que el usuario ve en Variables; nunca la clave del motor. */
export function rotuloCriterio(id: string, rotuloMotor?: string): string {
  const deVariables = UNIVERSITY_REQUIRED_VARIABLES.find((v) => v.role === id)?.label;
  if (deVariables) return deVariables;
  if (ROTULO_CRITERIO[id]) return ROTULO_CRITERIO[id];
  const motor = (rotuloMotor ?? "").trim();
  if (motor && motor !== id) return motor;
  const legible = id.replace(/_/g, " ").trim();
  return legible ? legible.charAt(0).toUpperCase() + legible.slice(1) : id;
}

/** Una clave de categoría ("docente_ordinario_principal") en texto legible. */
export function categoriaLegible(clave: string): string {
  const t = clave.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : clave;
}

function plural(n: number, uno: string, varios: string): string {
  return `${fmtInt(n)} ${n === 1 ? uno : varios}`;
}

/** Línea de cifras de la fila: cursos-horario con dato y categorías presentes. */
export function cifraSalud(fila: CalcMuestraSaludCriterioFila): string {
  const base = `${fmtInt(fila.aulas_con_valor)} de ${plural(fila.aulas, "curso-horario", "cursos-horario")} con dato`;
  if (fila.categorias_declaradas <= 0) return base;
  return `${base}, ${fmtInt(fila.categorias_presentes)} de ${plural(fila.categorias_declaradas, "categoría", "categorías")}`;
}

/** Aviso con la causa y las cifras que lo justifican; "" si la fila está sana. */
export function avisoSalud(fila: CalcMuestraSaludCriterioFila): string {
  const rotulo = rotuloCriterio(fila.criterion_id, fila.label);
  const declaradas = fila.categorias_declaradas;
  const presentes = fila.categorias_presentes;
  switch (fila.estado) {
    case "sin_senal":
      return `${rotulo} está declarado, pero su columna llega vacía en ${fila.aulas === 1 ? "el curso-horario del marco" : `los ${fmtInt(fila.aulas)} cursos-horario del marco`}: el criterio no tiene con qué filtrar.`;
    case "sin_coincidencia": {
      const sujeto = declaradas === 1
        ? `La categoría declarada en ${rotulo} no aparece en la base`
        : `Ninguna de las ${fmtInt(declaradas)} categorías declaradas en ${rotulo} aparece en la base`;
      return `${sujeto}, que sí trae dato en ${fmtInt(fila.aulas_con_valor)} de ${plural(fila.aulas, "curso-horario", "cursos-horario")}: el criterio filtra por valores que la base no usa.`;
    }
    case "parcial": {
      const faltan = Math.max(0, declaradas - presentes);
      const resto = faltan === 1 ? "la otra no existe en la base" : `las otras ${fmtInt(faltan)} no existen en la base`;
      return `${rotulo} declara ${plural(declaradas, "categoría", "categorías")} y solo ${fmtInt(presentes)} ${presentes === 1 ? "aparece" : "aparecen"} en el marco; ${resto}.`;
    }
    case "sin_categorias":
      return `${rotulo} está declarado sin categorías: no restringe nada.`;
    default:
      return "";
  }
}
