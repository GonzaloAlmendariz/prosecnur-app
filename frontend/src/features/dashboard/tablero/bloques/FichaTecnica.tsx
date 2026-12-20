/**
 * Ficha técnica: casos, tipo de estudio, trabajo de campo, universo, encuestas programadas, nivel de confianza,
 * los dos márgenes y la ponderación (prototipo aprobado, `bloques.js`, `ficha`; contrato E4, 10.1, y E3, 17.2).
 *
 * El resultado llega de R con `medida: "ficha"` y el objeto `ficha`. Lo que el motor manda `null` se omite: la
 * ficha no inventa un dato (`filasDeLaFicha.ts`). En el editor, lo que viaja deducido lleva la marca "deducido"
 * con su origen, y lo declarable que falta (`faltan`) se nombra al pie del cuerpo para que se declare en la
 * Ficha del estudio; la vista publicada no muestra ninguna de las dos cosas. La ficha describe el estudio
 * completo: no responde a los filtros del lector, y el pie lo dice siempre (el alto del bloque no cambia al
 * filtrar).
 *
 * Con varias bases (`ficha.bases`, el bloque con `aspecto.todas_las_bases` o la ficha del paquete), una columna
 * por base para lo que es de cada base y una sola vez lo del estudio; con más de tres, cada dato de base en una
 * línea por base (`filasConBasesEnLineas`).
 */

import { useRef, type CSSProperties } from "react";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";

import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import type { FichaDelEstudio } from "../modelo/tipos";
import { BloqueMarco, rotuloDeVariable, segunCarga } from "./BloqueMarco";
import { EstadoVacio } from "./estados";
import { fichaPorBase, filasConBasesEnLineas, filasDetalladas, origenDeducido, textoDeLinea, type CeldaDeFicha, type PiezaDeFicha } from "./filasDeLaFicha";

export { fechaLarga, filasDeLaFicha } from "./filasDeLaFicha";

const FALTA: Record<string, string> = {
  tipo: "el tipo de estudio",
  campo: "el periodo de campo",
  universo: "el universo",
};

function lista(xs: readonly string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

/** Lo que falta declarar en la Ficha del estudio, en una frase; `null` si está todo. */
export function textoDeLoQueFalta(faltan: readonly string[]): string | null {
  const xs = faltan.map((k) => FALTA[k]).filter((x): x is string => !!x);
  return xs.length ? `Falta declarar en la Ficha del estudio ${lista(xs)}.` : null;
}

/** Pie: la ficha es del estudio completo; con filtros activos, dice cuáles no aplica. */
export function pieDeLaFicha(contexto: ContextoDeBloque): string {
  if (!contexto.filtro.length) return "Estudio completo";
  // El nombre que muestra la barra de filtros: en el tablero publicado la pregunta del filtro no suele tener rótulo
  // propio y el pie decía "sin el filtro otra pregunta" (recorrido del lector, 2026-12-09).
  const nombres = contexto.filtro.map((f) => rotuloDeVariable(contexto, f.variable) ?? contexto.rotulosDeFiltros?.[f.variable] ?? null);
  if (nombres.some((n) => n === null)) return `Estudio completo, sin ${nombres.length > 1 ? "los filtros activos" : "el filtro activo"}`;
  return `Estudio completo, sin ${nombres.length > 1 ? "los filtros" : "el filtro"} de ${lista(nombres as string[])}`;
}

/** Marca sobria del editor: el dato viaja sin declarar; el `title` dice de dónde sale. */
function MarcaDeducido({ pieza }: { pieza: PiezaDeFicha }) {
  const origen = origenDeducido(pieza);
  return (
    <span className="tb-ficha-deducido" title={origen}>
      deducido
      <span className="tb-ficha-oculto">. {origen}</span>
    </span>
  );
}

function Valor({ celda, pieza, marcar }: { celda: CeldaDeFicha; pieza: PiezaDeFicha | "base"; marcar: boolean }) {
  const marca = marcar && celda.deducido && pieza !== "base" ? <MarcaDeducido pieza={pieza} /> : null;
  const [unica] = celda.lineas;
  if (celda.lineas.length === 1 && unica && !unica.detalle) {
    return (
      <>
        {unica.valor}
        {marca}
      </>
    );
  }
  // Varias líneas (un margen por componente): la cifra y debajo, más suave, a qué se refiere.
  return (
    <>
      {celda.lineas.map((l) => (
        <span key={textoDeLinea(l)} className="tb-ficha-linea">
          {l.valor}
          {l.detalle ? <span className="tb-ficha-detalle"> ({l.detalle})</span> : null}
        </span>
      ))}
      {marca}
    </>
  );
}

/** Cuerpo de la ficha: dos columnas (dato y valor) o, con varias bases, una columna por base. */
export function CuerpoDeFicha({ ficha, marcarDeducidos, clase = "tb-ficha-tecnica" }: { ficha: FichaDelEstudio; marcarDeducidos: boolean; clase?: string }) {
  const porBase = fichaPorBase(ficha);
  // En una celda de filas fijas, los datos que no caben salen enteros y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  // Fuera de una celda (la lámina de metodología) la medida no actúa.
  const lista = useRef<HTMLElement | null>(null);
  useBarrasEnLaCelda(lista, true);
  if (porBase) {
    const n = porBase.bases.length;
    return (
      <table className={`${clase} is-bases`} style={{ "--tb-ficha-bases": n } as CSSProperties}>
        <thead>
          <tr>
            <td />
            {porBase.bases.map((b) => (
              <th key={b.clave} scope="col">
                {b.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={(el) => {
          lista.current = el;
        }}>
          {porBase.filas.map((fila) => (
            <tr key={fila.pieza}>
              <th scope="row">{fila.rotulo}</th>
              {fila.alcance === "estudio" ? (
                <td colSpan={n}>
                  <Valor celda={fila.celda} pieza={fila.pieza} marcar={marcarDeducidos} />
                </td>
              ) : (
                fila.celdas.map((c, i) => (
                  <td key={porBase.bases[i]?.clave ?? i}>
                    <Valor celda={c} pieza={fila.pieza} marcar={marcarDeducidos} />
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  return (
    <dl
      ref={(el) => {
        lista.current = el;
      }}
      className={clase}
    >
      {(filasConBasesEnLineas(ficha) ?? filasDetalladas(ficha)).map((fila) => (
        <div key={fila.pieza}>
          <dt>{fila.rotulo}</dt>
          <dd>
            <Valor celda={fila} pieza={fila.pieza} marcar={marcarDeducidos} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function FichaTecnica({ bloque, carga, contexto }: BloqueProps) {
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pieDeLaFicha(contexto)}>
      {segunCarga(carga, (r) => {
        const f = r?.ficha;
        if (!f) return <EstadoVacio titulo="Ficha sin cargar" detalle="Los datos del estudio todavía no llegan a la vista." />;
        const editor = contexto.modo === "editor";
        const falta = editor ? textoDeLoQueFalta(f.faltan) : null;
        return (
          <>
            <CuerpoDeFicha ficha={f} marcarDeducidos={editor} />
            {falta ? <p className="tb-ficha-falta">{falta}</p> : null}
          </>
        );
      })}
    </BloqueMarco>
  );
}
