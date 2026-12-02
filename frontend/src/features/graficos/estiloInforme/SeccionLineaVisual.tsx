// C52: líneas visuales completas (ACNUR, institucional…) aplicables al informe. ID3 (2026-10-15): la lista es la
// biblioteca de Identidad (`BibliotecaLineas`: del recetario y propias); aquí van la sección, la procedencia y «Quitar».

import { useId } from "react";
import { BibliotecaLineas } from "../estilo/BibliotecaLineas";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import { useLineasPropias } from "../estilo/lineasPropiasStore";
import { usePptStyleProfiles } from "../usePptStyleProfiles";
import { SelloProcedencia } from "../estilo/SelloProcedencia";
import { CabeceraSeccion } from "./CabeceraSeccion";
// D3: la sección vive ahora en Identidad, que no carga la hoja de Reglas: trae la suya.
import "./estiloInforme.css";
import { lineaVisualAplicada } from "./modeloEstiloInforme";
import { usePlanStore } from "../store";
import { PulsoButton } from "../../../components/PulsoButton";
import { X } from "../../../vendor/lucide-react";

export function SeccionLineaVisual({ aplicada }: { aplicada: string | null }) {
  const tituloId = useId();
  const { profiles } = usePptStyleProfiles();
  const propias = useLineasPropias((s) => s.lineas);
  const quitar = usePlanStore((s) => s.quitarPptStyleProfile);
  // L4: la línea aplicada se reconoce por el `profile_id` que su perfil escribe en `scope_rules.global`.
  // Si la línea aplicada ya no existe (una propia borrada), quitar sólo suelta su marca: sus valores se quedan (D7).
  const perfilAplicado = aplicada ? [...profiles, ...propias].find((p) => lineaVisualAplicada(p.scope_rules ?? {}) === aplicada)
    ?? ({ name: aplicada, titulo_humano: "el estilo", descripcion: "", icono_ui: "", preview_colors: [], presets: {}, scope_rules: { global: { profile_id: aplicada } } } satisfies PptStyleProfileMeta) : null;
  return (
    <section className="pulso-f6-informe-seccion" aria-labelledby={tituloId} data-qa-geometry-member data-seccion="linea-visual">
      <CabeceraSeccion
        id={tituloId}
        titulo="Estilo"
        modificado={false}
        extra={<>
          <SelloProcedencia procedencia={aplicada ? "propio" : "recetario"} />
          {perfilAplicado ? (
            <PulsoButton variant="ghost" size="sm" onClick={() => quitar(perfilAplicado)} aria-label={`Quitar el estilo ${perfilAplicado.titulo_humano}`} title="Retira los colores y las bases que trajo el estilo; los cambios posteriores se conservan">
              <X size={14} aria-hidden="true" />
              Quitar estilo
            </PulsoButton>
          ) : null}
        </>}
      />
      <BibliotecaLineas />
    </section>
  );
}
