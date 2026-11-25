/**
 * Copiar y pegar el formato de un bloque (prototipo aprobado, `lado/03`): dos botones junto a "Buscar ajuste". Copiar
 * guarda decimales, orden, opciones, etiquetas, referencia y color por valor; pegar los pone en el bloque elegido en
 * un paso de deshacer. Pegar se apaga sin una copia o si no cambiaría nada.
 */

import { PulsoButton } from "../../../../../../components/PulsoButton";
import { Clipboard, Copy } from "../../../../../../vendor/lucide-react";
import type { Bloque } from "../../../modelo/tipos";
import { parcharBloque } from "../accionesInspector";
import { conFormatoPegado, copiaDeFormato, pegarCambia } from "./modeloFormato";
import { usePortapapelesDeFormato } from "./portapapelesDeFormato";

export function CopiarFormato({ bloque, titulo }: { bloque: Bloque; titulo: string }) {
  const copia = usePortapapelesDeFormato((s) => s.copia);
  const copiar = usePortapapelesDeFormato((s) => s.copiar);
  const puedePegar = copia !== null && pegarCambia(bloque.aspecto, bloque.tipo, copia.aspecto);
  return (
    <>
      <PulsoButton variant="icon" size="sm" aria-label="Copiar formato" ayuda="Copiar formato" onClick={() => copiar({ desde: titulo, aspecto: copiaDeFormato(bloque.aspecto) })}>
        <Copy size={14} aria-hidden="true" />
      </PulsoButton>
      <PulsoButton
        variant="icon"
        size="sm"
        aria-label="Pegar formato"
        ayuda={copia ? `Pegar formato de ${copia.desde}` : "Pegar formato"}
        disabled={!puedePegar}
        onClick={() => copia && parcharBloque(bloque.id, { aspecto: conFormatoPegado(bloque.aspecto, bloque.tipo, copia.aspecto) })}
      >
        <Clipboard size={14} aria-hidden="true" />
      </PulsoButton>
    </>
  );
}
