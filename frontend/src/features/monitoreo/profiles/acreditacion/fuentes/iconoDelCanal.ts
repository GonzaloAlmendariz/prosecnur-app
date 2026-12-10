import { Mail, Phone, School } from "../../../../../vendor/lucide-react";
import type { TipoDeCanal } from "./canalesDelPublicoModelo";

/** El ícono de cada canal de un público, el mismo en Material de campo y en Monitoreo. */
export const ICONO_DEL_CANAL: Record<TipoDeCanal, typeof Mail> = {
  correo: Mail,
  telefonico: Phone,
  presencial: School,
};
