/**
 * Piezas comunes de las maquetas de lámina (prototipo aprobado, `laminas.js`: `cab`,
 * `pie`, `slot`, `apoyo`, `logo`). La lámina mide 1280 x 720 y se escala entera a su
 * marco (`vista/Lamina.tsx`); estas piezas se escriben en esa medida.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { CSSProperties, ReactNode } from "react";
import { tituloCompletoDelBloque } from "../../bloques/BloqueMarco";
import { EstadoVacio } from "../../bloques/estados";
import { componenteDe } from "../../bloques/registro";
import type { CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import { cargaDeLaPieza, dosCifras, type PiezaDeLamina, type PiezasDeLamina } from "../../modelo/maquetas";
import { esEnunciado } from "../../modelo/rotulos";
import type { Filtro, Paso, Recorrido, Tablero } from "../../modelo/tipos";
import { rotulosDelBloque } from "../../modelo/bases";

/** Dónde se dibuja la lámina: miniatura (tira, galería), escenario del editor o presentación. */
export type ModoDeLamina = "mini" | "escenario" | "presentar";

/** Lo que la portada y la metodología dicen del estudio, ya resuelto por quien monta la lámina. */
export type DatosDelEstudio = {
  /** Casos del estudio sin filtro; `null` si no se conocen. */
  casos: number | null;
  /** El ámbito que la ficha del estudio declara; `null` si no lo declara (no se deduce de un mapa, R5). */
  ambito: string | null;
  /** "Del 3 de marzo al 20 de abril de 2026", si la Ficha del estudio declara el campo. */
  periodo: string | null;
};

/** Título y detalle del lugar de un bloque que la lámina no encuentra. */
export type AvisoSinBloque = { titulo: string; detalle: string };

const SIN_BLOQUE_EN_EL_EDITOR: AvisoSinBloque = { titulo: "La escena no tiene bloque", detalle: "Elige uno en el panel de la escena." };

export type MaquetaProps = {
  tablero: Tablero;
  recorrido: Recorrido;
  paso: Paso;
  indice: number;
  piezas: PiezasDeLamina;
  cargas: Readonly<Record<string, CargaDeBloque>>;
  estudio: DatosDelEstudio;
  modo: ModoDeLamina;
  /** Contexto de cada pieza: el filtro de su lado, el modo lámina y lo que pasa quien monta. */
  contextoDe: (pieza: PiezaDeLamina) => ContextoDeBloque;
  /** Contexto de la ficha técnica (sin filtro). */
  contextoDeFicha: ContextoDeBloque;
  imagenes?: Readonly<Record<string, string>>;
  /** Rótulo de la categoría de un filtro, para la ficha del filtro sobre el titular. */
  rotuloDeFiltro: (f: Filtro) => string;
  /** Enunciado de cada pregunta, por nombre (de la fuente en la app). Sin él, la lámina no repite la pregunta. */
  enunciados?: Readonly<Record<string, string>>;
  /** Lo que dice el lugar de un bloque que no está (el visor: el paquete no lo trae). Sin él, el aviso del editor. */
  avisoSinBloque?: AvisoSinBloque;
};

const CARGANDO: CargaDeBloque = { estado: "cargando" };

/** El titular que se dibuja: el de la lámina o, en las de apertura, el de partida. */
export function titularDibujado(paso: Paso, tablero: Tablero, recorrido?: { nombre: string }): string {
  const propio = paso.titular.trim();
  if (propio) return propio;
  // La portada nunca queda sin titular: el título del tablero o, si tampoco lo hay, el nombre del recorrido.
  if (paso.maqueta === "portada") return tablero.identidad.titulo.trim() || (recorrido?.nombre.trim() ?? "");
  if (paso.maqueta === "cierre") return "Ficha técnica";
  if (paso.maqueta === "metodologia") return "Metodología";
  return "";
}

/**
 * El titular que la lámina dibuja cuando el campo "Titular" está vacío, o `""` si entonces no dibuja ninguno. El
 * panel lo muestra como texto de muestra del campo: así se ve que el titular a la vista es el de partida.
 */
export function titularDePartidaDe(paso: Paso, tablero: Tablero, recorrido?: { nombre: string }): string {
  return titularDibujado({ ...paso, titular: "" }, tablero, recorrido).trim();
}

/** Rótulo sobre el titular: la página del bloque que muestra la lámina. */
export function cejaDe(p: MaquetaProps): string {
  const pagina = p.piezas.a?.pagina.nombre.trim() ?? "";
  const titular = titularDibujado(p.paso, p.tablero).toLocaleLowerCase("es");
  return pagina && !titular.startsWith(pagina.toLocaleLowerCase("es")) ? pagina : "";
}

/**
 * El enunciado de la pregunta que muestra la pieza: el del título del bloque o, si no lo
 * trae, el de la fuente (una sola pregunta, o la del único ítem de una fila de cifras).
 */
export function preguntaDe(pieza: PiezaDeLamina | null, tablero: Tablero, enunciados?: Readonly<Record<string, string>>): string | null {
  if (!pieza) return null;
  const { titulo, completo } = tituloCompletoDelBloque(pieza.original, rotulosDelBloque(tablero, pieza.pagina, pieza.original));
  if (completo) return completo;
  if (esEnunciado(titulo)) return titulo;
  const items = pieza.vista.consulta?.items ?? [];
  const variables = items.length === 1 ? items[0].variables : items.length ? [] : pieza.vista.consulta?.variables ?? [];
  return variables.length === 1 ? enunciados?.[variables[0]] ?? null : null;
}

export function FichaDeFiltro({ filtro, rotulo }: { filtro: readonly Filtro[]; rotulo: (f: Filtro) => string }) {
  if (!filtro.length) return null;
  return <span className="tb-lam-filtro">{filtro.map(rotulo).join(" y ")}</span>;
}

export function Cabecera({ p, filtro = p.paso.filtro, children }: { p: MaquetaProps; filtro?: readonly Filtro[]; children?: ReactNode }) {
  const ceja = cejaDe(p);
  const titular = titularDibujado(p.paso, p.tablero);
  return (
    <header className="tb-lam-cab" data-parte="1">
      {ceja || filtro.length ? (
        <span className="tb-lam-ceja">
          {ceja ? <span className="tb-lam-ceja-txt">{ceja}</span> : null}
          <FichaDeFiltro filtro={filtro} rotulo={p.rotuloDeFiltro} />
        </span>
      ) : null}
      {titular ? <h2 className="tb-lam-titular">{titular}</h2> : null}
      {children}
    </header>
  );
}

export function Apoyo({ texto, clase = "", parte = 3 }: { texto: string; clase?: string; parte?: number }) {
  const t = texto.trim();
  return t ? <p className={`tb-lam-apoyo ${clase}`} data-parte={parte}>{t}</p> : null;
}

export function Marca() {
  return <span className="tb-lam-marca" aria-hidden="true" />;
}

/** Pie de la lámina según el patrón: estudio, fecha y número ("03 / 08"). La portada no lleva pie. */
export function Pie({ p }: { p: MaquetaProps }) {
  const patron = p.recorrido.patron;
  const total = p.recorrido.pasos.length;
  const estudio = patron.estudio ? p.tablero.identidad.titulo.trim() : "";
  const fecha = patron.fecha ? hoy() : "";
  if (!estudio && !fecha && !patron.numero) return null;
  return (
    <footer className="tb-lam-pie">
      <span className="tb-lam-pie-izq">
        {estudio ? <span className="tb-lam-pie-tit">{estudio}</span> : null}
        {fecha ? <span className="tb-lam-pie-fecha">{fecha}</span> : null}
      </span>
      {patron.numero ? (
        <span className="tb-lam-num">
          <b>{dosCifras(p.indice + 1)}</b>
          <i>{`/ ${dosCifras(total)}`}</i>
        </span>
      ) : null}
    </footer>
  );
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function hoy(): string {
  const d = new Date();
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/**
 * Lugar de un bloque real del tablero. `zoom` agranda el bloque a la escala de la lámina
 * (prototipo, `data-zoom`); `Lamina` lo reduce si el contenido no cabe (C4: nada se corta).
 * Sin pieza, el lugar dice qué falta, dentro de su caja (C3).
 */
export function Ranura({ p, pieza, clase, zoom, lado }: { p: MaquetaProps; pieza: PiezaDeLamina | null; clase: string; zoom?: number; lado?: "a" | "b" }) {
  if (!pieza) {
    const aviso = p.avisoSinBloque ?? SIN_BLOQUE_EN_EL_EDITOR;
    // Dónde se elige el bloque solo se dice en el escenario del editor: al presentar basta con el estado.
    const detalle = p.avisoSinBloque || p.modo === "escenario" ? aviso.detalle : undefined;
    return (
      <div className={`tb-lam-slot ${clase} is-vacio`} data-parte="2">
        <EstadoVacio titulo={aviso.titulo} detalle={detalle} />
      </div>
    );
  }
  const Componente = componenteDe(pieza.vista.tipo);
  const carga = cargaDeLaPieza(p.cargas[pieza.clave] ?? (pieza.clave === "corta" ? p.cargas.a : undefined) ?? CARGANDO, pieza);
  return (
    <div className={`tb-lam-slot ${clase}`} data-parte="2" data-lado={lado} data-clave={pieza.clave}>
      <div
        className="tb-lam-bloque"
        data-tipo={pieza.vista.tipo}
        data-zoom={zoom ?? undefined}
        style={zoom ? ({ "--lam-zoom": zoom } as CSSProperties) : undefined}
      >
        <Componente bloque={pieza.vista} carga={carga} contexto={p.contextoDe(pieza)} resaltado={null} />
      </div>
    </div>
  );
}

/** Lugar de la ficha técnica del estudio (cierre y metodología). */
export function RanuraDeFicha({ p, clase }: { p: MaquetaProps; clase: string }) {
  const Componente = componenteDe("ficha_tecnica");
  const bloque = {
    id: "ficha-del-estudio",
    tipo: "ficha_tecnica" as const,
    posicion: { col: 0, fila: 0, ancho: 4, alto: 6 },
    consulta: null,
    aspecto: { titulo: "Ficha técnica" },
    interaccion: {},
    animacion: {},
  };
  return (
    <div className={`tb-lam-slot ${clase}`} data-parte="1" data-clave="ficha">
      <div className="tb-lam-bloque" data-tipo="ficha_tecnica">
        <Componente bloque={bloque} carga={p.cargas.ficha ?? CARGANDO} contexto={p.contextoDeFicha} resaltado={null} />
      </div>
    </div>
  );
}
