// Navegar desde un paso de Envío por Mailchimp a la pestaña donde se hace lo que falta.
import type { Etapa } from "../../campanas/etapas";
import type { Llegada } from "../llegada";

export type IrA = (seccion: Etapa, pestana: string, panel?: string, llegada?: Llegada) => void;
