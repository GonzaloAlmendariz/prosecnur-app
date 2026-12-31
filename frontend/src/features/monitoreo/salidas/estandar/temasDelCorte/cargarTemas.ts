// Los temas de cada modo viven en su perfil y se cargan al pedirlos: si el núcleo los importara, su archivo compilado
// y el del perfil se necesitarían uno al otro al arrancar.
import { temasComunes, temasDeAulas, type FamiliaConTemas, type LecturaDeTemas, type TemaDelCorte } from "./temasModelo";

async function temasPropios(familia: FamiliaConTemas, lectura: LecturaDeTemas): Promise<TemaDelCorte[]> {
  if (familia === "telefonico") return (await import("../../../profiles/telefonico/navegacion/temasDelCorte")).temasTelefonicos(lectura);
  if (familia === "territorial") return (await import("../../../profiles/territorial/navegacion/temasDelCorte")).temasTerritoriales(lectura);
  if (familia === "acreditacion") return (await import("../../../profiles/acreditacion/navegacion/temasDelCorte")).temasDeAcreditacion(lectura);
  return temasDeAulas(lectura);
}

export async function temasDelCorte(familia: FamiliaConTemas, lectura: LecturaDeTemas, ahora: Date = new Date()): Promise<TemaDelCorte[]> {
  return [...await temasPropios(familia, lectura), ...temasComunes(lectura.consultas ?? lectura.avance ?? null, ahora)];
}
