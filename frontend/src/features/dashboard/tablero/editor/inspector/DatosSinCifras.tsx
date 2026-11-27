/**
 * Grupo Datos de los bloques que no piden cifras a R (Texto, Filtro, Imagen,
 * Ficha técnica) y la frase del Hallazgo. Cada uno con su control: el texto,
 * el filtro del tablero que se coloca en la página o el logo que se muestra.
 */

import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { PulsoTextarea } from "../../../../../components/PulsoTextarea";
import { useEffect, useState } from "react";
import { textoDelAspecto } from "../../bloques/BloqueMarco";
import { MARCA_DE_CIFRA } from "../../bloques/Hallazgo";
import { esTituloDeSeccion } from "../../modelo/estiloDeBloque";
import { nombreDeLogo } from "../../modelo/logos";
import type { Bloque, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { rotuloEnBiblioteca } from "../biblioteca/modeloBiblioteca";
import { conAspecto, parcharBloque, ponerAspecto } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { useCapasVigentes } from "../../estado/baseVigente";
import { useSeleccionStore } from "../../estado/useSeleccionStore";

/** Campo de varias líneas que escribe al salir, como `CampoDeTexto`. */
function CampoLargo({ rotulo, valor, ayuda, alCambiar }: { rotulo: string; valor: string; ayuda?: string; alCambiar: (t: string) => void }) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);
  return (
    <PulsoField label={rotulo} hint={ayuda}>
      <PulsoTextarea size="sm" lineas={4} lineasMaximas={12} value={texto} onChange={(e) => setTexto(e.target.value)} onBlur={() => texto !== valor && alCambiar(texto)} />
    </PulsoField>
  );
}

export function FraseDelHallazgo({ bloque }: { bloque: Bloque }) {
  return (
    <CampoLargo
      rotulo="Frase"
      valor={textoDelAspecto(bloque.aspecto, "texto") ?? ""}
      ayuda={`Escribe ${MARCA_DE_CIFRA} donde va la cifra.`}
      alCambiar={(t) => ponerAspecto(bloque, "texto", t)}
    />
  );
}

export function DatosSinCifras({ bloque, tablero, fuente }: { bloque: Bloque; tablero: Tablero; fuente: ReadonlyMap<string, VariableDeFuente> }) {
  const capas = useCapasVigentes(tablero);
  if (bloque.tipo === "texto" && esTituloDeSeccion(bloque)) {
    return (
      <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/datos" data-qa-geometry-contract="intrinsic">
        <SeccionDelInspector titulo="Título de sección">
          <CampoDeTexto rotulo="Título" valor={textoDelAspecto(bloque.aspecto, "titulo") ?? ""} alCambiar={(t) => ponerAspecto(bloque, "titulo", t)} />
          <CampoDeTexto rotulo="Subtítulo" valor={textoDelAspecto(bloque.aspecto, "subtitulo") ?? ""} alCambiar={(t) => ponerAspecto(bloque, "subtitulo", t)} />
        </SeccionDelInspector>
      </div>
    );
  }
  if (bloque.tipo === "texto") {
    return (
      <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/datos" data-qa-geometry-contract="intrinsic">
        <SeccionDelInspector titulo="Texto">
          <CampoLargo rotulo="Texto" valor={textoDelAspecto(bloque.aspecto, "texto") ?? ""} ayuda="Una línea en blanco separa los párrafos." alCambiar={(t) => ponerAspecto(bloque, "texto", t)} />
        </SeccionDelInspector>
      </div>
    );
  }
  if (bloque.tipo === "corte") {
    const opciones = tablero.cortes.variables.map((v) => {
      const f = fuente.get(v);
      return { value: v, label: f ? rotuloEnBiblioteca(f, capas.rotulos) : (capas.rotulos[v] ?? v) };
    });
    return (
      <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/datos" data-qa-geometry-contract="intrinsic">
        <SeccionDelInspector titulo="Filtro">
          <PulsoField label="Filtro del lector" hint={opciones.length ? undefined : "El tablero no declara filtros. Se declaran en Datos."}>
            <PulsoSelect
              size="sm"
              value={textoDelAspecto(bloque.aspecto, "variable") ?? undefined}
              placeholder="Elegir un filtro"
              disabled={!opciones.length}
              options={opciones}
              onValueChange={(v) => {
                const previos = bloque.aspecto.enunciados;
                const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
                const etiqueta = fuente.get(v)?.etiqueta;
                const aspecto = conAspecto(bloque.aspecto, "variable", v);
                parcharBloque(bloque.id, { aspecto: etiqueta ? { ...aspecto, enunciados: { ...base, [v]: etiqueta } } : aspecto });
              }}
            />
          </PulsoField>
        </SeccionDelInspector>
      </div>
    );
  }
  if (bloque.tipo === "imagen") {
    const logos = tablero.identidad.logos;
    return (
      <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/datos" data-qa-geometry-contract="intrinsic">
        <SeccionDelInspector titulo="Imagen">
          <PulsoField label="Logo" hint={logos.length ? undefined : "El tablero no tiene logos. Se suben en el panel del tablero."}>
            <PulsoSelect
              size="sm"
              value={textoDelAspecto(bloque.aspecto, "imagen") ?? undefined}
              placeholder="Elegir un logo"
              disabled={!logos.length}
              options={logos.map((l) => ({ value: l.id, label: nombreDeLogo(logos, l.id) }))}
              onValueChange={(id) => {
                const alt = logos.find((l) => l.id === id)?.alt ?? "";
                parcharBloque(bloque.id, { aspecto: conAspecto(conAspecto(bloque.aspecto, "imagen", id), "alt", alt) });
              }}
            />
          </PulsoField>
          {/* Los logos viven en el inspector del tablero, que es el que se ve sin ningún bloque seleccionado. */}
          <PulsoButton variant="secondary" size="sm" nav className="tablero-insp-accion-ancha" onClick={() => useSeleccionStore.getState().seleccionar(null)}>
            Gestionar logos
          </PulsoButton>
        </SeccionDelInspector>
      </div>
    );
  }
  return <p className="tablero-insp-nota">La ficha técnica lee la Ficha del estudio: no tiene preguntas que elegir.</p>;
}
