/**
 * Datos > Mínimo de casos (prototipo, captura `22-v15-maq-datos-minimo`): qué muestra
 * el tablero publicado según los casos de una tabla o de un filtro, con ejemplos
 * reales del estudio, y por qué con un filtro activo se ocultan algunas cifras más.
 * Los umbrales son los del documento (`minimo_casos`); aquí no se editan.
 */

import { Panel } from "../../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Filter, ShieldCheck } from "../../../../vendor/lucide-react";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { ejemplosDelMinimo, type EjemploDelMinimo } from "./modeloDatos";

type Regla = { id: string; rango: string; publicado: string; ejemplo: EjemploDelMinimo | null; tono: "chica" | "media" | "grande" };

function textoDeEjemplo(e: EjemploDelMinimo | null, suprimir: number): string {
  if (!e) return "El estudio no tiene un caso así entre las categorías de sus filtros.";
  return `${e.pregunta.replace(/[.:]\s*$/, "")}: ${e.categoria}, ${e.casos === null ? `menos de ${suprimir} casos` : formatoConteoDe(e.casos, "caso")}`;
}

export function PestanaMinimo({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const { suprimir, insuficiente } = tablero.minimo_casos;
  const ej = ejemplosDelMinimo(fuente, tablero, tablero.minimo_casos);
  const reglas: Regla[] = [
    { id: "chica", rango: `Menos de ${suprimir}`, publicado: "Sin cifra", ejemplo: ej.chica, tono: "chica" },
    { id: "media", rango: `De ${suprimir} a ${insuficiente - 1}`, publicado: "Se muestran los casos, sin porcentaje", ejemplo: ej.media, tono: "media" },
    { id: "grande", rango: `${insuficiente} o más`, publicado: "Casos y porcentaje", ejemplo: ej.grande, tono: "grande" },
  ];
  const columnas: PulsoTableColumna<Regla>[] = [
    { id: "rango", encabezado: "Casos en la tabla o el filtro", ancho: 200, celda: (r) => <span className="tablero-datos-rango" data-tono={r.tono}>{r.rango}</span> },
    { id: "publicado", encabezado: "En el tablero publicado", ancho: 300, celda: (r) => r.publicado },
    { id: "ejemplo", encabezado: "Ejemplo en este estudio", ancho: 420, celda: (r) => <span className="tablero-datos-celda-larga">{textoDeEjemplo(r.ejemplo, suprimir)}</span> },
  ];
  const conFiltro = ej.grande ?? ej.media;

  return (
    <div className="tablero-datos-minimo">
      <Panel className="tablero-datos-panel" title={<span className="tablero-datos-titulo"><ShieldCheck size={16} aria-hidden="true" />Reglas</span>}>
        <PulsoTable columnas={columnas} filas={reglas} idDeFila={(r) => r.id} ariaLabel="Reglas del mínimo de casos" altoMaximo={100000} />
        <p className="tablero-datos-nota">
          {`Una opción con 1 a ${suprimir - 1} casos dice "Menos de ${suprimir} casos" con cualquier base; una opción con 0 casos se muestra como 0.`}
        </p>
      </Panel>
      <Panel className="tablero-datos-panel" title={<span className="tablero-datos-titulo"><Filter size={16} aria-hidden="true" />Con un filtro activo</span>}>
        <p className="tablero-datos-parrafo">
          {"Con un filtro se ocultan algunas cifras más. Si en una pregunta quedara una sola opción sin cifra, se podría calcular restando de la base las que sí se muestran; por eso se oculta también otra opción de esa pregunta."}
        </p>
        {conFiltro ? (
          <p className="tablero-datos-parrafo">
            {`Ejemplo en este estudio: con el filtro ${conFiltro.pregunta.replace(/[.:]\s*$/, "")}: ${conFiltro.categoria} (${conFiltro.casos === null ? "pocos casos" : formatoConteoDe(conFiltro.casos, "caso")}), una pregunta en la que una sola opción tenga menos de ${suprimir} casos muestra además otra opción sin cifra.`}
          </p>
        ) : null}
        <p className="tablero-datos-parrafo">
          {"Lo mismo vale para las agrupaciones: un grupo no se muestra si con su cifra se pudiera deducir una opción oculta."}
        </p>
      </Panel>
    </div>
  );
}
