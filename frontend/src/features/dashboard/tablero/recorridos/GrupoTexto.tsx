/**
 * Grupo Texto del panel de la escena (prototipo aprobado, `armar.js`, `grupoTexto`; captura `armar-edicion`). Desde la
 * decisión R6 del 19-12 son espacios libres, sin rol fijo: antetítulo, título (con el aviso si no cabe en dos líneas
 * ni con el escalón menor de letra), subtítulo y texto (al lado o debajo del gráfico, o la bajada de una portada).
 * Siguen los puntos de una escena de texto o de metodología, la alineación y el texto de la lectura (modo Leer).
 * Antetítulo y subtítulo van en las escenas con gráficos; las de clase (portada, separador, cierre) tienen su forma.
 */

import { PulsoField } from "../../../../components/PulsoField";
import { Type, TriangleAlert } from "../../../../vendor/lucide-react";
import { Segmentado } from "../editor/controles/Segmentado";
import { CampoDeTexto } from "../editor/inspector/CampoDeTexto";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { ponerTexto } from "../modelo/operacionesDeEscenas";
import { PUNTOS_A_LA_VISTA } from "../modelo/tiempoDeLectura";
import { useArmado } from "./armado";
import { CampoDeEscena } from "./CampoDeEscena";
import { CampoLargo } from "./CampoLargo";
import { GrupoDelPanel } from "./GrupoDelPanel";


export function GrupoTexto() {
  const a = useArmado();
  const e = a.escena;
  const largo = useRecorridosStore((s) => s.titularLargo === a.paso.id);
  const conPuntos = e.clase === "texto" || e.clase === "metodologia";
  const conGraficos = e.clase === null;
  // Los puntos escritos y uno vacío para el siguiente, hasta seis; nunca menos de tres campos.
  const campos = Array.from({ length: Math.min(PUNTOS_A_LA_VISTA, Math.max(3, e.puntos.length + 1)) }, (_, k) => k);
  return (
    <GrupoDelPanel grupo="texto" titulo="Texto" icono={Type} resumen={e.titular.trim() || "Sin título"}>
      {conGraficos ? (
        <CampoDeTexto key={`at-${e.id}`} rotulo="Antetítulo" valor={e.antetitulo} alCambiar={(antetitulo) => a.editar((x) => ponerTexto(x, { antetitulo }))} />
      ) : null}
      <CampoDeEscena key={`t-${e.id}`} paso={e.id} campo="titular" rotulo="Título" valor={e.titular} largoMaximo={300} alGuardar={(titular) => a.editar((x) => ponerTexto(x, { titular }))} />
      {largo ? (
        <p className="tablero-arm-aviso is-linea" role="status">
          <TriangleAlert size={15} aria-hidden="true" />
          <span>El título no cabe en dos líneas ni con la letra más chica.</span>
        </p>
      ) : null}
      {conGraficos ? (
        <CampoDeTexto key={`st-${e.id}`} rotulo="Subtítulo" valor={e.subtitulo} alCambiar={(subtitulo) => a.editar((x) => ponerTexto(x, { subtitulo }))} />
      ) : null}
      {e.clase !== "cierre" ? (
        <CampoDeEscena
          key={`a-${e.id}`}
          paso={e.id}
          campo="apoyo"
          rotulo="Texto"
          valor={e.apoyo}
          filas={3}
          largoMaximo={1000}
          alGuardar={(apoyo) => a.editar((x) => ponerTexto(x, { apoyo }))}
        />
      ) : null}
      {conPuntos
        ? campos.map((k) => (
            <CampoDeTexto
              key={`p-${e.id}-${k}`}
              rotulo={`Punto ${k + 1}`}
              valor={e.puntos[k] ?? ""}
              alCambiar={(v) => {
                const puntos = campos.map((j) => (j === k ? v : (e.puntos[j] ?? "")));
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
          etiqueta="Alineación del título"
        />
      </PulsoField>
      <CampoLargo key={`l-${e.id}`} rotulo="Texto de la lectura" valor={e.lectura} filas={3} filasMaximas={8} largoMaximo={2000} alCambiar={(lectura) => a.editar((x) => ponerTexto(x, { lectura }))} />
    </GrupoDelPanel>
  );
}
