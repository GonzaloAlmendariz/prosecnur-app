/**
 * Galería de maquetas (prototipo aprobado, `recorridos.js`, `abrirGaleria`; capturas
 * `22-v14-rec-maquetas`, `22-v17-rec-galeria`): las trece maquetas por grupo, cada una
 * dibujada con los bloques reales del tablero, tal como quedaría la lámina. Cambia la
 * maqueta de la lámina elegida o agrega una lámina nueva después de ella. Se abre con
 * `?panel=maquetas` (`usePanelDireccionable`).
 *
 * Una maqueta que pide una clase de bloque que el tablero no tiene se ofrece apagada,
 * con su causa.
 */

import { useMemo } from "react";

import { Dialog } from "../../../../components/Dialog";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { LayoutTemplate } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { bloquesParaFuente, GRUPOS_DE_MAQUETA, MAQUETAS_DE_LAMINA } from "../modelo/maquetas";
import { MAQUETAS, type Maqueta, type Paso, type Recorrido } from "../modelo/tipos";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { completarPaso, textoDePartida, titularDePartida } from "./laminasDePartida";
import { LaminaConCifras } from "./LaminaConCifras";

export type GaleriaMaquetasProps = {
  recorrido: Recorrido;
  paso: Paso;
  indice: number;
  abierta: boolean;
  alCerrar: () => void;
  /** Elegir aplica la maqueta y cierra la galería (una sola escritura de la dirección). */
  alElegir: (maqueta: Maqueta, modo: "cambiar" | "nueva") => void;
};

const CAUSA: Record<string, string> = {
  cifra: "El tablero no tiene cifras",
  cifras: "El tablero no tiene una fila de cifras",
  grafico: "El tablero no tiene gráficos",
  mapa: "El tablero no tiene mapas",
  hallazgo: "El tablero no tiene hallazgos ni cifras",
};

export function GaleriaMaquetas({ recorrido, paso, indice, abierta, alCerrar, alElegir }: GaleriaMaquetasProps) {
  const modo = useRecorridosStore((s) => s.modoGaleria);
  const c = useContextoDeRecorridos();
  const vistas = useMemo(() => {
    if (!abierta) return null;
    const out = {} as Record<Maqueta, Paso>;
    for (const m of MAQUETAS) {
      const base: Paso = { ...paso, maqueta: m, titular: "", comparar: m === "comparacion" ? paso.comparar : null, filtro_a: [], filtro_b: [] };
      const completo = completarPaso(c.tablero, base, c.datos);
      out[m] = m === "texto" ? { ...completo, ...textoDePartida(recorrido, paso.id) } : { ...completo, titular: titularDePartida(c.tablero, completo, c.datos) };
    }
    return out;
  }, [abierta, paso, recorrido, c.tablero, c.datos]);

  return (
    <Dialog
      open={abierta}
      onOpenChange={(a) => {
        if (!a) alCerrar();
      }}
      size="lg"
      alto="fijo"
      icon={<LayoutTemplate size={18} aria-hidden="true" />}
      title="Maqueta"
      subtitle={modo === "nueva" ? `Lámina nueva después de la ${indice + 1}` : `Lámina ${indice + 1}`}
      closeLabel="Cerrar maquetas"
    >
      {vistas ? (
        <div className="tablero-rec-galeria">
          {GRUPOS_DE_MAQUETA.map(([grupo, rotulo]) => {
            const del = MAQUETAS.filter((m) => MAQUETAS_DE_LAMINA[m].grupo === grupo);
            return (
              <section key={grupo} className="tablero-rec-galeria-grupo" aria-label={rotulo}>
                <h3>{rotulo}</h3>
                <ul data-qa-geometry-group={`tablero/maquetas-${grupo}`} data-qa-geometry-contract="equal">
                  {del.map((m) => {
                    const fuente = MAQUETAS_DE_LAMINA[m].fuente;
                    const sinImagen = m === "imagen" && !c.tablero.identidad.logos.length;
                    const sinBloque = (fuente !== null && bloquesParaFuente(c.tablero, fuente).length === 0) || sinImagen;
                    const actual = modo === "cambiar" && m === paso.maqueta;
                    return (
                      <TarjetaAccionable key={m} as="li" className="tablero-rec-galeria-item" seleccionada={actual} deshabilitada={sinBloque} data-qa-geometry-member>
                        <span className="tablero-rec-galeria-mini" aria-hidden="true">
                          <LaminaConCifras recorrido={recorrido} paso={vistas[m]} indice={indice} modo="mini" />
                        </span>
                        <span className="tablero-rec-galeria-pie">
                          <AccionPrincipal
                            onClick={() => alElegir(m, modo)}
                            disabled={sinBloque}
                            aria-pressed={actual}
                          >
                            {MAQUETAS_DE_LAMINA[m].nombre}
                          </AccionPrincipal>
                          {sinImagen ? <small>El tablero no tiene imágenes</small> : sinBloque && fuente ? <small>{CAUSA[fuente]}</small> : null}
                        </span>
                      </TarjetaAccionable>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}
    </Dialog>
  );
}
