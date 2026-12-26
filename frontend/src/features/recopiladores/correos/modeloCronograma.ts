// Modelo del cronograma de envíos (ADR 0155 §5): de lo que sirve el backend a la tabla que se dibuja, sin red ni
// React para probarlo con Vitest. Una fila es un envío a uno o varios públicos; una columna, un día con envío.

import type { CronogramaDeEnvios, DiaDelCronogramaDeEnvios, FilaDelCronograma } from "../../../api/materialCorreoCronograma";

export type MarcaDelEnvio = "todos_los_publicos" | "algunos_publicos" | "sin_registro";

export const ROTULO_DE_MARCA: Readonly<Record<MarcaDelEnvio, string>> = {
  todos_los_publicos: "Envío a todos los públicos",
  algunos_publicos: "Envío solo a algunos públicos",
  sin_registro: "Fecha pasada sin envío registrado",
};

/** Los días que tienen algún envío: con ellos la tabla cabe entera, sin las semanas vacías de por medio. */
export function diasConEnvio(c: CronogramaDeEnvios): DiaDelCronogramaDeEnvios[] {
  const fechas = new Set(c.filas.map((f) => f.fecha));
  return c.dias.filter((d) => fechas.has(d.fecha));
}

export function marcaDeLaFila(f: FilaDelCronograma): MarcaDelEnvio | null {
  if (!f.fecha) return null;
  if (f.sin_registro.length) return "sin_registro";
  return f.alcance?.tipo === "algunos_publicos" ? "algunos_publicos" : "todos_los_publicos";
}

/** Las marcas que usa alguna fila, en el orden de la leyenda. */
export function marcasUsadas(c: CronogramaDeEnvios): MarcaDelEnvio[] {
  const usadas = new Set(c.filas.map(marcaDeLaFila));
  return (Object.keys(ROTULO_DE_MARCA) as MarcaDelEnvio[]).filter((m) => usadas.has(m));
}

/** Lo que dice la marca al pasar por encima: con parte de los públicos sin registro, cuáles faltan. */
export function detalleDeLaMarca(f: FilaDelCronograma): string {
  const marca = marcaDeLaFila(f);
  if (!marca) return "Sin fecha prevista";
  const parte = marca === "sin_registro" && f.sin_registro.length < (f.alcance?.publicos ?? 0);
  return parte ? `${ROTULO_DE_MARCA.sin_registro}: ${f.sin_registro.join(", ")}` : ROTULO_DE_MARCA[marca];
}
