// La cabecera de Ponderación (prototipo, `tabHeading` de Analítica ›
// Ponderación): antetítulo "Analítica", título, estado, las cifras de lo
// declarado y, como acción principal, el interruptor que pone los pesos en las
// tablas. Es la cabecera común del kit; aquí solo se le da su contenido.
//
// El interruptor es el único control que activa la ponderación. Su rótulo largo
// dice dónde se usan los pesos; con la cabecera angosta (1024 de ventana) queda
// el corto, "Usar pesos", siempre a la vista (H21 de la segunda pasada).

import type { PonderPreview } from "../../../api/analitica";
import { CabeceraDePestana } from "../../../components/procesamiento/CabeceraDePestana";
import { PROCESAMIENTO_PESTANAS } from "../../../lib/navegacion/catalogos/procesamiento";
import { Switch } from "../../../components/Switch";
import type { PonderacionConfig } from "../store";
import { CIFRAS_PENDIENTES_DE_LA_CABECERA, cifrasDeLaCabecera, estadoDePonderacion } from "./estadoYCifrasDeCabecera";
import type { LecturaDelEfecto } from "./calculoDePonderacion";

export const ROTULO_USAR_PESOS = "Usar pesos en frecuencias, cruces y dimensiones";

export function CabeceraDePonderacion({ pond, lectura, preview, onAlternar }: {
  pond: PonderacionConfig;
  lectura: LecturaDelEfecto;
  preview: PonderPreview | null;
  onAlternar: () => void;
}) {
  const meta = PROCESAMIENTO_PESTANAS.analitica.find((p) => p.key === "ponderacion") ?? PROCESAMIENTO_PESTANAS.analitica[0];
  return (
    <CabeceraDePestana
      seccion="Analítica"
      titulo={meta.label}
      icono={meta.icon}
      estado={estadoDePonderacion(pond, lectura)}
      cifras={cifrasDeLaCabecera(pond, preview)}
      ariaCifras="Cifras de la ponderación"
      cifrasPendientes={CIFRAS_PENDIENTES_DE_LA_CABECERA}
      className="pond-cabecera"
      acciones={(
        <label className="analitica-interruptor-linea pond-usar-pesos" title="Queda declarado en la ficha técnica.">
          <Switch
            checked={pond.enabled}
            onToggle={onAlternar}
            ariaLabel={ROTULO_USAR_PESOS}
            className="analitica-interruptor pulso-switch--sm"
          />
          <span className="analitica-control-title pond-usar-pesos-largo" aria-hidden="true">{ROTULO_USAR_PESOS}</span>
          <span className="analitica-control-title pond-usar-pesos-corto" aria-hidden="true">Usar pesos</span>
        </label>
      )}
    />
  );
}
