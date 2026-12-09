// =============================================================================
// sinImagenes.ts — la vista "Sin imágenes" del editor: el correo como lo ve
// quien tiene las imágenes bloqueadas (Outlook de escritorio por defecto, Gmail
// con "Preguntar antes de mostrar", muchos correos institucionales).
// =============================================================================
// Cada imagen con texto alternativo se cambia por ese texto en un recuadro, con
// la fuente, el tamaño y el color que el correo le declara (los logos de la
// franja los traen para leerse sobre su fondo). Una imagen sin alt (decorativa:
// la onda, un ornamento) desaparece, como en esos clientes. Los botones no son
// imágenes: siguen ahí, y eso es lo que esta vista permite comprobar. Sólo la
// vista: el HTML que se exporta no cambia.

export const ESTILO_DEL_ALT =
  "display:inline-block;box-sizing:border-box;max-width:100%;padding:6px 8px;border:1px solid #d5d9e0;" +
  "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;line-height:18px;color:#5f6673;" +
  "text-align:center;vertical-align:middle;";

/** Fuente, tamaño y color que el correo declara para el alt de la imagen. */
function estiloPropio(img: HTMLImageElement): string {
  const propio: string[] = [];
  for (const prop of ["font-family", "font-size", "color"] as const) {
    const v = img.style.getPropertyValue(prop);
    if (v) propio.push(`${prop}:${v};`);
  }
  return propio.join("");
}

/** Muestra el alt de cada imagen en su lugar y oculta la imagen (sin alt, sólo la oculta). Devuelve cuántas tenían alt. */
export function aplicarSinImagenes(doc: Document): number {
  let conAlt = 0;
  for (const img of Array.from(doc.querySelectorAll("img"))) {
    const alt = (img.getAttribute("alt") ?? "").trim();
    if (!alt) {
      img.style.setProperty("display", "none", "important");
      continue;
    }
    conAlt += 1;
    const caja = doc.createElement("span");
    caja.setAttribute("data-pulso-alt", "");
    caja.textContent = alt;
    const ancho = Number(img.getAttribute("width"));
    caja.setAttribute("style", `${ESTILO_DEL_ALT}${ancho > 0 ? `width:${ancho}px;` : ""}${estiloPropio(img)}`);
    // La imagen queda, oculta: la capa de edición sigue sabiendo que el logo o la
    // foto existe y no ofrece "Subir logo" sobre el texto alternativo.
    img.before(caja);
    img.style.setProperty("display", "none", "important");
  }
  return conAlt;
}
