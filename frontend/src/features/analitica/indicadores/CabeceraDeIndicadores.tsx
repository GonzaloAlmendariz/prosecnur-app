// La cabecera de Analítica › Indicadores (prototipo, `cabezaInd`): antetítulo,
// título, el estado de las cifras, cuántos indicadores, cuántas dimensiones
// (con el nombre del nivel del estudio) y cuántos tienen meta o semáforo; a la
// derecha, las vistas Catálogo, Matriz y Análisis, el asistente anterior y
// "Nuevo indicador".

import type { DimensionDeIndicadores, Indicador } from "../../../api/indicadores";
import { CabeceraDePestana, type EstadoDePestana } from "../../../components/procesamiento/CabeceraDePestana";
import type { CifraDePestana } from "../../../components/procesamiento/CifrasDePestana";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Gauge, Layers, List, Plus, ScatterChart, Table } from "../../../vendor/lucide-react";
import { nivelDelEstudio, pluralDeNivel, type VistaDeIndicadores } from "./modeloDeIndicadores";
import { SegmentadoDeIndicadores, type OpcionSegmentada } from "./SegmentadoDeIndicadores";

const VISTAS: readonly OpcionSegmentada<VistaDeIndicadores>[] = [
  { valor: "catalogo", rotulo: "Catálogo", icono: List },
  { valor: "matriz", rotulo: "Matriz", icono: Table },
  { valor: "analisis", rotulo: "Análisis", icono: ScatterChart },
];

export function cifrasDeIndicadores(dims: readonly DimensionDeIndicadores[], inds: readonly Indicador[]): CifraDePestana[] {
  const nivel = nivelDelEstudio(dims).toLocaleLowerCase("es-PE");
  const raiz = dims.filter((d) => !d.padre).length;
  const conLectura = inds.filter((i) => i.lectura !== null).length;
  return [
    { clave: "indicadores", valor: formatoConteo(inds.length), rotulo: inds.length === 1 ? "indicador" : "indicadores", rango: 1 },
    { clave: "dimensiones", valor: formatoConteo(raiz), rotulo: raiz === 1 ? nivel : pluralDeNivel(nivel), rango: 2 },
    { clave: "lectura", valor: formatoConteo(conLectura), rotulo: "con meta o semáforo", rango: 3 },
  ];
}

export function CabeceraDeIndicadores({ cifras, estado, vista, onVista, onAsistente, onNuevo }: {
  cifras: CifraDePestana[];
  estado: EstadoDePestana | null;
  vista: VistaDeIndicadores;
  onVista: (vista: VistaDeIndicadores) => void;
  onAsistente: () => void;
  /** Abre la galería de tipos; sin ella no hay botón (la base no se leyó). */
  onNuevo?: () => void;
}) {
  return (
    <CabeceraDePestana
      seccion="Analítica"
      titulo="Indicadores"
      icono={Gauge}
      estado={estado}
      cifras={cifras}
      ariaCifras="Cifras de los indicadores"
      className="ind-cabecera-pestana"
      acciones={(
        <>
          <SegmentadoDeIndicadores etiqueta="Vista" valor={vista} opciones={VISTAS} onCambio={onVista} className="ind-segmentado--vista" />
          {/* En una cabecera angosta el asistente queda en su ícono: su nombre sigue en aria-label y en el globo. */}
          <PulsoButton
            variant="secondary"
            className="ind-boton-asistente"
            onClick={onAsistente}
            aria-label="Asistente anterior"
            title="El asistente de Dimensiones, hasta que el creador de indicadores lo reemplace"
          >
            <Layers size={14} aria-hidden="true" />
            <span className="ind-rotulo-colapsable">Asistente anterior</span>
          </PulsoButton>
          {onNuevo ? (
            <PulsoButton variant="primary" onClick={onNuevo}>
              <Plus size={14} aria-hidden="true" />
              Nuevo indicador
            </PulsoButton>
          ) : null}
        </>
      )}
    />
  );
}
