import type { CollectionBlockType } from "../../../api/recopiladores";
import {
  AlignLeft,
  ClipboardList,
  LayoutGrid,
  LayoutTemplate,
  ListChecks,
  Map,
  Minus,
  Palette,
  QrCode,
  Rows3,
  Table,
  Tag,
  Type,
  type LucideIcon,
} from "../../../vendor/lucide-react";

/** Un ícono por tipo de bloque, con la misma gramática que la lista del correo. */
export const ICONO_DE_BLOQUE_DE_FICHA: Record<CollectionBlockType, LucideIcon> = {
  brand_header: LayoutTemplate,
  brand_strip: Palette,
  status_tag: Tag,
  heading: Type,
  body: AlignLeft,
  access_qr: QrCode,
  field_grid: LayoutGrid,
  form_lines: ClipboardList,
  instructions: ListChecks,
  application_log: Table,
  divider: Minus,
  footer: Rows3,
  campus_map: Map,
};

export function iconoDeBloqueDeFicha(type: CollectionBlockType): LucideIcon {
  return ICONO_DE_BLOQUE_DE_FICHA[type] ?? AlignLeft;
}
