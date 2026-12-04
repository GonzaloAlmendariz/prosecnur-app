// "Tiene la forma": la forma se arma por partes, una por línea dentro de la condición, con un ejemplo que se acepta
// (port de `partes()` y `ejemploFmt()` del prototipo). Sin galería de formatos hechos (brújula).
import { X } from "../../../../../vendor/lucide-react";
import type { ClaseParte, Nodo, ParteFormato, Ruta } from "../tipos";
import { useLienzo } from "./contexto";
import { Cifra, TextoLibre } from "./Controles";
import { Lista } from "./Desplegable";
import { CANTIDAD, OPCIONES_CLASE, type Opcion } from "./opciones";

const BASE: Record<string, string> = {
  dig: "87654321098765", dig19: "12345678912345", mayus: "ABCDEFGHJKLMN", minus: "abcdefghjklmn",
  letra: "Abcdefghjklmn", espacio: "Ana María Luz",
};

// Con una sola unidad la clase concuerda en singular: "exactamente 1 dígito", "al menos 1 letra". Mismo criterio que
// la lectura en llano (modelo/lectura.ts).
const SINGULAR: Partial<Record<ClaseParte, string>> = {
  dig: "dígito", dig19: "dígito del 1 al 9", mayus: "letra mayúscula", minus: "letra minúscula", letra: "letra",
  espacio: "letra o espacio",
};
const OPCIONES_CLASE_UNA: Opcion[] = OPCIONES_CLASE.map((o) => ({ ...o, rotulo: SINGULAR[o.valor as ClaseParte] ?? o.rotulo }));

/** Opciones de clase de una parte, en singular cuando la cantidad es exactamente una. */
export function opcionesDeClase(p: ParteFormato): Opcion[] {
  return p.q !== "entre" && p.n === 1 ? OPCIONES_CLASE_UNA : OPCIONES_CLASE;
}

/** Un ejemplo que se acepta, por tramos (uno por parte). */
export function ejemploFormato(partes: ParteFormato[]): string[] {
  return partes
    .map((p) => (p.cl === "fijo" ? p.t ?? "" : p.cl === "correo" ? "ana@correo.pe" : (BASE[p.cl] ?? "").repeat(3).slice(0, Math.max(1, p.n))))
    .filter((t) => t !== "");
}

export function Partes({ nodo, ruta }: { nodo: Nodo; ruta: Ruta }) {
  const L = useLienzo();
  const partes = nodo.partes ?? [];
  return (
    <span className="partes" role="group" aria-label="Partes de la forma, en orden">
      {partes.map((p, i) => {
        const rp = [...ruta, "partes", i];
        return (
          <span className="parte" key={i}>
            {i > 0 && <span className="partes__luego">luego</span>}
            {p.cl === "fijo" ? (
              <>
                <span>el texto</span>
                <TextoLibre ruta={[...rp, "t"]} valor={p.t ?? ""} etiqueta={`Texto fijo de la parte ${i + 1}`} clase="txt parte__txt" />
              </>
            ) : p.cl !== "correo" ? (
              <>
                <Lista ruta={rp} campo="q" opciones={CANTIDAD} valor={p.q ?? "exacto"} etiqueta={`Cantidad de la parte ${i + 1}`} />
                <Cifra ruta={[...rp, "n"]} valor={p.n} etiqueta={`Cantidad de la parte ${i + 1}`} min={1} max={99} />
                {p.q === "entre" && (
                  <>
                    <span>a</span>
                    <Cifra ruta={[...rp, "m"]} valor={p.m ?? Math.max(p.n, 2)} etiqueta={`Máximo de la parte ${i + 1}`} min={1} max={99} />
                  </>
                )}
              </>
            ) : null}
            <Lista ruta={rp} campo="cl" opciones={opcionesDeClase(p)} valor={p.cl} etiqueta={`Tipo de la parte ${i + 1}`} />
            {partes.length > 1 && (
              <button type="button" className="parte__x" aria-label={`Quitar la parte ${i + 1}`} onClick={() => L.acciones.quitarFila(ruta, "partes", i)}>
                <X aria-hidden="true" />
              </button>
            )}
          </span>
        );
      })}
      <button type="button" className="pz__mas" onClick={() => L.acciones.agregarFila(ruta, "partes", { n: 1, cl: "dig" })}>+ parte</button>
    </span>
  );
}

export function NotaEjemplo({ partes }: { partes: ParteFormato[] }) {
  const ej = ejemploFormato(partes);
  return (
    <span className="pz__nota">
      <span>Ejemplo que se acepta</span>
      {ej.length > 0 && (
        <span className="ejemplo" aria-label={`Ejemplo: ${ej.join("")}`}>
          {ej.map((t, i) => <span key={i} className={`ejemplo__tramo tono-${i % 4}`}>{t}</span>)}
        </span>
      )}
    </span>
  );
}
