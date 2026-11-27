/**
 * Mapa por zonas: las áreas del territorio pintadas con el color de su zona y, al lado, una barra por zona con su conteo
 * y su porcentaje. Es la forma "zonas" del mapa de cobertura (`aspecto.modo_mapa`), para un territorio que declara zonas
 * en Datos (`modelo/zonas.ts`, `api/R/dashboard_tablero_zonas.R`).
 *
 * - Las cifras llegan en `territorio.zonas` del resultado y los contornos, con la zona de cada área, en `geo.zonas`.
 *   Se emparejan por ubigeo. Aquí no se calcula ninguna cifra.
 * - La lista es la leyenda: cada barra lleva el tono de su zona, sin pista, con la cifra en su extremo. Un área fuera de
 *   las zonas va en gris neutro y sin leyenda. Si hay casos fuera, la lista los dice en una fila
 *   "Sin zona" y el aviso del motor nombra la causa.
 * - El dibujo se ajusta a su caja sin medirla (`preserveAspectRatio`): respeta el tamaño declarado del bloque.
 * - Pasar o enfocar una fila destaca sus áreas, y al revés.
 *
 * Sin store: lo comparten la app y el visor.
 */

import { useMemo, useState, type CSSProperties } from "react";
import type { BloqueProps } from "../modelo/contratoVista";
import { nombreDeLugar, NOMBRE_DEL_NIVEL } from "../modelo/geo";
import { formatoCasos } from "../modelo/formato";
import { leerFormato } from "../modelo/formatoBloque";
import { caminoDeAnillos, proyectar, type Vista } from "../modelo/proyeccion";
import type { Aviso, Resultado } from "../modelo/tipos";
import { colorDeZona, filasDeZonas, leyendaDeZonas, zonaDeCadaArea, type GeoDeZonas, type ZonasDelResultado } from "../modelo/zonas";
import { BloqueMarco, segunCarga, tituloPropioDelBloque } from "./BloqueMarco";
import { EstadoError, EstadoPorCompletar, EstadoVacio } from "./estados";
import { razonDeLaVista } from "./mapaEncuadre";
import { TablaEquivalente } from "./Tabla";
import "./mapaZonas.css";

const ANCHO = 600;
/** Avisos del mapa por áreas que no dicen nada de las zonas: hablan de la pregunta territorial del mapa de siempre. */
const AVISOS_DEL_MAPA_POR_AREAS = new Set(["categorias_sin_area", "areas_sin_poligono", "filtro_territorial_marcado", "mapa_un_filtro", "mapa_sin_cifra"]);

/** Caja de las áreas con zona, con un margen fino: el dibujo llena su celda con las zonas. */
export function vistaDeLasZonas(geo: GeoDeZonas): Vista | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const a of geo.areas) {
    if (a.zona === null) continue;
    for (const r of a.anillos) {
      for (let i = 0; i + 1 < r.length; i += 2) {
        x0 = Math.min(x0, r[i]);
        x1 = Math.max(x1, r[i]);
        y0 = Math.min(y0, r[i + 1]);
        y1 = Math.max(y1, r[i + 1]);
      }
    }
  }
  if (!Number.isFinite(x0)) return geo.vista;
  const m = Math.max(x1 - x0, y1 - y0) * 0.02;
  return [x0 - m, y0 - m, x1 + m, y1 + m];
}

/** Avisos del bloque en su forma por zonas: los de las zonas y los del resultado que no son del mapa por áreas. */
export function avisosDeLasZonas(r: Resultado | null, z: ZonasDelResultado | null): Aviso[] {
  return [...(r?.avisos ?? []).filter((a) => !AVISOS_DEL_MAPA_POR_AREAS.has(a.codigo)), ...(z?.avisos ?? [])];
}

function Dibujo({ z, geo, decimales, quieto }: { z: ZonasDelResultado; geo: GeoDeZonas; decimales: number; quieto: boolean }) {
  const [activa, setActiva] = useState<string | null>(null);
  const vista = useMemo(() => vistaDeLasZonas(geo) ?? ([-1, -1, 1, 1] as const), [geo]);
  const razon = razonDeLaVista(vista);
  const alto = Math.round(ANCHO / razon);
  const caminos = useMemo(() => {
    const p = proyectar(vista, ANCHO, alto);
    return new Map(geo.areas.map((a) => [a.ubigeo, caminoDeAnillos(a.anillos, p)]));
  }, [geo.areas, vista, alto]);
  const lugar = useMemo(() => zonaDeCadaArea(geo), [geo]);
  const filas = filasDeZonas(z, decimales);
  const nombres = leyendaDeZonas(z);
  const nombreDeZona = new Map(nombres.map((l) => [l.id, l.etiqueta]));
  const fuera = geo.areas.filter((a) => !lugar.has(a.ubigeo));
  const conZona = geo.areas.filter((a) => lugar.has(a.ubigeo));
  const titulo = `Mapa por zonas: ${nombres.map((l) => l.etiqueta).join(", ")}`;
  const destacar = (id: string | null) => (quieto ? undefined : () => setActiva(id));

  return (
    <div className="tb-zonas" style={{ "--tb-zonas-razon": razon.toFixed(4) } as CSSProperties}>
      <div className="tb-zonas-cuerpo" data-qa-geometry-group="tablero/mapa-zonas" data-qa-geometry-contract="intrinsic">
        <div className="tb-zonas-dibujo" data-activa={activa ?? undefined}>
          <svg viewBox={`0 0 ${ANCHO} ${alto}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={titulo} focusable="false">
            <g aria-hidden="true">
              {fuera.map((a) => (
                <path key={a.ubigeo} className="tb-zonas-area is-fuera" d={caminos.get(a.ubigeo)} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
            <g>
              {conZona.map((a) => {
                const zona = a.zona ?? "";
                return (
                  <path
                    key={a.ubigeo}
                    className={`tb-zonas-area${activa === zona ? " is-activa" : ""}`}
                    style={{ "--tb-zona-color": colorDeZona(lugar.get(a.ubigeo) ?? -1) } as CSSProperties}
                    d={caminos.get(a.ubigeo)}
                    vectorEffect="non-scaling-stroke"
                    data-zona={zona}
                    onMouseEnter={destacar(zona)}
                    onMouseLeave={destacar(null)}
                  >
                    <title>{`${nombreDeLugar(a.nombre)}, ${nombreDeZona.get(zona) ?? zona}`}</title>
                  </path>
                );
              })}
            </g>
          </svg>
        </div>
        <ul className="tb-zonas-filas" data-qa-geometry-group="tablero/mapa-zonas/filas" data-qa-geometry-contract="equal" aria-label={`Zonas, ${filas.filter((f) => !f.fuera).length} en total`} data-activa={activa ?? undefined}>
          {filas.map((f) => (
            <li
              key={f.id}
              className={["tb-zonas-fila", f.fuera ? "is-fuera" : "", f.ancho === 0 && f.porcentaje === "" ? "is-sin-cifra" : "", activa === f.id ? "is-activa" : ""].filter(Boolean).join(" ")}
              style={{ "--tb-zona-color": f.color } as CSSProperties}
              data-zona={f.id}
              tabIndex={quieto || f.fuera ? undefined : 0}
              onMouseEnter={f.fuera ? undefined : destacar(f.id)}
              onMouseLeave={f.fuera ? undefined : destacar(null)}
              onFocus={f.fuera ? undefined : destacar(f.id)}
              onBlur={f.fuera ? undefined : destacar(null)}
            >
              <span className="tb-zonas-nombre">{f.etiqueta}</span>
              <span className="tb-zonas-barra">
                {f.porcentaje ? <s style={{ "--tb-zona-ancho": (f.ancho / 100).toFixed(4) } as CSSProperties} aria-hidden="true" /> : null}
                <b className="tb-zonas-cifra">{f.texto}</b>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function MapaZonas({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const z = r?.territorio?.zonas ?? null;
  const decimales = leerFormato(bloque.aspecto).decimales;
  const nivel = z ? NOMBRE_DEL_NIVEL[z.nivel].toLowerCase() : "área";
  const pie = z && z.base !== null && z.base > 0 ? `Base: ${formatoCasos(z.base)}` : null;
  // Sin título propio, el bloque no toma el nombre de la pregunta territorial: las zonas pueden leer otra pregunta
  // (el mapa ubica el lugar de nacimiento y las zonas pintan la residencia).
  const marco = tituloPropioDelBloque(bloque) ? bloque : { ...bloque, aspecto: { ...bloque.aspecto, titulo: `Zonas por ${nivel}` } };
  return (
    <BloqueMarco bloque={marco} contexto={contexto} pie={pie} avisos={avisosDeLasZonas(r, z)}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (!z || !z.grupos.length) return <EstadoPorCompletar titulo="Sin zonas" instruccion="El territorio no declara zonas en Datos." modo={contexto.modo} />;
          if (contexto.errorDeGeo) return <EstadoError titulo="No se pudo dibujar el mapa" mensaje={contexto.errorDeGeo} />;
          if (contexto.geo === undefined) return <EstadoVacio titulo="Cargando el mapa" detalle="Los contornos de las áreas todavía no llegan." />;
          const geo = contexto.geo?.zonas ?? null;
          if (!geo || !geo.areas.some((a) => a.zona !== null)) return <EstadoVacio titulo="Sin contornos" detalle="Los contornos de las zonas no llegaron a la vista." />;
          const filas = filasDeZonas(z, decimales);
          return (
            <>
              <Dibujo z={z} geo={geo} decimales={decimales} quieto={contexto.modo === "lamina"} />
              <TablaEquivalente titulo="Zonas" columnas={["Zona", "Cifra"]} filas={filas.map((f) => [f.etiqueta, f.texto])} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
