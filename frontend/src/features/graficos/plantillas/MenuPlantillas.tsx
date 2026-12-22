// Menú de la pestaña Plantillas (G5, hallazgo 15; revamp del formato, escena 1): cada plantilla es una fila que es el
// botón entero, con la portada de su formato dibujada por LaminaDeFormato y su formato en el detalle. Debajo, las
// plantillas guardadas en el proyecto en su propio bloque: reusar una reescribe la selección.

import { Trash2 } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { AccionPrincipal, TarjetaAccionable } from "../../../components/TarjetaAccionable";
import { LaminaDeFormato } from "../formato/LaminaDeFormato";
import type { AparienciaFormato } from "../formato/modeloFormato";
import { PLANTILLAS_INFORME, ROTULO_GRUPO, plantillaPorId, type GrupoPlantilla, type PlantillaInforme } from "./catalogoPlantillas";
import { conteo, type PlantillaGuardada } from "./modeloPlantillas";
import { nombreDeEstilo } from "./identidadDePlantilla";

/** El detalle de cada plantilla en el menú: el formato, o lo que le falta para poder usarse. */
/** Causa corta de una plantilla territorial sin Hojas de ruta ni Monitoreo territorial; el motivo del motor va en el title. */
export const SIN_TERRITORIO = "Sin datos territoriales";

export function detalleDePlantilla(p: PlantillaInforme, disponible: boolean, motivo: string): string {
  if (!disponible) return motivo;
  if (p.enBlanco) return "Portada e índice";
  const formato = `Formato ${nombreDeEstilo(typeof p.config.profile_id === "string" ? p.config.profile_id : "")}`;
  return p.config.include_coverage_maps === true ? `${formato}, con mapas` : formato;
}

export function MenuPlantillas({ actual, hayTerritorio, motivoSinTerritorio, guardadas, formatoDe, onElegir, onReusar, onBorrar }: {
  actual: string;
  hayTerritorio: boolean;
  motivoSinTerritorio: string;
  guardadas: readonly PlantillaGuardada[];
  /** El formato con que sale cada plantilla (su portada va en la miniatura). */
  formatoDe: (p: PlantillaInforme) => AparienciaFormato;
  onElegir: (p: PlantillaInforme) => void;
  onReusar: (g: PlantillaGuardada) => void;
  onBorrar: (g: PlantillaGuardada) => void;
}) {
  const orden: GrupoPlantilla[] = Array.from(new Set(PLANTILLAS_INFORME.map((p) => p.grupo)));
  return (
    <nav className="pulso-plantillas-menu" aria-label="Plantillas de informe" data-qa-geometry-member>
      <div className="pulso-plantillas-menu-lista" data-qa-geometry-group="graficos/plantillas-menu" data-qa-geometry-contract="intrinsic">
        {orden.map((g) => (
          <div key={g} className="pulso-plantillas-menu-bloque" data-qa-geometry-member>
            <h3 className="pulso-plantillas-menu-titulo" id={`plantillas-menu-${g}`}>{ROTULO_GRUPO[g]}</h3>
            <ul className="pulso-plantillas-menu-grupo" aria-labelledby={`plantillas-menu-${g}`}
              data-qa-geometry-group={`graficos/plantillas-menu-${g}`} data-qa-geometry-contract="equal">
              {PLANTILLAS_INFORME.filter((p) => p.grupo === g).map((p) => {
                const disponible = !(p.requiereTerritorio && !hayTerritorio);
                const elegida = p.id === actual;
                return (
                  <TarjetaAccionable key={p.id} as="li" variante="fila" seleccionada={elegida} deshabilitada={!disponible}
                    className="pulso-plantillas-item" data-qa-geometry-member data-plantilla={p.id}>
                    <span className={`pulso-plantillas-item-mini${p.enBlanco ? " is-vacia" : ""}`}>
                      {p.enBlanco ? null : <LaminaDeFormato f={formatoDe(p)} tipo="portada" />}
                    </span>
                    <AccionPrincipal className="pulso-plantillas-item-texto" id={`plantillas-menu-${p.id}`}
                      title={detalleDePlantilla(p, disponible, motivoSinTerritorio)}
                      aria-current={elegida ? "true" : undefined} aria-disabled={disponible ? undefined : true}
                      onClick={() => { if (disponible) onElegir(p); }}>
                      <strong>{p.nombre}</strong>
                      {/* 2026-12-22: el motivo entero (cuatro líneas en naranja) va en el title; la fila dice la causa corta. */}
                      <small>{disponible ? detalleDePlantilla(p, disponible, motivoSinTerritorio) : SIN_TERRITORIO}</small>
                    </AccionPrincipal>
                  </TarjetaAccionable>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <section className="pulso-plantillas-guardadas" aria-labelledby="plantillas-guardadas-titulo">
        <h3 id="plantillas-guardadas-titulo">Guardadas en este proyecto</h3>
        {guardadas.length === 0 ? (
          <p className="pulso-plantillas-sin-guardadas">Ninguna todavía.</p>
        ) : (
          <ul>
            {guardadas.map((g) => (
              <TarjetaAccionable key={g.id} as="li" variante="fila" className="pulso-plantillas-guardada" data-qa-geometry-member
                acciones={(
                  <PulsoButton variant="icon" size="sm" aria-label={`Borrar la plantilla ${g.nombre}`} title="Borrar" onClick={() => onBorrar(g)}>
                    <Trash2 size={14} aria-hidden="true" />
                  </PulsoButton>
                )}>
                <AccionPrincipal className="pulso-plantillas-guardada-usar" onClick={() => onReusar(g)}>
                  <strong>{g.nombre}</strong>
                  <small>{plantillaPorId(g.base)?.nombre ?? "Plantilla"}, {conteo(g.exclusiones.length, "pregunta fuera", "preguntas fuera")}</small>
                </AccionPrincipal>
              </TarjetaAccionable>
            ))}
          </ul>
        )}
      </section>
    </nav>
  );
}
