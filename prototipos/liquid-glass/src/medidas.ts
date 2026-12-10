// Medidas de las pantallas con vidrio. Una sola fuente para que todas compartan la misma retícula.
//
// Retícula de 4 px. Dos alturas de control: 40 px en la barra del módulo y 32 px en todo lo demás
// (botones, listas, pestañas de segundo nivel, campos). Entre controles vecinos 8 px; entre bloques
// 12 px; borde de la pantalla 20 px. Paneles planos de radio 14 con relleno de 20 (16 por 12 en las
// cifras). El vidrio va solo en los controles; paneles, tablas y estados quedan planos.

export const M = {
  /** Barra del módulo: 56 px de alto, controles de 40. */
  barra: 'flex h-14 shrink-0 items-center gap-2 px-5',
  /** Fila bajo la barra: pestañas de segundo nivel a la izquierda y acciones a la derecha, controles de 32. */
  fila: 'flex h-14 shrink-0 items-center gap-2 px-5',
  /** Área de contenido: márgenes de 20 y 12 entre bloques. */
  contenido: 'min-h-0 overflow-auto px-5 pb-5',
  bloques: 'flex flex-col gap-3',
  /** Contenido cuyo último panel desplaza por dentro (tablas largas). */
  contenidoFijo: 'flex min-h-0 flex-col gap-3 px-5 pb-5',
  /** Panel plano. */
  panel: 'rounded-[14px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,36,87,0.04)]',
  relleno: 'p-5',
  /** Bloque dentro de un panel (resumen, cifra secundaria). */
  interno: 'rounded-[10px] bg-black/[0.03]',
  /** Tipografía. */
  modulo: 'text-[15px] font-semibold',
  titulo: 'text-[13px] font-semibold',
  texto: 'text-[13px]',
  rotulo: 'text-xs text-pulso-muted',
  cifra: 'text-[20px] font-semibold tabular-nums',
  /** Tabla: filas de 36 px, cabecera fija. */
  th: 'sticky top-0 z-10 border-b border-black/[0.06] bg-white px-3 py-2.5 text-left font-semibold text-pulso-muted',
  td: 'border-b border-black/[0.05] px-3 py-2',
  fila_tabla: 'transition-colors duration-150 hover:bg-black/[0.02]',
  fila_elegida: 'bg-black/[0.04]',
  /** Pestañas de segundo nivel de la librería (size sm) llevadas a 32 px: relleno de 2 en vez de 4. */
  pestanas32: '!gap-0.5 !p-0.5',
  /** Select de la librería llevado a 32 px con texto de 13. */
  select32: '[&_[data-glass-host]]:!h-8 [&_[data-glass-host]]:!pl-3.5 [&_[data-glass-host]]:!pr-3 [&_[data-glass-host]]:!text-[13px] [&>*:first-child]:!text-xs [&>*:first-child]:!font-medium [&>*:first-child]:!text-pulso-muted gap-1.5',
  /** Select de 32 con su rótulo a la izquierda, para la fila de filtros. */
  selectEnLinea: '!w-auto !flex-row !items-center !gap-2 [&>*:first-child]:!text-[13px] [&>*:first-child]:!font-normal [&>*:first-child]:!text-pulso-muted [&_[data-glass-host]]:!h-8 [&_[data-glass-host]]:!pl-3.5 [&_[data-glass-host]]:!pr-3 [&_[data-glass-host]]:!text-[13px]',
  /** Contenido que cambia con la pestaña: entra con un fundido corto (sin movimiento si el sistema lo pide). */
  entrada: 'animate-[entrada_160ms_cubic-bezier(0.2,0,0,1)] motion-reduce:animate-none',
} as const
