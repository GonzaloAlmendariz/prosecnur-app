import { Termino } from "../../../../../components/Termino";
import { CheckCircle2 } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { CasoQueNoCuenta } from "./noCuentanModel";
import { Fecha } from "../../../../../components/Fecha";
import { SIN_CIFRA } from "../../../../../lib/formatoNumero";

/** Control › Bandeja › No cuentan: los formularios que el motor deja fuera del avance, con su motivo. */
export function TablaNoCuentan({ casos }: { casos: readonly CasoQueNoCuenta[] }) {
  if (!casos.length) return <EstadoVacio tamano="normal" className="mon-ban-sin-filas" icono={<CheckCircle2 size={18} />} titulo="Todos cuentan" descripcion="Todos los formularios recibidos cuentan para el avance." />;
  return (
    <table className="mon-ban-tabla">
      <thead>
        <tr>
          <th scope="col">Caso</th>
          <th scope="col" className="is-dia">Día</th>
          <th scope="col" className="is-distrito">Distrito</th>
          <th scope="col"><Termino>UMP</Termino></th>
          <th scope="col">Encuestador</th>
          <th scope="col">Motivo</th>
        </tr>
      </thead>
      <tbody>
        {casos.map((caso) => (
          <tr key={caso.id}>
            <th scope="row" title={caso.responseId || undefined}>{caso.etiqueta}</th>
            <td className="is-dia"><Fecha valor={caso.fechaIso}>{caso.dia ? `${caso.dia}${caso.hora ? `, ${caso.hora}` : ""}` : SIN_CIFRA}</Fecha></td>
            <td className="is-distrito">{caso.distrito || "—"}</td>
            <td>{caso.ump || "—"}</td>
            <td>{caso.aplicador}</td>
            <td>{caso.rotuloDeMotivo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
