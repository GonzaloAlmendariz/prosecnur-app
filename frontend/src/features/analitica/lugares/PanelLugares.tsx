// Analítica › Lugares del estudio (`?panel=lugares`): las preguntas de lugar con el código del INEI de cada opción, que
// leen los mapas de Gráficos y el Dashboard. Lo normal es que las marque el editor de formularios; si el formulario no
// lo hizo (un formulario importado, una base de otra plataforma), se marcan aquí: la pregunta, su nivel y los códigos
// sugeridos por nombre, que se confirman antes de guardar (decisión de Gonzalo, 2026-12-19). Lo de aquí se guarda en
// el proyecto y no cambia el formulario.

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "../../../vendor/lucide-react";
import { apiTerritorioDeclarar, apiTerritorioDelEstudio, apiTerritorioRestablecer, type NivelTerritorio, type TerritorioDelEstudio } from "../../../api/territorio";
import { ErrorBlock, LoadingBlock } from "../../../components/States";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { PANEL_LUGARES } from "../panelesAnalitica";
import { CandidataLugar, FichaLugar } from "./FichaLugar";
import { ambitosDe, borradorDe, conSugeridos } from "./modeloLugares";
import "../variablesExcluidas.css";
import "./lugares.css";

/** Marca la pregunta y, en el mismo clic, pone los códigos sugeridos por nombre: la ficha los muestra con el nombre del
 *  lugar debajo para confirmarlos, y "Volver a lo del formulario" lo deshace. */
async function marcarConSugeridos(base: string, variable: string, nivel: NivelTerritorio): Promise<TerritorioDelEstudio> {
  const t = await apiTerritorioDeclarar({ baseDatos: base, variable, nivel, ambitos: [] });
  const l = t.lugares.find((x) => x.variable === variable);
  if (!l || l.conArea > 0 || !l.opciones.some((o) => o.sugerido)) return t;
  return apiTerritorioDeclarar({ baseDatos: base, variable, nivel, ambitos: ambitosDe(conSugeridos(borradorDe(l), l), l) });
}

export function PanelLugares() {
  const panel = usePanelDireccionable(PANEL_LUGARES);
  const contenido = useRef<HTMLDivElement | null>(null);
  const [territorio, setTerritorio] = useState<TerritorioDelEstudio | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!panel.abierto) return;
    let vivo = true;
    setTerritorio(null);
    setError("");
    apiTerritorioDelEstudio()
      .then((t) => { if (vivo) setTerritorio(t); })
      .catch((e: unknown) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudieron leer los lugares del estudio."); });
    return () => { vivo = false; };
  }, [panel.abierto]);

  const base = territorio?.baseDatos ?? "";

  return (
    <Dialog.Root open={panel.abierto} onOpenChange={(abierto) => { if (!abierto) panel.cerrar(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="pulso-excluidas-velo" />
        <Dialog.Content
          ref={contenido}
          className="pulso-excluidas pulso-lugares"
          {...panel.props}
          data-audit-ready={error || territorio ? "true" : "false"}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            contenido.current?.querySelector<HTMLElement>("[data-lugares-titulo]")?.focus();
          }}
        >
          <header className="pulso-excluidas-cabecera">
            <div className="pulso-excluidas-titular">
              <Dialog.Title asChild>
                <h2 tabIndex={-1} data-lugares-titulo="">Lugares del estudio</h2>
              </Dialog.Title>
              <Dialog.Close asChild>
                <button type="button" className="pulso-excluidas-cerrar" aria-label="Cerrar lugares del estudio">
                  <X size={16} aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>
            <Dialog.Description asChild>
              <p className="pulso-excluidas-regla">
                Los mapas de Gráficos y del Dashboard ubican cada respuesta por el código del INEI de su opción. Lo que
                se marca aquí queda en el proyecto y no cambia el formulario.
              </p>
            </Dialog.Description>
          </header>
          <div className="pulso-excluidas-cuerpo" data-qa-geometry-group="analitica/lugares" data-qa-geometry-contract="intrinsic">
            {error ? (
              <ErrorBlock label="No se pudieron leer los lugares del estudio" detail={error} />
            ) : !territorio ? (
              <LoadingBlock label="Leyendo las preguntas del formulario" />
            ) : (
              <>
                {territorio.lugares.length ? (
                  territorio.lugares.map((l) => (
                    <FichaLugar
                      key={`${l.variable}:${l.nivel}:${l.origen}`}
                      lugar={l}
                      onGuardar={(nivel, ambitos) => apiTerritorioDeclarar({ baseDatos: base, variable: l.variable, nivel, ambitos }).then(setTerritorio)}
                      onRestablecer={() => apiTerritorioRestablecer(base, l.variable).then(setTerritorio)}
                    />
                  ))
                ) : (
                  <p className="pulso-lugares-vacio">
                    Ninguna pregunta está marcada como lugar. Sin una, los mapas no se pueden dibujar.
                    {territorio.candidatas.length ? null : " Ninguna pregunta de una sola respuesta tiene opciones con nombres de lugares: la pregunta se marca en Formularios, en su ficha."}
                  </p>
                )}
                {territorio.candidatas.length ? (
                  <section className="pulso-lugares-candidatas" aria-labelledby="lugares-candidatas">
                    <h3 id="lugares-candidatas">Preguntas cuyas opciones son lugares</h3>
                    {territorio.candidatas.map((c) => (
                      <CandidataLugar
                        key={c.variable}
                        candidata={c}
                        onMarcar={() => marcarConSugeridos(base, c.variable, c.nivelSugerido).then(setTerritorio)}
                      />
                    ))}
                  </section>
                ) : null}
                {territorio.desmarcadas.length ? (
                  <section className="pulso-lugares-candidatas" aria-labelledby="lugares-desmarcadas">
                    <h3 id="lugares-desmarcadas">Desmarcadas aquí</h3>
                    {territorio.desmarcadas.map((v) => (
                      <CandidataLugar
                        key={v}
                        candidata={{ variable: v, etiqueta: v, opciones: 0, nivelSugerido: "distrito", coinciden: 0 }}
                        desmarcada
                        onMarcar={() => apiTerritorioRestablecer(base, v).then(setTerritorio)}
                      />
                    ))}
                  </section>
                ) : null}
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
