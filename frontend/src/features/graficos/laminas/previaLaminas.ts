// Cuándo el visor de Láminas muestra el dibujo del motor y cuándo la maqueta (Gonzalo, 21-12). De fábrica, maquetas:
// editar se ve al instante y el motor no dibuja nada. "Previsualizar" enciende el dibujo SOLO de la lámina abierta y
// mientras se la mira: al pasar a otra lámina se apaga. "Todas" lo deja encendido al recorrer el informe y dibuja las
// demás en segundo plano (el lote, de la más cercana a la más lejana), que es lo costoso y por eso se pide aparte.
//
// Los textos (Gonzalo, 21-12): la maqueta los muestra mientras se escriben, pero el dibujo del motor no los toma hasta
// que el analista pulsa "Confirmar textos" en el panel de la lámina (los textos congelados). Así la vista previa no se
// redibuja a cada tecla ni al borrar. Tests en previaLaminas.test.ts.

import type { Slide } from "../../../api/graficos";
import { clavePreview } from "../previewLaminaCoordinador";
import { conSlideMeta, leerSlideMeta } from "../slideMeta";

export type ModoPrevia = {
  /** El dibujo queda encendido al recorrer el informe; el lote dibuja las demás láminas en segundo plano. */
  todas: boolean;
  /** La única lámina con el dibujo encendido (sin "Todas"); se apaga al cambiar de lámina. */
  laminaId: string | null;
};

export const PREVIA_APAGADA: ModoPrevia = { todas: false, laminaId: null };

/** ¿La lámina `id` se ve como saldrá en el PowerPoint? */
export function previaActiva(p: ModoPrevia, id: string | null | undefined): boolean {
  return !!id && (p.todas || p.laminaId === id);
}

/** El botón "Previsualizar": enciende esta lámina; si ya se veía (sola o con "Todas"), vuelve a las maquetas. */
export function alternarPreviaLamina(p: ModoPrevia, id: string): ModoPrevia {
  return previaActiva(p, id) ? PREVIA_APAGADA : { todas: false, laminaId: id };
}

/** El botón "Todas": enciende el dibujo de todo el informe o, si ya estaba, vuelve a las maquetas. */
export function alternarPreviaTodas(p: ModoPrevia, id: string | null): ModoPrevia {
  return p.todas ? PREVIA_APAGADA : { todas: true, laminaId: id };
}

/** Al abrir otra lámina, la vista previa de una sola se apaga; "Todas" sigue. */
export function previaAlCambiarDeLamina(p: ModoPrevia, id: string | null): ModoPrevia {
  return p.laminaId !== null && p.laminaId !== id ? { ...p, laminaId: null } : p;
}

/** Los textos que se escriben en la lámina: el dibujo no se rehace por ellos mientras no se confirman. */
export const CAMPOS_TEXTO = ["titulo", "subtitulo", "texto", "fecha", "subtexto", "base", "nota", "pie", "etiqueta"] as const;

export type TextosLamina = { campos: Record<string, unknown>; antetitulo: unknown };

export function textosDe(slide: Slide): TextosLamina {
  const payload = (slide.payload ?? {}) as Record<string, unknown>;
  return {
    campos: Object.fromEntries(CAMPOS_TEXTO.map((c) => [c, payload[c]])),
    antetitulo: leerSlideMeta(slide).antetitulo,
  };
}

/** La lámina con estos textos en lugar de los suyos; el resto, igual. */
export function conTextos(slide: Slide, t: TextosLamina): Slide {
  const payload: Record<string, unknown> = { ...(slide.payload ?? {}) };
  for (const c of CAMPOS_TEXTO) {
    if (t.campos[c] === undefined) delete payload[c];
    else payload[c] = t.campos[c];
  }
  const conCampos = { ...slide, payload } as Slide;
  return conSlideMeta(conCampos, { antetitulo: typeof t.antetitulo === "string" ? t.antetitulo : undefined });
}

const sinTextos = (slide: Slide) => clavePreview(conTextos(slide, { campos: {}, antetitulo: undefined }));
const mismosTextos = (a: TextosLamina, b: TextosLamina) => clavePreview(a) === clavePreview(b);

/** La misma lámina, con otro texto y nada más cambiado: la edición que no redibuja con la vista previa encendida. */
export function soloCambianTextos(antes: Slide, despues: Slide): boolean {
  if (antes.id !== despues.id || antes === despues) return false;
  return !mismosTextos(textosDe(antes), textosDe(despues)) && sinTextos(antes) === sinTextos(despues);
}

/** La lámina que se manda a dibujar: con los textos congelados si los hay. */
export function laminaParaDibujo(slide: Slide, congelados: Record<string, TextosLamina>): Slide {
  const t = congelados[slide.id];
  return t ? conTextos(slide, t) : slide;
}

/** ¿El texto escrito ya es el del dibujo? (deshacer hasta el texto original no deja nada que confirmar) */
export function textosAlDia(slide: Slide, t: TextosLamina | undefined): boolean {
  return !t || mismosTextos(textosDe(slide), t);
}

/** Los campos cuyo texto escrito todavía no está en el dibujo, en el orden del panel ("antetitulo" incluido). */
export function camposSinConfirmar(slide: Slide, t: TextosLamina | undefined): string[] {
  if (!t) return [];
  const ahora = textosDe(slide);
  const distinto = (a: unknown, b: unknown) => String(a ?? "") !== String(b ?? "");
  return [
    ...(distinto(ahora.antetitulo, t.antetitulo) ? ["antetitulo"] : []),
    ...CAMPOS_TEXTO.filter((c) => distinto(ahora.campos[c], t.campos[c])),
  ];
}

/** La lámina lleva un párrafo propio (texto arriba, a la derecha o a la izquierda del gráfico). */
export function llevaParrafo(args: readonly { name: string }[] | undefined): boolean {
  return (args ?? []).some((a) => a.name === "texto");
}
