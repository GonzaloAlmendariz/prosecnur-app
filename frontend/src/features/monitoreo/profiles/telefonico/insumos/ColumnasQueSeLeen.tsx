import { useEffect, useMemo, useState } from "react";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { elegirColumnaDeDato, getColumnasDeFuentes, type ColumnasDeFuente } from "../../../../../api/monitoreoMapeoColumnas";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import type { ColumnaQueSeLee } from "./fuentesModel";
import { avisoDeColumnasQueFaltan, filasDeColumnas, type FilaDeColumna } from "./columnasLeidasModel";
import "./columnasQueSeLeen.css";

/** Valor del selector que deja el dato buscándose por nombre. */
const POR_NOMBRE = "__por-nombre__";

const ROTULO_DE_ESTADO: Record<FilaDeColumna["estado"], string> = {
  encontrada: "Encontrada",
  elegida: "Elegida",
  falta: "No está en la lectura",
  "sin-leer": "Sin leer",
  declarada: "",
};

/**
 * Insumos › Fuentes › Columnas que se leen. Por cada dato del barrido y del
 * universo, la columna que se lee y si la última lectura la trajo; el
 * selector deja elegir otra de las que trajo la hoja (o volver a buscar por
 * nombre). Al elegir, el motor la aplica sobre lo ya leído y el corte se
 * recalcula sin volver a leer.
 */
export function ColumnasQueSeLeen({
  esperadas,
  lecturaClave,
  onMapeoCambiado,
}: {
  esperadas: readonly ColumnaQueSeLee[];
  /** Cambia con cada lectura (la hora del corte): vuelve a pedir lo que se encontró. */
  lecturaClave: string;
  onMapeoCambiado?: () => Promise<void> | void;
}) {
  const [fuentes, setFuentes] = useState<ColumnasDeFuente[]>([]);
  const [guardando, setGuardando] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    getColumnasDeFuentes()
      .then((lista) => { if (vivo) setFuentes(lista); })
      .catch(() => { if (vivo) setFuentes([]); });
    return () => { vivo = false; };
  }, [lecturaClave]);

  const filas = useMemo(() => filasDeColumnas(esperadas, fuentes), [esperadas, fuentes]);
  const aviso = avisoDeColumnasQueFaltan(filas);
  const elegidas = filas.filter((fila) => fila.estado === "elegida").length;
  const faltan = filas.filter((fila) => fila.estado === "falta").length;

  const elegir = async (fila: FilaDeColumna, valor: string) => {
    const columna = valor === POR_NOMBRE ? "" : valor;
    const clave = `${fila.sourceId}-${fila.dato}`;
    setGuardando(clave);
    setError("");
    try {
      setFuentes(await elegirColumnaDeDato(fila.sourceId, fila.dato.toLowerCase(), columna));
    } catch (falla) {
      setError((falla as Error).message);
      return;
    } finally {
      setGuardando("");
    }
    // El corte se recalcula aparte: la elección ya quedó guardada y la tabla no espera al tablero.
    void Promise.resolve(onMapeoCambiado?.()).catch((falla: unknown) => setError((falla as Error).message));
  };

  return (
    <section className="mon-ctl-panel mon-fuentes-columnas" aria-label="Columnas que se leen" data-qa-geometry-capacity="owned">
      <header className="mon-insumos-cabecera">
        <strong>Columnas que se leen</strong>
        <span>
          {faltan ? `${formatoConteo(faltan)} sin encontrar` : elegidas ? `${formatoConteo(elegidas)} ${elegidas === 1 ? "elegida" : "elegidas"} a mano` : "todas encontradas"}
        </span>
      </header>
      {aviso ? <NotaDelModo tono="aviso" className="mon-fuentes-mensaje">{aviso}</NotaDelModo> : null}
      {error ? <NotaDelModo tono="error" estado className="mon-fuentes-mensaje">{error}</NotaDelModo> : null}
      <div className="mon-fuentes-marco">
        <table className="mon-ctl-tabla mon-fuentes-tabla mon-columnas-tabla">
          <thead>
            <tr>
              <th scope="col">Pieza</th>
              <th scope="col">Dato</th>
              <th scope="col">Columna</th>
              <th scope="col">En la última lectura</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => {
              const clave = `${fila.sourceId}-${fila.dato}`;
              const opciones = fila.opciones.includes(fila.columna) || !fila.columna ? fila.opciones : [fila.columna, ...fila.opciones];
              return (
                <tr key={`${fila.pieza}-${fila.dato}`} className={fila.estado === "falta" ? "is-falta" : undefined}>
                  <th scope="row">{fila.pieza}</th>
                  <td>{fila.rotulo}</td>
                  <td>
                    {fila.sourceId && opciones.length ? (
                      <PulsoSelect
                        size="sm"
                        className="mon-columnas-selector"
                        ariaLabel={`Columna de ${fila.rotulo}`}
                        disabled={Boolean(guardando)}
                        value={fila.declarada ? fila.columna : POR_NOMBRE}
                        onValueChange={(valor) => void elegir(fila, valor)}
                        options={[
                          { value: POR_NOMBRE, label: fila.declarada || !fila.columna ? "Buscar por nombre" : `Por nombre (${fila.columna})`, textValue: "Buscar por nombre" },
                          ...opciones.map((columna) => ({ value: columna, label: columna })),
                        ]}
                      />
                    ) : fila.columna ? (
                      <data value={fila.columna}>{fila.columna}</data>
                    ) : fila.dondeSeDeclara ? (
                      <span className="mon-fuentes-por-nombre">en {fila.dondeSeDeclara}</span>
                    ) : (
                      <span className="mon-fuentes-por-nombre">se busca por nombre</span>
                    )}
                  </td>
                  <td>
                    {guardando === clave
                      ? <span className="mon-fuentes-por-nombre">Guardando…</span>
                      : ROTULO_DE_ESTADO[fila.estado]
                        ? <span className={`mon-columnas-estado is-${fila.estado}`}>{ROTULO_DE_ESTADO[fila.estado]}</span>
                        : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
