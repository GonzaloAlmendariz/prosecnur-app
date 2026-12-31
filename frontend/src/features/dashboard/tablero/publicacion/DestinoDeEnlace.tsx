/**
 * Destino de la publicación en la revisión antes de publicar (contrato de publicación en Cloudflare, 3.7, y del
 * archivo HTML único, 5): tres opciones, "Carpeta o zip", "Archivo HTML único" y "Enlace público". Sin conexión con
 * Cloudflare el enlace se ve apagado, con su causa y el botón que abre Ajustes, Cuentas conectadas. Sin página de
 * lectura (o si el resumen cortó antes) el archivo HTML se ve apagado con su causa; elegido, dice su peso estimado
 * y, sobre el umbral de R, el aviso de tamaño con "Cambiar a zip". Con enlace:
 *
 * - si el tablero ya tiene enlace, el aviso de reemplazo y "Publicar con otro nombre";
 * - si no, "Nombre del enlace" con la dirección completa debajo mientras se escribe, o la causa si no vale.
 *
 * El campo empieza vacío con un ejemplo neutro: nunca se llena con el título del tablero, del proyecto ni del
 * estudio, que suelen llevar el nombre del cliente. El sufijo aleatorio lo pone R.
 */

import { useId } from "react";

import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { conexionCompleta } from "../../../../api/publicacionCloudflare";
import { Segmentado } from "../editor/controles/Segmentado";
import { KeyRound } from "../../../../vendor/lucide-react";
import { direccionVisible, EJEMPLO_DE_NOMBRE, motivoLocal, TEXTO_SIN_CONEXION, urlDelEnlace, type DestinoDePublicacion } from "./modeloEnlace";
import { AvisoDelHtml } from "./AvisoDelHtml";
import { causaDelHtmlApagado } from "./modeloHtml";
import { combinacionesDeFiltros, textoDelPeso } from "./modeloPublicacion";
import { usePublicacionStore } from "./usePublicacionStore";

const OPCIONES = [["zip", "Carpeta o zip"], ["html", "Archivo HTML único"], ["enlace", "Enlace público"]] as const;

/** Lo que dice la línea bajo el campo: la dirección, la causa o nada. */
function lineaDelNombre(escrito: string, propuesta: ReturnType<typeof usePublicacionStore.getState>["nombre"]["propuesta"], subdominio: string | null, consultando: boolean):
  { tipo: "url" | "causa" | "nada"; texto: string } {
  const local = motivoLocal(escrito);
  if (local) return { tipo: "causa", texto: local };
  if (!escrito.trim() || !propuesta) return { tipo: "nada", texto: "" };
  if (!propuesta.valido) return consultando ? { tipo: "nada", texto: "" } : { tipo: "causa", texto: propuesta.motivo ?? "El nombre no vale: escribe otro." };
  const url = propuesta.url ?? urlDelEnlace(propuesta.nombre, subdominio);
  if (url) return { tipo: "url", texto: direccionVisible(url) };
  return { tipo: "causa", texto: `El nombre será ${propuesta.nombre}. Prueba la conexión en Ajustes, Cuentas conectadas, para leer el subdominio de la cuenta y ver la dirección completa.` };
}

export function DestinoDeEnlace({ onAbrirConexiones }: { onAbrirConexiones: () => void }) {
  const destino = usePublicacionStore((s) => s.destino);
  const cargaDeConexion = usePublicacionStore((s) => s.cargaDeConexion);
  const conexion = usePublicacionStore((s) => s.conexion);
  const nombre = usePublicacionStore((s) => s.nombre);
  const resumen = usePublicacionStore((s) => s.resumen);
  const idLinea = useId();
  const causaDelHtml = resumen ? causaDelHtmlApagado(resumen) : null;
  const html = resumen?.html ?? null;
  const conectada = conexionCompleta(conexion);
  const sabido = cargaDeConexion === "listo" || cargaDeConexion === "error";
  const elegir = (d: DestinoDePublicacion) => usePublicacionStore.getState().elegirDestino(d);
  const actual = nombre.actual && !nombre.otro ? nombre.actual : null;
  const linea = lineaDelNombre(nombre.escrito, nombre.propuesta, conexion?.subdominio ?? null, nombre.consultando);

  return (
    <div className="tablero-publicacion-destino-eleccion">
      <Segmentado
        etiqueta="Destino"
        valor={destino}
        opciones={OPCIONES}
        apagada={(v) => (v === "enlace" && !conectada) || (v === "html" && (!resumen || causaDelHtml !== null))}
        alCambiar={elegir}
      />
      {destino === "zip" ? <small className="tablero-publicacion-destino-nota">Junto al proyecto</small> : null}
      {destino === "html" && html ? <small className="tablero-publicacion-destino-nota">{`Junto al proyecto, unos ${textoDelPeso(html.peso_estimado_bytes)}`}</small> : null}

      {destino === "html" && resumen ? (
        <AvisoDelHtml
          momento="revision"
          html={html}
          contenido={{ paginas: resumen.paginas, combinaciones: combinacionesDeFiltros(resumen) }}
          onCambiarAZip={() => elegir("zip")}
        />
      ) : null}

      {causaDelHtml ? (
        <div className="tablero-publicacion-sin-conexion" data-causa="html">
          {/* Cada causa nombra la opción apagada que explica: sin rótulo se leían como notas del destino elegido. */}
          <span className="tablero-publicacion-destino-texto">
            <strong>Archivo HTML único</strong>
            <small>{causaDelHtml}</small>
          </span>
        </div>
      ) : null}

      {!conectada && sabido ? (
        <div className="tablero-publicacion-sin-conexion">
          <span className="tablero-publicacion-destino-texto">
            <strong>Enlace público</strong>
            <small>{TEXTO_SIN_CONEXION}</small>
          </span>
          <PulsoButton variant="secondary" size="sm" onClick={onAbrirConexiones}>
            <KeyRound size={14} aria-hidden="true" />
            Abrir Cuentas conectadas
          </PulsoButton>
        </div>
      ) : null}

      {destino === "enlace" && conectada && actual ? (
        <Alert
          kind="info"
          acciones={(
            <PulsoButton variant="secondary" size="sm" onClick={() => usePublicacionStore.getState().publicarConOtroNombre()}>
              Publicar con otro nombre
            </PulsoButton>
          )}
        >
          {`Se reemplazará el contenido de ${actual.url ? direccionVisible(actual.url) : actual.nombre}. El enlace no cambia.`}
        </Alert>
      ) : null}

      {destino === "enlace" && conectada && !actual ? (
        <div className="tablero-publicacion-nombre">
          <PulsoField label="Nombre del enlace">
            <PulsoInput
              value={nombre.escrito}
              placeholder={EJEMPLO_DE_NOMBRE}
              autoComplete="off"
              spellCheck={false}
              aria-describedby={idLinea}
              invalid={linea.tipo === "causa"}
              onChange={(e) => usePublicacionStore.getState().escribirNombre(e.target.value)}
            />
          </PulsoField>
          <p id={idLinea} className="tablero-publicacion-url" data-tipo={linea.tipo} aria-live="polite" aria-busy={nombre.consultando || undefined}>
            {linea.texto}
          </p>
          {nombre.actual ? (
            <PulsoButton variant="secondary" size="sm" onClick={() => usePublicacionStore.getState().usarNombreActual()}>
              Reemplazar el enlace actual
            </PulsoButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Nombre y reemplazo con que se publicaría ahora; null si todavía no se puede publicar con enlace. */
export function publicacionLista(s: Pick<ReturnType<typeof usePublicacionStore.getState>, "conexion" | "nombre">): { nombre: string; reemplazar: boolean } | null {
  if (!conexionCompleta(s.conexion)) return null;
  const actual = s.nombre.actual && !s.nombre.otro ? s.nombre.actual : null;
  if (actual?.nombre) return { nombre: actual.nombre, reemplazar: true };
  const p = s.nombre.propuesta;
  if (s.nombre.consultando || !p || !p.valido || !p.nombre || motivoLocal(s.nombre.escrito)) return null;
  return { nombre: p.nombre, reemplazar: p.ocupadoPor === "este_tablero" };
}
