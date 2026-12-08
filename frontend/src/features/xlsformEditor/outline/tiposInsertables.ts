import type { AddMenuItem } from "../types";
import { BLOQUES, PREFIJO_BLOQUE } from "../state/bloquesListos";
import { ALTA_INICIO_FIN } from "../state/metadatos";
import { ALTA_LIKERT } from "../state/accionesConstructor";
import { claveAltaOculto, ROLES_OCULTO } from "../ocultos/modeloOcultos";

// Tipos que se pueden agregar (2026-10-17): FUENTE ÚNICA del «+» de la Estructura y del menú «Añadir pieza» de la
// página (que los mapea y suma el cierre suelto de sección). La clave es la del menú (su maqueta) y `base` el tipo que
// recibe `onInsertar`. El cierre suelto no está aquí: en la Estructura el cierre es el borde de la sección.

type TipoInsertable = { key: string; base: string; label: string; hint: string; group: NonNullable<AddMenuItem["group"]> };

export const TIPOS_INSERTABLES: readonly TipoInsertable[] = [
  { key: "text", base: "text", label: "Texto corto", hint: "Respuesta escrita libre.", group: "capture" },
  { key: "integer", base: "integer", label: "Número entero", hint: "Edad, cantidad o puntaje.", group: "capture" },
  { key: "decimal", base: "decimal", label: "Número decimal", hint: "Monto, proporción o medida.", group: "capture" },
  { key: "range", base: "range", label: "Escala numérica", hint: "Un valor de una escala, por ejemplo de 1 a 10.", group: "capture" },
  { key: "date", base: "date", label: "Fecha", hint: "Día, mes y año.", group: "capture" },
  { key: "time", base: "time", label: "Hora", hint: "Hora y minutos.", group: "capture" },
  { key: "datetime", base: "datetime", label: "Fecha y hora", hint: "Día y hora juntos.", group: "capture" },
  { key: "select_one", base: "select_one", label: "Selección única", hint: "Una respuesta de una lista.", group: "choices" },
  { key: "select_multiple", base: "select_multiple", label: "Selección múltiple", hint: "Varias respuestas de una lista.", group: "choices" },
  // Pedido de Gonzalo (2026-12-08): la escala Likert a la vista, con la escala de acuerdo ya puesta.
  { key: ALTA_LIKERT, base: ALTA_LIKERT, label: "Escala Likert", hint: "Acuerdo o satisfacción, en una fila de puntos.", group: "choices" },
  // Nace como tabla de lugares (selección múltiple con `pulso_orden = tabla`), nunca como `rank`: ordenTabla/.
  { key: "select_one_from_file", base: "select_one_from_file", label: "Selección desde un archivo", hint: "Opciones de un CSV que se sube con el formulario.", group: "choices" },
  { key: "rank", base: "rank", label: "Ranking", hint: "Se marcan opciones y se les da un lugar.", group: "choices" },
  { key: "image", base: "image", label: "Foto o imagen", hint: "Foto desde la cámara o la galería.", group: "evidence" },
  { key: "audio", base: "audio", label: "Audio", hint: "Grabación de voz.", group: "evidence" },
  { key: "video", base: "video", label: "Video", hint: "Clip de video.", group: "evidence" },
  { key: "file", base: "file", label: "Archivo", hint: "Documento adjunto.", group: "evidence" },
  { key: "barcode", base: "barcode", label: "Código de barras", hint: "Escaneo de código o QR.", group: "evidence" },
  { key: "geopoint", base: "geopoint", label: "Punto GPS", hint: "Coordenadas GPS.", group: "evidence" },
  { key: "geotrace", base: "geotrace", label: "Recorrido GPS", hint: "Una línea de varios puntos.", group: "evidence" },
  { key: "geoshape", base: "geoshape", label: "Área GPS", hint: "Un polígono cerrado.", group: "evidence" },
  { key: "note", base: "note", label: "Nota informativa", hint: "Texto visible sin respuesta.", group: "logic" },
  { key: "acknowledge", base: "acknowledge", label: "Confirmación", hint: "Una casilla para dar conformidad.", group: "logic" },
  { key: "calculate", base: "calculate", label: "Cálculo", hint: "Valor calculado con una fórmula.", group: "logic" },
  { key: "hidden", base: "hidden", label: "Campo oculto", hint: "Valor que no ve quien responde.", group: "logic" },
  // Ocultos con rol (2026-12-02, ocultos/modeloOcultos.ts): van al comienzo y fuera de secciones, con su ficha.
  ...ROLES_OCULTO.map((r): TipoInsertable => ({ key: claveAltaOculto(r.rol), base: claveAltaOculto(r.rol), label: r.nombre, hint: r.explicacion.split(". ")[0]!.replace(/\.$/, "") + ".", group: "logic" })),
  { key: "section", base: "begin_group", label: "Sección", hint: "Grupo de preguntas con inicio y cierre.", group: "logic" },
  { key: "repeat", base: "begin_repeat", label: "Repetición", hint: "Preguntas que se repiten por cada registro.", group: "logic" },
  // Campos de auditoría (2026-12-01; nombre del 2026-12-02): los llena el teléfono, van al comienzo y no se imprimen (state/metadatos.ts).
  // Inicio y fin van juntos en casi todos los formularios de Pulso: un atajo los agrega de una vez.
  { key: ALTA_INICIO_FIN, base: ALTA_INICIO_FIN, label: "Inicio y fin de la entrevista", hint: "Hora en que se abre y se cierra el formulario.", group: "logic" },
  { key: "start", base: "start", label: "Inicio", hint: "Hora en que se abre el formulario.", group: "logic" },
  { key: "end", base: "end", label: "Fin", hint: "Hora en que se cierra el formulario.", group: "logic" },
  // Mismos nombres que los interruptores de Ajustes > Calidad de campo (capacitación, 2026-12-03).
  { key: "start-geopoint", base: "start-geopoint", label: "Ubicación al abrir", hint: "Una toma de GPS al empezar la entrevista.", group: "logic" },
  { key: "audit", base: "audit", label: "Registro de la entrevista", hint: "Sirve para detectar entrevistas apuradas o rehechas.", group: "logic" },
  { key: "today", base: "today", label: "Fecha del día", hint: "Día en que se hace la entrevista.", group: "logic" },
  { key: "deviceid", base: "deviceid", label: "Dispositivo", hint: "Identificador del teléfono.", group: "logic" },
  { key: "username", base: "username", label: "Usuario", hint: "Usuario con que se ingresó a la plataforma.", group: "logic" },
];

/** Los bloques listos como ítems del menú; la clave lleva el prefijo `bloque:` y llega igual a `alElegir`. */
export function itemsBloques(alElegir: (clave: string) => void): AddMenuItem[] {
  return BLOQUES.map((b): AddMenuItem => ({
    key: `${PREFIJO_BLOQUE}${b.id}`,
    label: b.nombre,
    hint: b.detalle,
    group: "logic",
    searchTerms: b.busca.split(" "),
    icon: null,
    action: () => alElegir(`${PREFIJO_BLOQUE}${b.id}`),
  }));
}

/** Ítems del menú de tipos; elegir uno llama `alElegir` con el tipo base (o la clave de un bloque listo). */
export function itemsInsertar(alElegir: (base: string) => void): AddMenuItem[] {
  return [...itemsBloques(alElegir), ...TIPOS_INSERTABLES.map((t) => ({
    key: t.key,
    label: t.label,
    hint: t.hint,
    group: t.group,
    // El menú dibuja la maqueta del tipo para estas claves: el ícono no se usa.
    icon: null,
    action: () => alElegir(t.base),
  }))];
}
