// Navegar desde un paso de Envío por Mailchimp a la pestaña donde se hace lo que falta.
import type { Llegada } from "../llegada";

export type IrA = (seccion: "origen" | "material" | "revision" | "entrega", pestana: string, panel?: string, llegada?: Llegada) => void;
