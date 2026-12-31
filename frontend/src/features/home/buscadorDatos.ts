// Preguntas de los cuestionarios y casos del corte para el buscador. Se piden al escribir, no al abrir.

import { useEffect, useRef, useState } from "react";
import { apiBuscarCaso, type CasoHallado } from "../../api/buscarCaso";
import { apiXlsformFormGet, apiXlsformFormsList } from "../../api/xlsformEditor";
import { nodoPorClave } from "../../lib/navegacion/manifiesto";
import { palabrasDe, puntajeDe } from "../../lib/navegacion/paleta";
import { fechaCorta } from "../../lib/formatoFecha";

export type PreguntaBuscable = { formId: string; formulario: string; codigo: string; texto: string };
export type Hallazgo = { id: string; label: string; detalle: string; href: string };

const SIN_TEXTO = /^(begin|end)[ _]/i;

async function leerPreguntas(): Promise<PreguntaBuscable[]> {
  const { forms } = await apiXlsformFormsList();
  const salida: PreguntaBuscable[] = [];
  for (const f of forms) {
    const survey = (await apiXlsformFormGet(f.id).catch(() => null))?.form?.workbook.survey;
    if (!survey) continue;
    const columna = (patron: RegExp) => survey.columns.findIndex((c) => patron.test(c));
    const [tipo, nombre, etiqueta] = [columna(/^type$/i), columna(/^name$/i), columna(/^label(::|$)/i)];
    for (const fila of survey.rows) {
      const texto = (fila[etiqueta] ?? "").replace(/<[^>]*>|[*_]{2}/g, "").replace(/\s+/g, " ").trim();
      const codigo = (fila[nombre] ?? "").trim();
      if (texto && codigo && !SIN_TEXTO.test(fila[tipo] ?? "")) salida.push({ formId: f.id, formulario: f.name, codigo, texto });
    }
  }
  return salida;
}

export function buscarPreguntas(preguntas: readonly PreguntaBuscable[], consulta: string, limite = 5): Hallazgo[] {
  const base = nodoPorClave("editor-xlsform/formularios/constructor")?.href ?? "/editor-xlsform";
  const varios = new Set(preguntas.map((p) => p.formId)).size > 1;
  const palabras = palabrasDe(consulta);
  return preguntas
    .flatMap((p) => { const puntos = puntajeDe(palabras, `${p.texto} ${p.codigo}`); return puntos === null ? [] : [{ p, puntos }]; })
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, limite)
    .map(({ p }) => ({
      id: `pregunta:${p.formId}:${p.codigo}`,
      label: p.texto,
      detalle: varios ? p.formulario : p.codigo,
      href: `${base}${base.includes("?") ? "&" : "?"}form_id=${encodeURIComponent(p.formId)}&foco=${encodeURIComponent(p.codigo)}`,
    }));
}

/** Dónde se abre una respuesta en cada tipo de estudio. Aulas no lista respuestas por código. */
export function hrefDelCaso(familia: string | null | undefined, c: CasoHallado): string | null {
  const ir = (clave: string, foco: string) => {
    const href = nodoPorClave(clave)?.href;
    return href && foco ? `${href}&foco=${encodeURIComponent(foco)}` : null;
  };
  if (familia === "telefonico") return ir("monitoreo/telefonico/control/respuestas", c.codigo);
  if (familia === "acreditacion") return ir("monitoreo/acreditacion/control/respuestas", c.respuesta);
  if (familia === "territorial") return ir("monitoreo/territorial/control/recorrido", c.responsable && c.fecha ? `${c.responsable}:${c.fecha}` : "");
  return null;
}

/** Un código lleva alguna cifra y no tiene espacios: un nombre de vista no consulta el corte. */
export const pareceCodigo = (consulta: string): boolean => /^\S{3,}$/.test(consulta.trim()) && /\d/.test(consulta);

export function useDatosDelBuscador(consulta: string, familia: string | null | undefined): { preguntas: Hallazgo[]; casos: Hallazgo[] } {
  const [todas, setTodas] = useState<PreguntaBuscable[]>([]);
  const [hallados, setHallados] = useState<{ consulta: string; casos: Hallazgo[] }>({ consulta: "", casos: [] });
  const pedidas = useRef(false);
  const limpia = consulta.trim();
  const conTexto = limpia.length >= 3;

  useEffect(() => {
    if (!conTexto || pedidas.current) return;
    pedidas.current = true;
    leerPreguntas().then(setTodas, () => { pedidas.current = false; });
  }, [conTexto]);

  useEffect(() => {
    if (!familia || !pareceCodigo(limpia)) return undefined;
    const control = new AbortController();
    const espera = setTimeout(() => {
      apiBuscarCaso(limpia, control.signal).then((casos) => setHallados({
        consulta: limpia,
        casos: casos.flatMap((c) => {
          const href = hrefDelCaso(familia, c);
          return href ? [{ id: `caso:${c.respuesta}`, label: `Respuesta ${c.codigo}`, detalle: [c.responsable === c.codigo ? "" : c.responsable, fechaCorta(c.fecha)].filter(Boolean).join(", "), href }] : [];
        }),
      }), () => undefined);
    }, 250);
    return () => { clearTimeout(espera); control.abort(); };
  }, [familia, limpia]);

  return {
    preguntas: conTexto ? buscarPreguntas(todas, limpia) : [],
    casos: hallados.consulta === limpia ? hallados.casos : [],
  };
}
