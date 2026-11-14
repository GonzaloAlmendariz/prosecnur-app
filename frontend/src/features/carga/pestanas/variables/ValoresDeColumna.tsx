import { useId } from "react";
import { Inbox } from "../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { useCodigosObservados } from "../../useCodigosObservados";
import { textoDeValor, textoDelResto, valoresDeColumna } from "./valoresDeColumnaModel";

/**
 * Los valores de la columna elegida (C-13 de la segunda pasada), en su ficha:
 * los más frecuentes con su conteo y porcentaje sobre los casos con dato. Los
 * lee `GET /api/carga/codigos-observados` para esta base, sin ponderar.
 */
export function ValoresDeColumna({ base, columna }: { base: string; columna: string }) {
  const lectura = useCodigosObservados(base, columna);
  const valores = lectura.tipo === "listo" ? valoresDeColumna(lectura.datos) : null;
  const mayor = valores?.tipo === "lista" ? Math.max(...valores.filas.map((v) => v.n)) : 0;
  const resto = valores?.tipo === "lista" ? textoDelResto(valores.resto, valores.truncado) : null;
  const titulo = useId();

  return (
    <section className="pulso-variables-valores" aria-labelledby={titulo} aria-busy={lectura.tipo === "cargando" || undefined}>
      <h4 id={titulo} className="pulso-variables-h">Valores más frecuentes</h4>
      {lectura.tipo === "inactivo" || lectura.tipo === "cargando" ? (
        <LoadingBlock variant="inline" label={`Leyendo los valores de ${columna}`} />
      ) : lectura.tipo === "error" ? (
        // C5 categoría 3: el motor no respondió; el mensaje dice la causa.
        <ErrorBlock label={`No se pudieron leer los valores de ${columna}`} detail={lectura.mensaje} />
      ) : !valores || valores.tipo === "sin-valores" ? (
        <EstadoVacio icono={<Inbox size={15} />} titulo="Sin valores con datos" />
      ) : valores.tipo === "no-listable" ? (
        <p className="pulso-variables-nota" role="status">{valores.aviso}</p>
      ) : (
        <>
          <ul className="pulso-variables-valores-lista">
            {valores.filas.map((v) => (
              <li key={v.codigo}>
                <code title={v.codigo}>{v.codigo}</code>
                <span className="pulso-variables-valores-etiqueta">{v.etiqueta && v.etiqueta !== v.codigo ? v.etiqueta : ""}</span>
                <em>{textoDeValor(v)}</em>
                <span className="pulso-variables-barra" aria-hidden="true"><i style={{ inlineSize: `${mayor > 0 ? (v.n / mayor) * 100 : 0}%` }} /></span>
              </li>
            ))}
          </ul>
          {resto ? <p className="pulso-variables-nota">{resto}</p> : null}
        </>
      )}
    </section>
  );
}
