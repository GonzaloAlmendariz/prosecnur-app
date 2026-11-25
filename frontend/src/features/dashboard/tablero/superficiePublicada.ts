/**
 * Superficie publicada del tablero (ADR 0151 §11, riesgo R1 del plan de construcción).
 *
 * Los bloques, la vista, las piezas publicadas del lector y el visor viajan en el paquete publicado y no pueden
 * importar `src/components`, `src/lib`, `src/api` ni un store. Lo vigila
 * `tablero/contratos/superficiePublicadaSinApp.contract.test.ts`, y que ningún
 * bloque ni la vista lean un store, `tablero/contratos/bloquesSinStore.contract.test.ts`.
 * Esos dos contratos leen esta misma lista y compensan la exención.
 *
 * Por eso esta superficie queda fuera de dos contratos del kit que exigen justo esas primitivas:
 *
 * - `components/tablasDelKit.contract.test.ts`: la tabla de un bloque no es `PulsoTable`. La
 *   exención no es libre: solo los archivos de `TABLAS_DE_LA_SUPERFICIE` pueden escribir `<table>`.
 * - `features/dashboard/cajasPropias.contract.test.ts`: un bloque con marco no es `components/Panel`.
 *
 * No necesitan exención, y por eso siguen rigiendo aquí:
 *
 * - `formatoDelModulo`. P3 (sin punto medio como separador) rige igual. P4 prohíbe
 *   `toLocaleString` sin opciones: las cifras de la superficie pasan por el formateador
 *   puro `tablero/modelo/formato.ts`, con sus opciones. P5 prohíbe clases
 *   `dash-*-vacio`, `-empty`, `-cargando` o `-loading` fuera de las declaradas: los estados
 *   de los bloques (`bloques/estados.tsx`) usan el prefijo `tb-`. Dentro de la superficie,
 *   los mensajes de P4 y P5 nombran esas dos salidas y no `lib/formatoNumero` ni
 *   `shared/EmptyState`, que la superficie no puede importar.
 * - `estadosDelKit`: vigila el nombre viejo de la variante de `EmptyState`, que esta
 *   superficie no importa.
 *
 * El editor sí usa el kit: la exención es solo para estas carpetas. Rutas
 * relativas a `frontend/src`, terminadas en barra.
 */

export const SUPERFICIE_PUBLICADA = [
  "features/dashboard/tablero/bloques/",
  "features/dashboard/tablero/vista/",
  // Piezas del lector que el visor también monta (E5): resaltado, vistas guardadas, detalle del puntero,
  // imagen y pantalla completa. Lo que solo vive en la app queda en `lector/` (VistaPrevia, *EnLaApp).
  "features/dashboard/tablero/lector/publicado/",
  // El escenario de los recorridos (escenas): lo montan Presentar, la Lectura y la Impresión de la app y del visor.
  // Lo que pide cifras al motor en vivo vive en `estado/useCargasEnVivo.ts`, fuera de la superficie.
  "features/dashboard/tablero/escenas/",
  // La envoltura del lector (cabecera, pestañas, entrada a los recorridos): la misma en la Vista previa y en el visor.
  "features/dashboard/tablero/envoltura/",
  "visor-tablero/",
] as const;

/**
 * Archivos de la superficie que pueden escribir `<table>`. Uno nuevo se suma aquí con su motivo.
 *
 * - `Tabla.tsx`: el bloque Tabla del plan (sección 3.1).
 * - `FichaTecnica.tsx`: la ficha técnica con varias bases es una tabla de datos, una columna por
 *   base (`th scope`), y también se dibuja en el tablero publicado.
 * - `comparado/TablaComparada.tsx`: la tabla de un gráfico comparado ("Comparar por") es la del bloque Tabla con
 *   una columna por grupo y el Total (`th scope`); se dibuja en las escenas, que también viajan al visor.
 */
export const TABLAS_DE_LA_SUPERFICIE = [
  "features/dashboard/tablero/bloques/Tabla.tsx",
  "features/dashboard/tablero/bloques/FichaTecnica.tsx",
  "features/dashboard/tablero/bloques/comparado/TablaComparada.tsx",
] as const;

function normalizarRuta(rutaDesdeSrc: string): string {
  return rutaDesdeSrc.split("\\").join("/").replace(/^\.\//, "");
}

/** ¿El archivo (ruta relativa a `frontend/src`, con `/`) es de la superficie publicada? */
export function esDeLaSuperficiePublicada(rutaDesdeSrc: string): boolean {
  const ruta = normalizarRuta(rutaDesdeSrc);
  return SUPERFICIE_PUBLICADA.some((carpeta) => ruta.startsWith(carpeta));
}

/** ¿El archivo puede escribir `<table>` sin `PulsoTable`? */
export function puedeEscribirTabla(rutaDesdeSrc: string): boolean {
  return (TABLAS_DE_LA_SUPERFICIE as readonly string[]).includes(normalizarRuta(rutaDesdeSrc));
}
