import { toast } from "../../../components/toasterStore";
import { formatoConteo } from "../../../lib/formatoNumero";
import { copiarTexto } from "../../../lib/portapapeles";

/** Un código por línea: así se pegan en una columna de la hoja o en un mensaje. */
export async function copiarCodigos(codigos: readonly string[]): Promise<void> {
  try {
    await copiarTexto(codigos.join("\n"));
    toast.exito(codigos.length === 1 ? "1 código copiado" : `${formatoConteo(codigos.length)} códigos copiados`);
  } catch {
    toast.error("No se pudieron copiar los códigos");
  }
}
