// Barra del mosaico de Láminas (antes la pestaña Informe; F6.3, I3 e I7 del rediseño; GI3, 19-12): "Lista | Mosaico", el
// resumen clicable por estado, los capítulos y el estado de "Otros" con enlace a su regla (`EnlaceOtros`; R7: el interruptor pasó a Reglas). Las acciones sobre la selección (inventario A0 C31) viven en
// la barra flotante `BarraSeleccion`. Cómo elegir con el ratón y el teclado va en Atajos (G8), no en la barra.

import { EnlaceOtros } from "./EnlaceOtros";
import { ResumenInforme } from "./ResumenInforme";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { SelectorVistaEstructura } from "../laminas/SelectorVistaEstructura";
import type { FiltroInforme } from "./estadoTarjetas";
import type { CoberturaInforme } from "./modeloVistaGeneral";
import type { TamanoTarjeta } from "./vistaGeneralStore";

const TAMANOS: readonly { clave: TamanoTarjeta; rotulo: string }[] = [
  { clave: "grande", rotulo: "Grande" },
  { clave: "medio", rotulo: "Medio" },
  { clave: "chico", rotulo: "Chico" },
];


type Props = {
  cobertura: CoberturaInforme;
  conteos: Record<FiltroInforme, number>;
  filtro: FiltroInforme;
  onFiltro: (f: FiltroInforme) => void;
  /** Lo pasa VistaGeneral; desde G8 la barra no cambia con la selección (las acciones van en BarraSeleccion). */
  seleccionadas: number;
  tamano: TamanoTarjeta;
  onTamano: (t: TamanoTarjeta) => void;
};

export function BarraVistaGeneral({ cobertura, conteos, filtro, onFiltro, tamano, onTamano }: Props) {
  return (
    <header className="pulso-f6-vg-barra">
      <div className="pulso-f6-vg-cobertura" aria-label="Cobertura del informe"
        data-qa-geometry-group="graficos/f6-vg-cobertura" data-qa-geometry-contract="intrinsic">
        {/* GI3: la misma estructura en lista o en mosaico, arriba a la izquierda como en la lista. Las páginas del Word ya
            no se ven aquí: el Word tiene su propia vista previa. */}
        <SelectorVistaEstructura />
        {/* I3: el resumen clicable reemplaza los conteos de láminas, con gráfico e incompletas. */}
        <ResumenInforme conteos={conteos} filtro={filtro} onFiltro={onFiltro} />
        <span className="pulso-f6-vg-dato" data-qa-geometry-member><strong>{cobertura.capitulos}</strong> {cobertura.capitulos === 1 ? "capítulo" : "capítulos"}</span>
        <EnlaceOtros />
      </div>
      <span className="pulso-f6-col-sp" />
      {/* I10: el tamaño de las tarjetas; la maqueta escala sola (cqw) y las filas de un capítulo se llenan solas. */}
      <RadioSegmentado etiqueta="Tamaño de las tarjetas" opciones={TAMANOS} valor={tamano} onCambiar={onTamano} />
    </header>
  );
}
