import { useEffect, useState } from "react";
import type { PapelRural } from "./muestraRural";
import { apiHojasRutaCentrosPoblados, type CentroPoblado } from "../../../../api/hojasRutaCentrosPoblados";
import type { Caja } from "../lienzo/camara";
import { proyectarLonLat } from "../lienzo/camara";
import type { CajaOcupada } from "../lienzo/capas";
import type { UtilLienzo } from "../lienzo/LienzoMapa";
import { nombreDistrito } from "../nombres";

/**
 * Capa "Centros poblados" de la vista de distrito: las localidades del Censo 2017 (urbanas y rurales) con su código,
 * para los estudios que salen de las manzanas de la ciudad. La lista va en el panel y los puntos en el mapa.
 */

export type CentroEnMapa = CentroPoblado & { x: number; y: number };

export type EstadoCentros = { centros: CentroEnMapa[] | null; cargando: boolean; aviso: string | null };

// Una promesa por distrito para la sesión: la capa no cambia con el estudio.
const cache = new Map<string, Promise<{ centros: CentroEnMapa[]; aviso: string | null }>>();

function pedir(ubigeo: string) {
  let p = cache.get(ubigeo);
  if (!p) {
    p = apiHojasRutaCentrosPoblados(ubigeo).then((r) => ({
      centros: r.centros.map((c) => {
        const [x, y] = proyectarLonLat(c.lon, c.lat);
        return { ...c, x, y };
      }),
      aviso: r.ok ? null : r.aviso,
    }));
    p.catch(() => cache.delete(ubigeo));
    cache.set(ubigeo, p);
  }
  return p;
}

/** Los centros poblados del distrito; solo se piden mientras la capa está abierta. */
export function useCentrosPoblados(ubigeo: string | null): EstadoCentros {
  const [estado, setEstado] = useState<{ ubigeo: string; centros: CentroEnMapa[] | null; aviso: string | null } | null>(null);
  useEffect(() => {
    if (!ubigeo) return;
    let vivo = true;
    pedir(ubigeo).then(
      (r) => vivo && setEstado({ ubigeo, centros: r.centros, aviso: r.aviso }),
      (e: unknown) => vivo && setEstado({ ubigeo, centros: null, aviso: e instanceof Error ? e.message : "No se pudieron leer los centros poblados." }),
    );
    return () => {
      vivo = false;
    };
  }, [ubigeo]);
  const actual = ubigeo && estado?.ubigeo === ubigeo ? estado : null;
  return { centros: actual?.centros ?? null, cargando: Boolean(ubigeo && !actual), aviso: actual?.aviso ?? null };
}

/**
 * Caja de encuadre de un centro poblado: unos 3 km alrededor del punto. En el campo no hay manzanas ni calles que
 * dibujar, así que un encuadre más cerrado deja el mapa en blanco; a esta escala se ven los vecinos y el límite.
 */
export function cajaDeCentro(c: Pick<CentroEnMapa, "x" | "y">): Caja {
  const r = 1500;
  return [c.x - r, c.y - r, c.x + r, c.y + r];
}

/** Orden de la lista: los urbanos primero (la capital del distrito va arriba), luego por código del censo. */
export function ordenarCentros<T extends Pick<CentroPoblado, "area" | "codccpp">>(centros: readonly T[]): T[] {
  return [...centros].sort((a, b) => Number(b.area === "urbana") - Number(a.area === "urbana") || a.codccpp.localeCompare(b.codccpp));
}

const seTocan = (a: CajaOcupada, b: CajaOcupada) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Tope de rótulos en pantalla: con más, el mapa se vuelve ilegible aunque no se pisen. */
const MAX_ROTULOS = 60;

/** El nombre del censo ("CAPILLA DE ÑAUPE") como se escribe ("Capilla de Ñaupe"), como los nombres de distrito. */
export const nombreDelCentro = (c: Pick<CentroPoblado, "nombre" | "codccpp">): string =>
  c.nombre
    ? nombreDistrito(c.nombre)
        // "Túpac Amaru II", no "Ii"; y la mayúscula tras un paréntesis: "Bello Horizonte (Las Palmas)".
        .replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (m) => m.toUpperCase())
        .replace(/\((\p{L})/gu, (_, l: string) => `(${l.toLocaleUpperCase("es-PE")}`)
    : c.codccpp;

/**
 * Dibuja los centros poblados en pantalla, con tamaño fijo a cualquier zoom: el urbano como cuadrado y el rural como
 * círculo (se distinguen también sin color). El señalado desde el panel va más grande y siempre con su nombre.
 */
export function dibujarCentrosPoblados(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  centros: readonly CentroEnMapa[],
  senalado: string | null,
  ocupadas: readonly CajaOcupada[],
  reserva: { arriba: number; abajo: number },
  papeles: ReadonlyMap<string, PapelRural> = new Map(),
): void {
  const enPantalla = centros
    .map((c) => {
      const [x, y] = u.aPantalla(c.x, c.y);
      return { c, x, y };
    })
    .filter(({ x, y }) => x > -8 && y > -8 && x < u.tamano.w + 8 && y < u.tamano.h + 8);
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = u.colores.fondo;
  for (const { c, x, y } of enPantalla) {
    if (c.idccpp === senalado) continue;
    ctx.fillStyle = u.colores.acento;
    ctx.beginPath();
    if (c.area === "urbana") ctx.rect(x - 4.5, y - 4.5, 9, 9);
    else ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Muestra rural (ADR 0158): anillo lleno en los elegidos y fino en sus reemplazos.
  for (const { c, x, y } of enPantalla) {
    const papel = papeles.get(c.idccpp);
    if (!papel || c.idccpp === senalado) continue;
    ctx.lineWidth = papel === "titular" ? 2.5 : 1.25;
    ctx.strokeStyle = papel === "titular" ? u.colores.texto : u.colores.acento;
    ctx.beginPath();
    ctx.arc(x, y, papel === "titular" ? 8 : 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = u.colores.fondo;
  // Rótulos: el señalado primero; los demás si caben y no son demasiados.
  ctx.font = "600 11px -apple-system, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left"; // el lienzo puede venir con "center" de otra capa
  const pintadas: CajaOcupada[] = [];
  const elegido = (c: CentroEnMapa) => papeles.get(c.idccpp) === "titular";
  const orden = [...enPantalla].sort((a, b) => Number(b.c.idccpp === senalado) - Number(a.c.idccpp === senalado) || Number(elegido(b.c)) - Number(elegido(a.c)) || Number(b.c.area === "urbana") - Number(a.c.area === "urbana"));
  // Con muchos puntos se rotulan los que caben sin pisarse (urbanos primero), hasta el tope; nunca ninguno.
  for (const { c, x, y } of orden) {
    const activo = c.idccpp === senalado;
    if (!activo && pintadas.length >= MAX_ROTULOS) break;
    const texto = nombreDelCentro(c);
    const w = ctx.measureText(texto).width + 4;
    // El señalado lleva un anillo de 12 px: su nombre va fuera del anillo.
    // Si el nombre se sale por la derecha del mapa, va a la izquierda del punto.
    const izquierda = x + (activo ? 18 : 10) + w > u.tamano.w - 8;
    const dx = izquierda ? -((activo ? 18 : 10) + w - 4) : activo ? 18 : 10;
    const caja = { x: x + dx - 2, y: y - 8, w, h: 16 };
    if (y < reserva.arriba || y > Math.min(u.tamano.h - reserva.abajo, u.libreAbajo ?? Infinity)) continue;
    if (!activo && (pintadas.some((p) => seTocan(p, caja)) || ocupadas.some((p) => seTocan(p, caja)))) continue;
    ctx.lineWidth = 3;
    ctx.strokeStyle = u.colores.fondo;
    ctx.strokeText(texto, x + dx, y);
    ctx.fillStyle = activo ? u.colores.acento : u.colores.texto;
    ctx.fillText(texto, x + dx, y);
    pintadas.push(caja);
  }
  const s = orden.find(({ c }) => c.idccpp === senalado);
  if (s) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = u.colores.fondo;
    ctx.fillStyle = u.colores.acento;
    ctx.beginPath();
    if (s.c.area === "urbana") ctx.rect(s.x - 7, s.y - 7, 14, 14);
    else ctx.arc(s.x, s.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = u.colores.acento;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
