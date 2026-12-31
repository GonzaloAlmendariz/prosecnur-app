// "Ver cómo funciona" de una campaña abierta (ADR 0167): qué señala cada paso. Los tipos comparten las etapas y el menú;
// cambia lo que se prepara y lo que recibe Monitoreo. Un paso sin su elemento a la vista se omite solo.

import type { TipoDeCampana } from "../../../api/materialCampanas";
import type { PasoDeRecorrido } from "../../../components/recorrido/modeloRecorrido";

export type TipoConRecorrido = Exclude<TipoDeCampana, "supervision">;

const PREPARACION: Record<TipoConRecorrido, string> = {
  aulas: "la lista de aulas, el enlace de cada una y la ficha que se imprime",
  correo: "los contactos, el correo y las fechas de sus envíos",
  telefonica: "los casos, sus operadores, el catálogo de estados y el guion de llamada",
  territorial: "las manzanas de la muestra, las hojas de campo y los códigos de resultado",
};

const CIERRE: Record<TipoConRecorrido, string> = {
  aulas: "Registra qué aulas y enlaces se entregaron. Monitoreo sigue el avance con esa lista.",
  correo: "Dice si Monitoreo recibe la lista de contactos y las respuestas de esta campaña.",
  telefonica: "Dice si Monitoreo lee el libro de barrido que llena el equipo.",
  territorial: "Dice si Monitoreo recibe la muestra y la asignación de encuestadores.",
};

export function recorridoDeCampana(tipo: TipoConRecorrido, etapa: string): PasoDeRecorrido[] {
  return [
    {
      en: '.rec-barra-campana [data-zone="secciones"] .pulso-phase-pillbar',
      titulo: "Etapas de la campaña",
      texto: "Toda campaña pasa por las mismas cinco. El número junto a una etapa cuenta lo que falta resolver en ella.",
    },
    { en: '.rec-barra-campana [data-gliding-key="cierre"]', titulo: "Cierre", texto: CIERRE[tipo] },
    {
      en: ".rec-barra-campana .rec-campana-menu-boton",
      titulo: "Menú de la campaña",
      texto: "Marca una etapa como cerrada, y la campaña se abre después en la siguiente. Una etapa cerrada se puede seguir editando.",
    },
    {
      en: '[data-ayuda="importar"]',
      titulo: "Importar de otro estudio",
      texto: "Copia lo que ya se escribió en otro estudio. Los casos, los enlaces y las fechas no se copian.",
    },
    {
      en: ".pulso-context-tab-rail",
      titulo: "Pestañas de la etapa",
      texto: etapa === "preparacion"
        ? `En Preparación están ${PREPARACION[tipo]}. Se trabajan de arriba abajo, empezando por la primera.`
        : `Cada pestaña es una parte de esta etapa. En Preparación siguen ${PREPARACION[tipo]}, y se pueden editar con el campo empezado.`,
    },
  ];
}
