/**
 * Publicación > Paquete, sección Recorridos (decisión de Gonzalo, 2026-12-18: "Separarlos en dos entregables"). El
 * dashboard publicado ya no lleva recorridos: cada recorrido se publica aparte, con su propio archivo, en carpeta
 * comprimida o en archivo HTML único. Cada renglón arma el suyo con el kit de entregables (`useGeneracion`), que lo deja
 * junto al proyecto en Entregables/Dashboard y lo muestra en la bandeja. Sin recorridos la sección no se dibuja.
 */

import { apiTableroPaqueteLanzar } from "../../../../api/dashboardTablero";
import { ContenedorEntregable } from "../../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../../components/entregables/useGeneracion";
import { PulsoButton } from "../../../../components/PulsoButton";
import { FileCode2, FolderOpen, Presentation } from "../../../../vendor/lucide-react";
import { SeccionDeHoja } from "../editor/controles/Hoja";
import { nombreDelRecorrido, textoDeEscenas } from "../envoltura/recorridos";
import type { FormatoDelPaquete, Recorrido, Tablero } from "../modelo/tipos";
import { causaDelTrabajo } from "./useArmadoDelPaquete";
import { usePublicacionStore } from "./usePublicacionStore";

export const TEXTO_RECORRIDO_SIN_ESCENAS = "El recorrido no tiene escenas";

function RecorridoAPublicar({ recorrido, causaDelHtml }: { recorrido: Recorrido; causaDelHtml: string | null }) {
  const nombre = nombreDelRecorrido(recorrido);
  const generacion = useGeneracion({ titulo: nombre, modulo: "Presentaciones", formato: "zip", articulo: "el", describirError: causaDelTrabajo });
  const enCurso = generacion.estado.fase === "en_curso";
  const sinEscenas = recorrido.pasos.length === 0 ? TEXTO_RECORRIDO_SIN_ESCENAS : null;
  const publicar = async (formato: FormatoDelPaquete) => {
    const r = await generacion.ejecutar(() => apiTableroPaqueteLanzar(formato, recorrido.id), { descargar: false, formato });
    if (r.ok) void usePublicacionStore.getState().cargarPublicados();
  };
  return (
    <li className="tablero-publicacion-recorrido">
      <div className="tablero-publicacion-recorrido-fila">
        <span className="tablero-publicacion-recorrido-nombre">
          <b>{nombre}</b>
          <span className="tablero-publicacion-recorrido-cuenta">{textoDeEscenas(recorrido.pasos.length)}</span>
        </span>
        <span className="tablero-publicacion-recorrido-acciones">
          <PulsoButton variant="secondary" size="sm" disabled={enCurso || Boolean(sinEscenas)} ayuda={sinEscenas ?? `Publicar ${nombre} en carpeta comprimida`} onClick={() => void publicar("zip")}>
            <FolderOpen size={14} aria-hidden="true" />
            Carpeta o zip
          </PulsoButton>
          <PulsoButton variant="secondary" size="sm" disabled={enCurso || Boolean(sinEscenas ?? causaDelHtml)} ayuda={sinEscenas ?? causaDelHtml ?? `Publicar ${nombre} en un solo archivo HTML`} onClick={() => void publicar("html")}>
            <FileCode2 size={14} aria-hidden="true" />
            Archivo HTML
          </PulsoButton>
        </span>
      </div>
      <ContenedorEntregable estado={generacion.estado} forma="bloque" onCerrar={generacion.cerrar} />
    </li>
  );
}

export function RecorridosAPublicar({ tablero, causaDelHtml = null }: { tablero: Pick<Tablero, "recorridos">; causaDelHtml?: string | null }) {
  const { recorridos } = tablero;
  if (!recorridos.length) return null;
  return (
    <SeccionDeHoja titulo="Recorridos" icono={Presentation} cuenta={recorridos.length} grupo="tablero/publicacion/recorridos" className="tablero-publicacion-recorridos-publicar">
      <p className="tablero-publicacion-recorridos-nota">Cada recorrido se publica aparte, con su propio archivo. El dashboard publicado no los lleva.</p>
      <ul className="tablero-hoja-lista tablero-publicacion-recorridos-lista" aria-label="Recorridos para publicar" data-qa-geometry-group="tablero/publicacion/recorridos-lista" data-qa-geometry-contract="intrinsic">
        {recorridos.map((r) => <RecorridoAPublicar key={r.id} recorrido={r} causaDelHtml={causaDelHtml} />)}
      </ul>
    </SeccionDeHoja>
  );
}
