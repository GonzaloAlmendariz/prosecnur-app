// El panel "Archivo" de Frecuencias y Cruces, al pie de la columna derecha: el
// Excel que genera la pestaña y en qué punto está. Antes de generar, su nombre
// y el motivo si no se puede todavía; al generar, el contenedor de entregables
// del kit con el avance, el archivo listo y sus acciones, o el fallo.
//
// Antes de generar en esta vista, el estado es el que publica el motor para la
// base (`generado`): el mismo que dicen Entrega y Estado del estudio. Sin él,
// al reabrir un proyecto con el Excel ya generado el panel decía "Por generar"
// y Estado del estudio "Generado". La app no guarda cuándo se generó.

import { Panel } from "../../../components/Panel";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { TileFormato } from "../../../components/entregables/TileFormato";
import { FolderOpen } from "../../../vendor/lucide-react";
import { ArchivosPorBase } from "../PaneKit";
import type { ReporteRunState } from "../useReporteRun";

export function PanelDeArchivo({ nombre, run, bloqueo, idDelMotivo, etiquetaDeBase, generado = false, aviso }: {
  /** El entregable en palabras: "Frecuencias", "Cruces". */
  nombre: string;
  run: Pick<ReporteRunState, "generacion" | "perBase">;
  /** Por qué no se puede generar todavía. */
  bloqueo?: string;
  /** El `id` del texto del motivo, que nombra el botón de la cabecera. */
  idDelMotivo: string;
  /** El nombre que ve el usuario de cada base, para los archivos por base. */
  etiquetaDeBase?: (base: string) => string;
  /** El motor marca el archivo de esta base como generado (`analitica_frecuencias_ok`, `analitica_cruces_ok`). */
  generado?: boolean;
  /** Lo que conviene saber antes de generar. */
  aviso?: string;
}) {
  const { estado, cerrar } = run.generacion;
  const porBase = run.perBase.length > 1 ? run.perBase : [];
  const motivo = bloqueo ? <span id={idDelMotivo} className="tablas-archivo-motivo">{bloqueo}</span> : null;
  return (
    <Panel
      noPadding
      data-entra="sube"
      className="tablas-panel tablas-panel--archivo"
      title={<><span className="tablas-panel-tesela" aria-hidden="true"><FolderOpen size={16} /></span><span>Archivo</span></>}
    >
      <div className="tablas-archivo-cuerpo" data-qa-geometry-capacity="owned">
        {estado.fase === "inactiva" ? (
          <div className="tablas-archivo-fila">
            <TileFormato formato="xlsx" />
            <div className="tablas-archivo-texto">
              <strong>{nombre}</strong>
              {motivo ?? <span className="tablas-archivo-motivo">{generado ? "Generado" : "Por generar"}</span>}
            </div>
          </div>
        ) : (
          <>
            <ContenedorEntregable
              estado={estado}
              forma="bloque"
              onCerrar={cerrar}
              pie={estado.fase === "lista" && porBase.length > 0 ? <ArchivosPorBase bases={porBase} etiquetaDe={etiquetaDeBase} /> : undefined}
            />
            {motivo}
          </>
        )}
        {aviso ? <p className="tablas-nota">{aviso}</p> : null}
      </div>
    </Panel>
  );
}
