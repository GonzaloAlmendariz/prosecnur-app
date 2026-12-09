/**
 * Grupo Texto del panel de la escena (prototipo aprobado, `armar.js`, `grupoTexto`; captura `armar-edicion`): el
 * titular (con el aviso si no cabe en dos líneas ni con el escalón menor de letra), el texto de apoyo o la bajada
 * de una portada, los puntos de una escena de texto o de metodología, la alineación y el párrafo de la lectura.
 */

import { PulsoField } from "../../../../components/PulsoField";
import { Type, TriangleAlert } from "../../../../vendor/lucide-react";
import { Segmentado } from "../editor/controles/Segmentado";
import { CampoDeTexto } from "../editor/inspector/CampoDeTexto";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { ponerTexto } from "../modelo/operacionesDeEscenas";
import { useArmado } from "./armado";
import { CampoDeEscena } from "./CampoDeEscena";
import { CampoLargo } from "./CampoLargo";
import { GrupoDelPanel } from "./GrupoDelPanel";

const PUNTOS = [0, 1, 2] as const;

export function GrupoTexto() {
  const a = useArmado();
  const e = a.escena;
  const largo = useRecorridosStore((s) => s.titularLargo === a.paso.id);
  const conPuntos = e.clase === "texto" || e.clase === "metodologia";
  return (
    <GrupoDelPanel grupo="texto" titulo="Texto" icono={Type} resumen={e.titular.trim() || "Sin titular"}>
      <CampoDeEscena key={`t-${e.id}`} paso={e.id} campo="titular" rotulo="Titular" valor={e.titular} largoMaximo={300} alGuardar={(titular) => a.editar((x) => ponerTexto(x, { titular }))} />
      {largo ? (
        <p className="tablero-arm-aviso is-linea" role="status">
          <TriangleAlert size={15} aria-hidden="true" />
          <span>El titular no cabe en dos líneas ni con la letra más chica.</span>
        </p>
      ) : null}
      {e.clase !== "cierre" ? (
        <CampoDeEscena
          key={`a-${e.id}`}
          paso={e.id}
          campo="apoyo"
          rotulo={e.clase ? "Bajada" : "Texto de apoyo"}
          valor={e.apoyo}
          filas={3}
          largoMaximo={1000}
          alGuardar={(apoyo) => a.editar((x) => ponerTexto(x, { apoyo }))}
        />
      ) : null}
      {conPuntos
        ? PUNTOS.map((k) => (
            <CampoDeTexto
              key={`p-${e.id}-${k}`}
              rotulo={`Punto ${k + 1}`}
              valor={e.puntos[k] ?? ""}
              alCambiar={(v) => {
                const puntos = PUNTOS.map((j) => (j === k ? v : (e.puntos[j] ?? "")));
                while (puntos.length && !puntos[puntos.length - 1].trim()) puntos.pop();
                a.editar((x) => ponerTexto(x, { puntos }));
              }}
            />
          ))
        : null}
      <PulsoField label="Alineación" group>
        <Segmentado
          valor={e.alinear ?? "izquierda"}
          opciones={[["izquierda", "Izquierda"], ["centro", "Centro"]] as const}
          alCambiar={(v) => a.editar((x) => ponerTexto(x, { alinear: v === "izquierda" ? null : v }))}
          etiqueta="Alineación del titular"
        />
      </PulsoField>
      <CampoLargo key={`l-${e.id}`} rotulo="Párrafo de la lectura" valor={e.lectura} filas={3} filasMaximas={8} largoMaximo={2000} alCambiar={(lectura) => a.editar((x) => ponerTexto(x, { lectura }))} />
    </GrupoDelPanel>
  );
}
