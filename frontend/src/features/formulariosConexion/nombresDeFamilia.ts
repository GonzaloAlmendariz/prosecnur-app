// Cómo se nombra el tipo de estudio en una frase ("en un estudio territorial").

const NOMBRE: Record<string, string> = {
  territorial: "territorial",
  telefonico: "telefónico",
  aulas_universitarias: "de aulas",
  acreditacion: "multiactor",
};

/** "en un estudio territorial" o, sin tipo declarado, "en este estudio". */
export function enElEstudio(familia: string): string {
  const nombre = NOMBRE[familia];
  return nombre ? `en un estudio ${nombre}` : "en este estudio";
}

/** Rótulos de campo dentro de una frase: en minúscula salvo las siglas ("UMP, total de intentos"). */
export function camposEnFrase(rotulos: readonly string[]): string {
  return rotulos
    .map((rotulo) => rotulo.split(" ").map((p) => (p.length > 1 && p === p.toLocaleUpperCase("es") ? p : p.toLocaleLowerCase("es"))).join(" "))
    .join(", ");
}
