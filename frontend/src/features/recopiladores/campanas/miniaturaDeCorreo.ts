// La miniatura de una campaña de correo: su banner, o la primera imagen del cuerpo si la cabecera es de logos. Es la
// imagen real del correo, la que el cliente entrega con URL pública. Sin ella no hay miniatura.

import type { MailTemplate } from "../../../api/materialMail";

export type MiniaturaDeCorreo = { url: string; alt: string };

const URL_PUBLICA = /^https:\/\//i;

export function miniaturaDeLaPlantilla(t: Pick<MailTemplate, "header" | "images" | "blocks">): MiniaturaDeCorreo | null {
  const imagen = (ref: string | undefined) => {
    const img = ref ? t.images[ref] : undefined;
    return img?.url && URL_PUBLICA.test(img.url) ? { url: img.url, alt: img.alt } : null;
  };
  if (t.header.kind === "banner") {
    const banner = imagen(t.header.image_ref);
    if (banner) return banner;
  }
  for (const b of t.blocks) {
    if (b.type === "image") {
      const del = imagen(b.image_ref);
      if (del) return del;
    }
  }
  return null;
}
