// Aviso de error del selector de proyectos (auditoría estética 2026-12-09, T22). Antes pintaba el texto crudo
// del cliente de arranque, "[E_PULSO_NOT_FOUND] No existe el archivo: <ruta>", con el código delante y la ruta
// saliéndose de la caja a 1024. Ahora dice la causa primero, la ruta en su propia línea (se parte donde haga
// falta) y el código al final en mono, como pide el contrato de errores (components/errorPresentation.ts).

import { splitErrorDetail } from "../components/errorPresentation";

export type AvisoDeApertura = { causa: string; detalle: string; ruta: string; codigo: string | null };

const RUTA_NO_EXISTE = /^No existe el archivo:\s*(.+)$/s;

export function avisoDeApertura(error: string): AvisoDeApertura {
  const { message, code } = splitErrorDetail(error);
  if (code === "E_PULSO_NOT_FOUND") {
    const ruta = message.match(RUTA_NO_EXISTE)?.[1]?.trim() ?? "";
    return {
      causa: "No se encontró el archivo del proyecto.",
      detalle: "Puede haberse movido o renombrado.",
      ruta,
      codigo: code,
    };
  }
  return { causa: message, detalle: "", ruta: "", codigo: code };
}

export function ErrorDeApertura({ error }: { error: string }) {
  const aviso = avisoDeApertura(error);
  return (
    <div className="boot-error" role="alert">
      <span className="boot-error-cabeza">
        <strong className="boot-error-causa">{aviso.causa}</strong>
        {aviso.codigo && <small className="boot-error-codigo">{aviso.codigo}</small>}
      </span>
      {aviso.detalle && <span className="boot-error-detalle">{aviso.detalle}</span>}
      {aviso.ruta && <code className="boot-error-ruta">{aviso.ruta}</code>}
    </div>
  );
}
