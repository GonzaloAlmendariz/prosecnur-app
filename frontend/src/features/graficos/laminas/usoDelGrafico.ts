// Para qué sirve un gráfico y cuándo no conviene, en una frase para el "?" de su nombre. Los textos son del registro.
import type { GraficadorMetadata } from "../../../api/graficos";

const minuscula = (t: string) => t.charAt(0).toLocaleLowerCase("es") + t.slice(1);
export function textoDeUso(uso: GraficadorMetadata["uso"]): string {
  if (!uso?.responde) return "";
  return `Responde ${minuscula(uso.responde)}${uso.no_conviene ? ` No conviene ${minuscula(uso.no_conviene)}` : ""}`;
}
