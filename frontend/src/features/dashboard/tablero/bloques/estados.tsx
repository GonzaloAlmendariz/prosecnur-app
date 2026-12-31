/**
 * Estados del cuerpo de un bloque: sin cifra, conteos (base insuficiente),
 * espera, error y vacío. Todos viven dentro del marco del bloque (C3): el marco
 * no cambia de tamaño porque una cifra no se publique.
 *
 * Sin candados, sin rayados y sin la palabra "oculta": donde iría la cifra va
 * un guion sobrio, debajo el título del estado y la causa en lenguaje llano
 * (`causas.ts`). La superficie publicada no importa el kit de la app
 * (`shared/EmptyState`): sus estados son estos, con prefijo `tb-`.
 */

import type { CSSProperties, ReactNode } from "react";
import type { ModoDeVista } from "../modelo/contratoVista";
import type { TipoBloque } from "../modelo/tipos";

/** Guion en el lugar de una cifra que no se publica. Es un trazo, no un carácter: no se lee en voz alta. */
export function GuionSinCifra({ grande = false }: { grande?: boolean }) {
  return <span className={`tb-guion${grande ? " is-grande" : ""}`} aria-hidden="true" />;
}

/** El bloque entero no tiene cifra con este filtro. */
export function EstadoSinCifra({ titulo, causa }: { titulo: string; causa: string }) {
  return (
    <div className="tb-estado tb-estado-sin-cifra">
      <GuionSinCifra grande />
      <b className="tb-estado-titulo">{titulo}</b>
      <span className="tb-estado-causa">{causa}</span>
    </div>
  );
}

type FormaDeEspera = "barras" | "pistas" | "lineas" | "cifra" | "anillo" | "area";

/** Forma de la espera de cada tipo de bloque; los que no están aquí esperan como unas barras. */
const FORMA_DE_ESPERA: Partial<Record<TipoBloque, FormaDeEspera>> = {
  escala: "pistas",
  cruce: "pistas",
  dona: "anillo",
  radar: "anillo",
  cifra: "cifra",
  fila_cifras: "cifra",
  hallazgo: "cifra",
  tabla: "lineas",
  ficha_tecnica: "lineas",
  texto: "lineas",
  lineas: "area",
  dispersion: "area",
  mapa_calor: "area",
  mapa_resultado: "area",
  mapa_cobertura: "area",
};

/** Largos de las filas de espera, en % de su pista: parejos en todos los bloques, no dicen nada del dato. */
const LARGOS_DE_ESPERA = [78, 62, 48, 34] as const;

/** Espera de un bloque: estática (nada gira ni late), con la forma de su tipo y su texto para lectores de pantalla. */
export function EstadoCargando({ tipo }: { tipo?: TipoBloque }) {
  const forma = tipo ? (FORMA_DE_ESPERA[tipo] ?? "barras") : "lineas";
  const enFilas = forma === "barras" || forma === "pistas" || forma === "lineas";
  return (
    <div className="tb-estado tb-estado-espera" data-forma={forma} aria-busy="true">
      {enFilas ? (
        LARGOS_DE_ESPERA.map((largo) => (
          <span key={largo} className="tb-espera-fila" style={{ "--tb-espera": largo } as CSSProperties} aria-hidden="true">
            <i />
            {forma === "lineas" ? null : <i />}
          </span>
        ))
      ) : (
        <span className="tb-espera-pieza" aria-hidden="true" />
      )}
      {forma === "cifra" ? <span className="tb-espera-pieza" aria-hidden="true" /> : null}
      <span className="tb-solo-lector">Cargando cifras</span>
    </div>
  );
}

/**
 * El bloque no pudo traer su resultado. `mensaje` dice la causa y, si la causa
 * se resuelve en otra parte de la app (por ejemplo, en Datos), `enlace` lleva
 * ahí. En el visor publicado no hay a dónde ir: su origen no pone enlaces.
 */
export function EstadoError({ titulo = "No se pudieron cargar las cifras", mensaje, enlace }: { titulo?: string; mensaje: string; enlace?: { texto: string; href: string } }) {
  return (
    <div className="tb-estado tb-estado-error" role="alert">
      <b className="tb-estado-titulo">{titulo}</b>
      <span className="tb-estado-causa">{mensaje}</span>
      {enlace ? (
        <a className="tb-estado-enlace" href={enlace.href}>
          {enlace.texto}
        </a>
      ) : null}
    </div>
  );
}

/** Bloque sin contenido que mostrar. */
export function EstadoVacio({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <div className="tb-estado tb-estado-vacio">
      <b className="tb-estado-titulo">{titulo}</b>
      {detalle ? <span className="tb-estado-causa">{detalle}</span> : null}
    </div>
  );
}

/**
 * Bloque que el analista todavía no completó. El título dice el estado en llano y vale para cualquiera que lo
 * vea; dónde se completa (`instruccion`) solo se dice en el lienzo del editor. La vista previa, el tablero
 * publicado y las láminas no dan instrucciones de autor a su lector.
 */
export function EstadoPorCompletar({ titulo, instruccion, modo }: { titulo: string; instruccion: string; modo: ModoDeVista | undefined }) {
  return <EstadoVacio titulo={titulo} detalle={modo === "editor" ? instruccion : undefined} />;
}

/** Aviso de base insuficiente junto al título: "22 casos: se muestran conteos, sin porcentajes". */
export function AvisoDeConteos({ children }: { children: ReactNode }) {
  return <span className="tb-aviso-conteos">{children}</span>;
}

/** Hilera de puntos: un punto por caso. Dibuja un conteo sin compararlo con la base (ADR 0151 §7). */
export function HileraDePuntos({ n }: { n: number }) {
  const k = Math.max(0, Math.min(200, Math.round(n)));
  return (
    <span className="tb-hilera-puntos" aria-hidden="true">
      {Array.from({ length: k }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

/** Línea discreta al pie del cuerpo con lo que las filas sin cifra no dicen por sí solas. */
export function LeyendaDeEstados({ texto }: { texto: string | null }) {
  return texto ? <p className="tb-leyenda-estados">{texto}</p> : null;
}
