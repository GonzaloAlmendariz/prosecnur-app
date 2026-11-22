/**
 * Ficha técnica: casos, tipo de estudio, trabajo de campo, universo y
 * ponderación, solo lo que el estudio declara (prototipo aprobado,
 * `bloques.js`, `ficha`; contrato E4, sección 10.1).
 *
 * El resultado llega de R con `medida: "ficha"` y el objeto `ficha`. Lo que el
 * motor manda `null` se omite: la ficha no inventa un dato. En el editor, lo
 * declarable que falta (`faltan`) se nombra al pie del cuerpo para que se
 * declare en la Ficha del estudio; la vista publicada no lo muestra. La ficha
 * describe el estudio completo: no responde a los filtros del lector, y el
 * pie lo dice siempre (el alto del bloque no cambia al filtrar).
 *
 * El nombre técnico de la base (con guion bajo o sin espacios) no se muestra.
 */

import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero } from "../modelo/formato";
import type { FichaDelEstudio } from "../modelo/tipos";
import { BloqueMarco, rotuloDeVariable, segunCarga } from "./BloqueMarco";
import { EstadoVacio } from "./estados";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-03-02" a "2 de marzo de 2026"; un texto que no es fecha se devuelve igual. */
export function fechaLarga(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const mes = MESES[Number(m[2]) - 1];
  return mes ? `${Number(m[3])} de ${mes} de ${m[1]}` : iso;
}

const TIPOS: Record<string, string> = {
  territorial: "Territorial",
  aulas: "En aulas",
  telefonico: "Telefónico",
  acreditacion: "Acreditación",
};

const FALTA: Record<string, string> = {
  tipo: "el tipo de estudio",
  campo: "el periodo de campo",
  universo: "el universo",
};

function lista(xs: readonly string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

function textoDeCampo(c: NonNullable<FichaDelEstudio["campo"]>): string | null {
  if (c.inicio && c.fin) return `Del ${fechaLarga(c.inicio)} al ${fechaLarga(c.fin)}`;
  if (c.inicio) return `Desde el ${fechaLarga(c.inicio)}`;
  if (c.fin) return `Hasta el ${fechaLarga(c.fin)}`;
  return null;
}

function textoDePonderacion(f: FichaDelEstudio): string {
  if (!f.ponderado || f.ponderacion.estado !== "aplicada") return "Sin ponderar";
  return f.ponderacion.n_efectivo !== null ? `Ponderada, tamaño efectivo ${formatoEntero(Math.round(f.ponderacion.n_efectivo))}` : "Ponderada";
}

/** Filas de la ficha: rótulo y valor, solo lo que el estudio declara. */
export function filasDeLaFicha(f: FichaDelEstudio): [string, string][] {
  const filas: [string, string][] = [];
  if (/\s/.test(f.base) && !/_/.test(f.base)) filas.push(["Base", f.base]);
  if (f.casos !== null) filas.push(["Casos", formatoCasos(f.casos)]);
  if (f.tipo) filas.push(["Tipo de estudio", TIPOS[f.tipo] ?? f.tipo]);
  const campo = f.campo ? textoDeCampo(f.campo) : null;
  if (campo) filas.push(["Trabajo de campo", campo]);
  if (f.universo?.etiqueta) {
    filas.push(["Universo", f.universo.poblacion !== null ? `${f.universo.etiqueta} (${formatoEntero(f.universo.poblacion)})` : f.universo.etiqueta]);
  }
  filas.push(["Ponderación", textoDePonderacion(f)]);
  if (f.ponderado && f.ponderacion.deff !== null) filas.push(["Efecto de diseño", formatoDecimal(f.ponderacion.deff, 2)]);
  return filas;
}

/** Lo que falta declarar en la Ficha del estudio, en una frase; `null` si está todo. */
export function textoDeLoQueFalta(faltan: readonly string[]): string | null {
  const xs = faltan.map((k) => FALTA[k]).filter((x): x is string => !!x);
  return xs.length ? `Falta declarar en la Ficha del estudio ${lista(xs)}.` : null;
}

/** Pie: la ficha es del estudio completo; con filtros activos, dice cuáles no aplica. */
export function pieDeLaFicha(contexto: ContextoDeBloque): string {
  const nombres = contexto.filtro.map((f) => rotuloDeVariable(contexto, f.variable) ?? "otra pregunta");
  if (!nombres.length) return "Estudio completo";
  return `Estudio completo, sin ${nombres.length > 1 ? "los filtros" : "el filtro"} ${lista(nombres)}`;
}

export function FichaTecnica({ bloque, carga, contexto }: BloqueProps) {
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pieDeLaFicha(contexto)}>
      {segunCarga(carga, (r) => {
        const f = r?.ficha;
        if (!f) return <EstadoVacio titulo="Ficha sin cargar" detalle="Los datos del estudio todavía no llegan a la vista." />;
        const falta = contexto.modo === "editor" ? textoDeLoQueFalta(f.faltan) : null;
        return (
          <>
            <dl className="tb-ficha-tecnica">
              {filasDeLaFicha(f).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {falta ? <p className="tb-ficha-falta">{falta}</p> : null}
          </>
        );
      })}
    </BloqueMarco>
  );
}
