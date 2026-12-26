// El libro de barrido (ADR 0155 §4, etapa 4): reglas puras de la vista. Orden de las columnas de la hoja
// Barrido, qué se puede excluir, opciones de "Ordenar por", límites de la hoja Información, el cambio
// optimista mientras viaja el PUT y las filas de la vista previa.
//
// Las filas de la vista previa no inventan datos: el correlativo, el Status y el Responsable salen de la
// configuración; lo que viene de la base del cliente se pinta como relleno, sin valor.

import type { FilaDelLibro } from "../../../api/materialTelefonicaCasos";
import {
  COD_PULSO,
  LIMITES_DEL_LIBRO,
  TELEFONO_DE_LA_ENCUESTA,
  type CambioTelefonico,
  type CampoDeTextoDelLibro,
  type ColumnaDelBarrido,
  type ConfigTelefonica,
  type GrupoDeColumna,
} from "../../../api/materialTelefonica";

export const ROTULO_DE_GRUPO: Record<GrupoDeColumna, string> = {
  base: "Base del cliente",
  asignacion: "Asignación",
  operador: "La llena el operador",
  reemplazo: "Reemplazo",
};

export const ORDEN_DE_GRUPOS: readonly GrupoDeColumna[] = ["base", "asignacion", "operador", "reemplazo"];

/** Por qué una columna fija no se puede excluir. */
export const CAUSA_DE_FIJA = "No se quita: la leen Monitoreo, la supervisión o el reemplazo.";

/** El tipo de dato de las columnas que lo necesitan, como lo dice el prototipo aprobado. */
export function notaDeColumna(nombre: string, observacion: string): string | null {
  if (nombre === "Origen") return "muestra o respaldo";
  if (nombre === "Responsable") return "lista de operadores";
  if (nombre === "Status") return "lista de estados del barrido";
  if (nombre === TELEFONO_DE_LA_ENCUESTA) return "cuál de los teléfonos, en desplegable";
  if (nombre === "Intentos") return "número";
  if (nombre === "Fecha") return "fecha del último intento";
  if (nombre === observacion) return "texto";
  return null;
}

/**
 * La lista con la columna `desde` puesta en `hasta`. "Cod pulso" no se mueve ni cede el primer lugar: un
 * destino en 0 cae en 1. Sin cambio, `null`.
 */
export function moverColumna(columnas: readonly ColumnaDelBarrido[], desde: number, hasta: number): ColumnaDelBarrido[] | null {
  if (desde < 0 || desde >= columnas.length || columnas[desde].nombre === COD_PULSO) return null;
  const primero = columnas[0]?.nombre === COD_PULSO ? 1 : 0;
  const destino = Math.min(columnas.length - 1, Math.max(primero, hasta));
  if (destino === desde) return null;
  const nuevas = [...columnas];
  const [movida] = nuevas.splice(desde, 1);
  nuevas.splice(destino, 0, movida);
  return nuevas;
}

/** Incluye o excluye una columna; una fija no se excluye. Sin cambio, `null`. */
export function incluirColumna(columnas: readonly ColumnaDelBarrido[], nombre: string, incluida: boolean): ColumnaDelBarrido[] | null {
  const c = columnas.find((x) => x.nombre === nombre);
  if (!c || c.incluida === incluida || (c.fija && !incluida)) return null;
  return columnas.map((x) => (x.nombre === nombre ? { ...x, incluida } : x));
}

/** Lo que viaja en el PUT: todas las columnas, en su orden, con nombre e inclusión. */
export function columnasDelPut(columnas: readonly ColumnaDelBarrido[]): Array<{ nombre: string; incluida: boolean }> {
  return columnas.map(({ nombre, incluida }) => ({ nombre, incluida }));
}

export type OpcionDeOrden = { value: string; label: string };

/** Código, Responsable y cada estrato que va al Sheets (una sensible no está en la hoja). */
export function opcionesDeOrden(estratos: readonly string[], sensibles: readonly string[]): OpcionDeOrden[] {
  return [
    { value: "codigo", label: "Código" },
    { value: "responsable", label: "Responsable y código" },
    ...estratos.filter((e) => !sensibles.includes(e)).map((e) => ({ value: e, label: `${e} y código` })),
  ];
}

export const ROTULO_DE_CAMPO: Record<CampoDeTextoDelLibro, string> = {
  fecha_campo: "Fecha de campo",
  enlace_encuesta: "Encuesta",
  mas_informacion: "Más información",
  speech_whatsapp: "Speech de WhatsApp",
};

/** El aviso de un texto que pasa su límite; `null` si cabe. */
export function avisoDeLargo(campo: CampoDeTextoDelLibro, texto: string): string | null {
  const max = LIMITES_DEL_LIBRO[campo];
  const sobran = texto.trim().length - max;
  if (sobran <= 0) return null;
  return `${sobran === 1 ? "Sobra 1 carácter" : `Sobran ${sobran.toLocaleString("es-PE")} caracteres`}: admite hasta ${max.toLocaleString("es-PE")}.`;
}

/** "Teléfono de la encuesta" entra justo después de Status y sale sin tocar el resto del orden. */
export function conTelefonoDeLaEncuesta(columnas: readonly ColumnaDelBarrido[], activa: boolean): ColumnaDelBarrido[] {
  const sin = columnas.filter((c) => c.nombre !== TELEFONO_DE_LA_ENCUESTA);
  if (!activa) return sin;
  const status = sin.findIndex((c) => c.nombre === "Status");
  const nueva: ColumnaDelBarrido = { nombre: TELEFONO_DE_LA_ENCUESTA, grupo: "operador", protegida: false, incluida: true, fija: true };
  const en = status >= 0 ? status + 1 : sin.length;
  return [...sin.slice(0, en), nueva, ...sin.slice(en)];
}

/**
 * La configuración con un cambio del libro ya aplicado, para verlo mientras viaja el PUT. Al volver la
 * respuesta manda la de R; si R lo rechaza, el cambio se descarta y queda la última confirmada.
 */
export function aplicarCambioAlLibro(config: ConfigTelefonica, cambio: CambioTelefonico): ConfigTelefonica {
  let c: ConfigTelefonica = { ...config };
  for (const campo of Object.keys(LIMITES_DEL_LIBRO) as CampoDeTextoDelLibro[]) {
    const v = cambio[campo];
    if (v !== undefined) c = { ...c, [campo]: v.trim() };
  }
  if (cambio.opciones) c = { ...c, opciones: { ...cambio.opciones } };
  if (cambio.columnas) {
    const porNombre = new Map(c.columnas.map((x) => [x.nombre, x]));
    c = {
      ...c,
      columnas: cambio.columnas.flatMap((x) => {
        const b = porNombre.get(x.nombre);
        return b ? [{ ...b, incluida: b.fija || x.incluida }] : [];
      }),
    };
  }
  if (cambio.telefono_encuesta !== undefined && cambio.telefono_encuesta !== c.telefono_encuesta) {
    c = { ...c, telefono_encuesta: cambio.telefono_encuesta, columnas: conTelefonoDeLaEncuesta(c.columnas, cambio.telefono_encuesta) };
  }
  return c;
}

/** Grupos con al menos una columna visible, en el orden de la hoja. */
export function gruposPresentes(columnas: readonly ColumnaDelBarrido[]): GrupoDeColumna[] {
  const hay = new Set(columnas.filter((c) => c.incluida).map((c) => c.grupo));
  return ORDEN_DE_GRUPOS.filter((g) => hay.has(g));
}

export const FILAS_DE_VISTA_PREVIA = 4;
export const CODIGO_CONTACTAR_DESPUES = "contactar_despues";

export type FilaDeVistaPrevia = {
  cod: number;
  /** Status "Contactar después": la hoja la resalta. */
  resaltada: boolean;
  valores: Readonly<Record<string, string>>;
};

/**
 * Cuatro filas de ejemplo con lo que la app sabe: el correlativo, un Status del catálogo (una vacía, una
 * "Contactar después" si el catálogo lo tiene, una efectiva) y los responsables declarados en orden. Con
 * "Responsable y código" se ordenan como en la hoja; por un estrato no hay valores y quedan por código.
 */
export function filasDeVistaPrevia(config: Pick<ConfigTelefonica, "status" | "responsables" | "opciones">, primeras: readonly FilaDelLibro[] = []): FilaDeVistaPrevia[] {
  if (primeras.length) return primeras.map((f, i) => ({ cod: Number(f[COD_PULSO]) || i + 1, resaltada: false, valores: f }));
  const contactar = config.status.find((s) => s.codigo === CODIGO_CONTACTAR_DESPUES);
  const efectiva = config.status.find((s) => s.clase === "efectiva");
  const status = ["", contactar?.status ?? "", efectiva?.status ?? "", ""];
  const filas = status.map((st, i): FilaDeVistaPrevia => {
    const responsable = config.responsables.length ? config.responsables[i % config.responsables.length] : "";
    return {
      cod: i + 1,
      resaltada: Boolean(contactar) && st === contactar?.status,
      valores: { [COD_PULSO]: String(i + 1), Status: st, Responsable: responsable },
    };
  });
  if (config.opciones.ordenar_por !== "responsable") return filas;
  // Vacío al final, como el orden de la hoja.
  return [...filas].sort((a, b) => {
    const ra = a.valores.Responsable || "￿";
    const rb = b.valores.Responsable || "￿";
    return ra.localeCompare(rb, "es", { numeric: true }) || a.cod - b.cod;
  });
}
