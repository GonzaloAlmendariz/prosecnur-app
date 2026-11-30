/**
 * Detalle del puntero a medida (plan, etapa E5; prototipo `detalle.js` y
 * `22-v18-lec-hab-detalle-claro`). El analista elige, en la pestaña Interacción
 * del inspector, qué muestra el detalle de una barra o un segmento: valor
 * (porcentaje y casos), base, total del estudio y diferencia con el total. Se
 * guarda en `aspecto.detalle`.
 *
 * Una cifra oculta nunca aparece: una celda suprimida muestra solo su rótulo y
 * la causa, y una de base insuficiente, solo sus casos. Las causas salen de
 * `bloques/causas.ts`, las mismas del bloque; aquí no se decide ningún umbral.
 * El total y la diferencia solo se muestran con un filtro activo y cuando R los
 * publicó (`valor_total`, `diferencia`).
 *
 * Rol `tooltip`, no `dialog` (contrato `dialogsDelKit`): no toma el foco. Sin
 * dependencias de la app, para el visor publicado.
 */

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { formatoCasos, formatoDecimal, formatoDiferencia, formatoPorcentaje } from "../../modelo/formato";
import { causaCortaDeFila, notaDeConteo } from "../../bloques/causas";
import type { Celda, MinimoCasos, ObjetoLibre, Resultado } from "../../modelo/tipos";

export const CAMPOS_DEL_DETALLE = [
  ["valor", "Valor", "Porcentaje"],
  ["base", "Base", "Casos sobre los que se calcula"],
  ["total", "Total del estudio", "Solo con un filtro activo"],
  ["diferencia", "Diferencia con el total", "En puntos, con un filtro activo"],
] as const;

export type CampoDelDetalle = (typeof CAMPOS_DEL_DETALLE)[number][0];
export type CamposDelDetalle = Record<CampoDelDetalle, boolean>;

export const DETALLE_DE_PARTIDA: CamposDelDetalle = { valor: true, base: true, total: true, diferencia: true };

/** Tipos cuyas barras o segmentos tienen detalle. */
export const CON_DETALLE = new Set(["barras", "multiple", "ranking", "escala", "cruce", "dona", "mapa_calor"]);

/** Lo que dice el campo Valor: con `mostrar_casos`, también los casos. */
export function ayudaDelValor(mostrarCasos: boolean): string {
  return mostrarCasos ? "Porcentaje y casos" : "Porcentaje";
}

/** Lo elegido en `aspecto.detalle`, con el de partida en lo que falta. */
export function leerDetalle(aspecto: ObjetoLibre): CamposDelDetalle {
  const d = aspecto.detalle;
  const o = d && typeof d === "object" && !Array.isArray(d) ? d : {};
  const salida = { ...DETALLE_DE_PARTIDA };
  for (const [k] of CAMPOS_DEL_DETALLE) if (typeof o[k] === "boolean") salida[k] = o[k] as boolean;
  return salida;
}

/** `aspecto` con un campo del detalle cambiado. Siempre queda algo: apagar lo último vuelve a mostrar el valor. */
export function conDetalle(aspecto: ObjetoLibre, campo: CampoDelDetalle, on: boolean): ObjetoLibre {
  const d = { ...leerDetalle(aspecto), [campo]: on };
  if (!Object.values(d).some(Boolean)) d.valor = true;
  const igualAPartida = CAMPOS_DEL_DETALLE.every(([k]) => d[k] === DETALLE_DE_PARTIDA[k]);
  const siguiente: ObjetoLibre = { ...aspecto };
  if (igualAPartida) delete siguiente.detalle;
  else siguiente.detalle = d;
  return siguiente;
}

export type ContenidoDelDetalle = {
  titulo: string;
  /** Cifra grande (porcentaje o promedio); `null` si no se muestra o está oculta. */
  cifra: string | null;
  /** Casos junto a la cifra. */
  casos: string | null;
  filas: [string, string][];
  /** Causa de que la cifra no se muestre, en llano. */
  oculta: string | null;
  /** Por qué se ven casos y no un porcentaje (base insuficiente). */
  nota: string | null;
};

/** Qué dice el detalle de una celda con los campos elegidos. Nunca devuelve una cifra que R no publicó. */
export function contenidoDelDetalle(
  celda: Celda,
  campos: CamposDelDetalle,
  opciones: {
    resultado: Resultado;
    conFiltro: boolean;
    decimales?: number;
    minimo: MinimoCasos;
    /** `mostrar_casos` del documento: sin él, el detalle no da casos por opción (sección 11 del contrato E3). */
    mostrarCasos: boolean;
  },
): ContenidoDelDetalle {
  const r = opciones.resultado;
  const titulo = celda.etiqueta || "Sin rótulo";
  const filas: [string, string][] = [];
  // La base es la de la celda: en un cruce, la del grupo (Mujer, 216), no la del resultado entero (400).
  const base = celda.denominador ?? r.base;
  if (campos.base && base !== null) filas.push(["Base", formatoCasos(base)]);
  if (celda.estado === "base_insuficiente" && celda.n !== null) {
    return { titulo, cifra: null, casos: formatoCasos(celda.n), filas, oculta: null, nota: notaDeConteo(opciones.minimo) };
  }
  if (celda.estado !== "publicable" || celda.valor === null) {
    return { titulo, cifra: null, casos: null, filas: [], oculta: causaCortaDeFila(celda, r, opciones.minimo), nota: null };
  }
  if (r.escala === "ficha") return { titulo, cifra: null, casos: null, filas: [], oculta: "Sin cifra", nota: null };
  const dec = opciones.decimales ?? 1;
  const escala = r.escala;
  const cifraDe = (x: number) => (escala === "proporcion" ? formatoPorcentaje(x, dec) : escala === "conteo" ? formatoCasos(x) : formatoDecimal(x, dec));
  if (opciones.conFiltro && campos.total && celda.valor_total !== null) filas.push(["Total del estudio", cifraDe(celda.valor_total)]);
  if (opciones.conFiltro && campos.diferencia && celda.diferencia !== null) filas.push(["Frente al total", formatoDiferencia(celda.diferencia, escala, dec)]);
  return {
    titulo,
    cifra: campos.valor ? cifraDe(celda.valor) : null,
    casos: campos.valor && opciones.mostrarCasos && celda.n !== null && escala !== "conteo" ? formatoCasos(celda.n) : null,
    filas,
    oculta: null,
    nota: null,
  };
}

export type DetallePunteroProps = {
  contenido: ContenidoDelDetalle;
  /** Posición junto al puntero, relativa al contenedor posicionado del bloque. */
  x?: number;
  y?: number;
  id?: string;
  /** En la vista previa del inspector se dibuja en su lugar, sin posición. */
  enLinea?: boolean;
};

/** El detalle dibujado. Quien lo monta lo enlaza con `aria-describedby` desde la barra. */
export function DetallePuntero({ contenido, x = 0, y = 0, id, enLinea = false }: DetallePunteroProps) {
  const estilo = enLinea ? undefined : ({ left: x, top: y } as CSSProperties);
  const caja = useRef<HTMLDivElement>(null);
  // Mientras el detalle está a la vista, los rótulos del mapa que tapa bajan de opacidad (`data-tapado`).
  useLayoutEffect(() => {
    const el = caja.current;
    const bloque = el?.closest(".tb-bloque");
    if (!el || !bloque || enLinea) return undefined;
    const d = el.getBoundingClientRect();
    const tapados = [...bloque.querySelectorAll<HTMLElement>(".tb-mapa-rot")].filter((r) => {
      const c = r.getBoundingClientRect();
      return c.left < d.right && c.right > d.left && c.top < d.bottom && c.bottom > d.top;
    });
    for (const r of tapados) r.setAttribute("data-tapado", "");
    return () => {
      for (const r of tapados) r.removeAttribute("data-tapado");
    };
  }, [x, y, enLinea]);
  return (
    <div ref={caja} className={`tb-detalle${enLinea ? " is-en-linea" : ""}`} role="tooltip" id={id} style={estilo}>
      <p className="tb-detalle-tit">{contenido.titulo}</p>
      {contenido.oculta ? (
        <p className="tb-detalle-oculta">{contenido.oculta}</p>
      ) : contenido.cifra || contenido.casos ? (
        <p className="tb-detalle-cifra">
          {contenido.cifra ? <strong>{contenido.cifra}</strong> : null}
          {contenido.casos ? <span>{contenido.casos}</span> : null}
        </p>
      ) : null}
      {contenido.nota ? <p className="tb-detalle-nota">{contenido.nota}</p> : null}
      {contenido.filas.length ? (
        <dl className="tb-detalle-filas">
          {contenido.filas.map(([r, v]) => (
            <div key={r}>
              <dt>{r}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
