import type { TerritorialReemplazoConOtroEncuestador } from "../../../api/client";

/** "2 reemplazos tienen otro encuestador que su titular: 15010… (P2, titular P1) y …". Vacío si no hay. */
export function textoDeReemplazosConOtroEncuestador(avisos: readonly TerritorialReemplazoConOtroEncuestador[]): string {
  if (!avisos.length) return "";
  const detalle = avisos
    .slice(0, 3)
    .map((aviso) => `${aviso.idManzana} con ${aviso.codigoReemplazo || "sin código"} y su titular con ${aviso.codigoTitular || "sin código"}`);
  const resto = avisos.length > 3 ? `, y ${avisos.length - 3} más` : "";
  const sujeto = avisos.length === 1 ? "1 reemplazo tiene otro encuestador que su titular" : `${avisos.length} reemplazos tienen otro encuestador que su titular`;
  return `${sujeto}: ${detalle.join("; ")}${resto}. La manzana es la ficha de un solo encuestador.`;
}
