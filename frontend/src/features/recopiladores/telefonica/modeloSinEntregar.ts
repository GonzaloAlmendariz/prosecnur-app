// Lo que cambió en los casos desde la última entrega al equipo (collection_telefonica_entrega.R), en palabras.

import type { CambiosSinEntregar } from "../../../api/materialTelefonicaCasos";
import { formatoConteo } from "../../../lib/formatoNumero";

const cuenta = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

/** "1 caso nuevo, 2 retirados (1 ya tiene llamadas) y 3 con datos corregidos". "" si nada cambió. */
export function textoSinEntregar(c: CambiosSinEntregar): string {
  const partes: string[] = [];
  // La primera parte dice "caso"; las que siguen se entienden sin repetirlo.
  const sumar = (n: number, uno: string, varios: string, nota = "") => {
    if (n) partes.push(`${cuenta(n, partes.length ? uno : `caso ${uno}`, partes.length ? varios : `casos ${varios}`)}${nota}`);
  };
  const llamados = c.retiradosConLlamadas;
  sumar(c.nuevos, "nuevo", "nuevos");
  sumar(c.retirados, "retirado", "retirados", llamados ? ` (${llamados === c.retirados ? "con llamadas" : `${formatoConteo(llamados)} con llamadas`})` : "");
  sumar(c.otroOperador, "con otro operador", "con otro operador");
  sumar(c.corregidos, "con datos corregidos", "con datos corregidos");
  return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0] ?? "";
}
