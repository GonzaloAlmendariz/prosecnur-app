/**
 * Piezas comunes de los puntos, la lista y las cifras por grupo: la marca de cada grupo (su forma y su color), la
 * trama de base pequeña, las notas al pie ("12 de 16 grupos", grupos sin casos, "Menos de 30 casos.") y la cifra de
 * una celda escrita como la escribe la cifra destacada (`vistaDeCelda`: porcentaje, promedio, conteo o guion).
 *
 * Lo propio del comparado: no calcula ninguna cifra.
 */

import type { CSSProperties } from "react";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import type { Celda, Resultado } from "../../modelo/tipos";
import { vistaDeCelda } from "../Cifra";
import { GuionSinCifra } from "../estados";
import { textoDeGruposSinCasos } from "../gruposSinCasos";
import { gruposDeTodos, type DatosComparados } from "./comparado";
import { escrituraDeCelda } from "./escrituraDeCelda";
import type { FormaDeGrupo } from "./puntos";

/** Trazo de cada forma, en una caja de -1.3 a 1.3 (`marcas.js` del prototipo). */
const TRAZOS: Readonly<Record<Exclude<FormaDeGrupo, "circulo" | "anillo">, string>> = {
  cuadrado: "M-0.86 -0.86H0.86V0.86H-0.86Z",
  triangulo: "M0 -1L1.08 0.8L-1.08 0.8Z",
  rombo: "M0 -1.15L1.15 0L0 1.15L-1.15 0Z",
};

/** Trama de base pequeña: una por bloque, referida por su id. */
export function DefinicionDeTrama({ id }: { id: string }) {
  return (
    <svg className="tb-cmp-defs" aria-hidden="true" focusable="false" width="0" height="0">
      <defs>
        <pattern id={id} width="0.7" height="0.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect className="tb-cmp-trama" width="0.3" height="0.7" />
        </pattern>
      </defs>
    </svg>
  );
}

/**
 * La marca de un grupo: círculo, cuadrado, triángulo, rombo o anillo, en el color del grupo (`--tb-tono` del padre).
 * Con base pequeña, la trama encima.
 */
export function MarcaDeGrupo({ forma, trama, className = "", style }: { forma: FormaDeGrupo; trama: string | null; className?: string; style?: CSSProperties }) {
  const figura = (clase: string, relleno?: string) =>
    forma === "circulo" || forma === "anillo" ? <circle className={clase} r="1" fill={relleno} /> : <path className={clase} d={TRAZOS[forma]} fill={relleno} />;
  return (
    <svg className={`tb-cmp-marca${forma === "anillo" ? " is-anillo" : ""} ${className}`} viewBox="-1.3 -1.3 2.6 2.6" aria-hidden="true" focusable="false" style={style}>
      {figura("tb-cmp-marca-fig")}
      {trama ? figura("tb-cmp-marca-trama", `url(#${trama})`) : null}
    </svg>
  );
}

/**
 * Notas al pie: "12 de 16 grupos", los grupos sin casos, la muestra de la trama y, en `extras`, las que el gráfico
 * añade (qué se compara, bases distintas, casos sin respuesta en la pregunta de comparar). Nada si no hay ninguna.
 */
export function NotasDelComparado({ datos, contexto, trama, extras = [] }: { datos: DatosComparados; contexto: ContextoDeBloque; trama: boolean; extras?: readonly (string | null)[] }) {
  const de = gruposDeTodos(datos);
  const sin = textoDeGruposSinCasos({ con: datos.grupos, sin: datos.sinCasos });
  const chicas = datos.grupos.some((g) => g.chica);
  const mas = [...(datos.notas ?? []), ...extras].filter((x, i, todas): x is string => !!x && todas.indexOf(x) === i);
  if (!de && !sin && !chicas && !mas.length) return null;
  return (
    <p className="tb-comparado-notas">
      {mas.map((x) => (
        <span key={x} className="tb-comparado-extra">{x}</span>
      ))}
      {de ? <span className="tb-comparado-de">{de}</span> : null}
      {sin ? <span>{sin}</span> : null}
      {chicas ? (
        <span className="tb-comparado-nota-chica">
          <i aria-hidden="true" className={trama ? "is-trama" : undefined} />
          {`Menos de ${contexto.minimo.insuficiente} casos.`}
        </span>
      ) : null}
    </p>
  );
}

/**
 * La cifra de una celda: la publicada como la escribe la cifra destacada (porcentaje, promedio o conteo) y, si no se
 * publica, como la escriben todas las formas del comparado (`escrituraDeCelda`): sus casos con base insuficiente o el
 * guion. `texto`: lo que va a la vista (`null`, el guion); `lector`: lo que lee el lector de pantalla, nunca vacío;
 * `causa`: por qué no hay cifra, para el `title`.
 */
export function textoDeCifra(c: Celda | undefined, r: Resultado, decimales: number, contexto: ContextoDeBloque): { texto: string | null; publicada: boolean; causa: string | null; lector: string } {
  const v = vistaDeCelda(c, r, decimales, contexto);
  if (v.tipo === "cifra") return { texto: v.texto, publicada: true, causa: null, lector: v.texto };
  const e = escrituraDeCelda(c, r, contexto.minimo, String);
  return { texto: e.visible, publicada: false, causa: v.tipo === "sin" ? v.causa : e.causa, lector: e.lector };
}

/** La cifra escrita o, si no se publica, el guion a la vista y `lector` para el lector de pantalla. */
export function Cifra({ texto, lector }: { texto: string | null; lector?: string | null }) {
  if (texto !== null) return <>{texto}</>;
  return (
    <>
      <GuionSinCifra />
      {lector ? <span className="tb-solo-lector">{lector}</span> : null}
    </>
  );
}
