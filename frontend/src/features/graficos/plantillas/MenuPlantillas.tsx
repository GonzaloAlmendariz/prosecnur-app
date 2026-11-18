// Menú de la pestaña Plantillas (G5, hallazgo 15): el catálogo en la columna de partes del kit (`ListaPartes`, la de
// Word e Identidad) y, debajo, las plantillas guardadas en el proyecto en su propio bloque. Las guardadas no van en la
// lista de partes porque allí las flechas eligen la fila enfocada, y reusar una guardada reescribe la selección.

import { Trash2 } from "../../../vendor/lucide-react";
import { ListaPartes, type GrupoDePartes } from "../../../components/ListaPartes";
import { PulsoButton } from "../../../components/PulsoButton";
import { PLANTILLAS_INFORME, ROTULO_GRUPO, plantillaPorId, type GrupoPlantilla, type PlantillaInforme } from "./catalogoPlantillas";
import { conteo, type PlantillaGuardada } from "./modeloPlantillas";
import { nombreDeEstilo } from "./identidadDePlantilla";

/** El detalle de cada plantilla en el menú: el estilo, o lo que le falta para poder usarse. */
export function detalleDePlantilla(p: PlantillaInforme, disponible: boolean, motivo: string): string {
  if (!disponible) return motivo;
  if (p.enBlanco) return "Portada e índice";
  const estilo = `Estilo ${nombreDeEstilo(typeof p.config.profile_id === "string" ? p.config.profile_id : "")}`;
  return p.config.include_coverage_maps === true ? `${estilo}, con mapas` : estilo;
}

export function MenuPlantillas({ actual, hayTerritorio, motivoSinTerritorio, guardadas, onElegir, onReusar, onBorrar }: {
  actual: string;
  hayTerritorio: boolean;
  motivoSinTerritorio: string;
  guardadas: readonly PlantillaGuardada[];
  onElegir: (p: PlantillaInforme) => void;
  onReusar: (g: PlantillaGuardada) => void;
  onBorrar: (g: PlantillaGuardada) => void;
}) {
  const orden: GrupoPlantilla[] = Array.from(new Set(PLANTILLAS_INFORME.map((p) => p.grupo)));
  const grupos: GrupoDePartes<string>[] = orden.map((g) => ({
    id: g,
    titulo: ROTULO_GRUPO[g],
    partes: PLANTILLAS_INFORME.filter((p) => p.grupo === g).map((p) => {
      const disponible = !(p.requiereTerritorio && !hayTerritorio);
      return { clave: p.id, rotulo: p.nombre, detalle: detalleDePlantilla(p, disponible, motivoSinTerritorio) };
    }),
  }));
  const elegir = (clave: string) => {
    const p = plantillaPorId(clave);
    if (p) onElegir(p);
  };
  return (
    <nav className="pulso-plantillas-menu" aria-label="Plantillas de informe" data-qa-geometry-member>
      <ListaPartes etiqueta="Plantillas de informe" grupos={grupos} actual={actual} onElegir={elegir} prefijoId="plantillas-menu" detalleLineas={2} />
      <section className="pulso-plantillas-guardadas" aria-labelledby="plantillas-guardadas-titulo">
        <h3 id="plantillas-guardadas-titulo">Guardadas en este proyecto</h3>
        {guardadas.length === 0 ? (
          <p className="pulso-plantillas-sin-guardadas">Ninguna todavía.</p>
        ) : (
          <ul>
            {guardadas.map((g) => (
              <li key={g.id} className="pulso-plantillas-guardada">
                <button type="button" className="pulso-plantillas-guardada-usar" onClick={() => onReusar(g)}>
                  <strong>{g.nombre}</strong>
                  <small>{plantillaPorId(g.base)?.nombre ?? "Plantilla"}, {conteo(g.exclusiones.length, "pregunta fuera", "preguntas fuera")}</small>
                </button>
                <PulsoButton variant="icon" size="sm" aria-label={`Borrar la plantilla ${g.nombre}`} title="Borrar" onClick={() => onBorrar(g)}>
                  <Trash2 size={14} aria-hidden="true" />
                </PulsoButton>
              </li>
            ))}
          </ul>
        )}
      </section>
    </nav>
  );
}
