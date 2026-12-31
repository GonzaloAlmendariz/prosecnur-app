import type { GraficadorRef, PlanJson } from "../../api/graficos";
import { causaLlana } from "./causaLamina";
import { ACCION_RECARGAR_BORRADOR, CODIGO_BORRADOR_STALE, MENSAJE_CONFLICTO_BORRADOR } from "./conflictoBorrador";
import { nombreTipoLamina, rotuloLamina } from "./rotuloLamina";

// Interpreta errores crudos de R/prosecnur al exportar PPT/Word y los
// traduce a mensajes accionables. Si ningún patrón matchea, devuelve
// el error original envuelto en algo legible.
//
// Mantenemos la humanización en frontend (no en backend) para que los
// patrones sean fácil de iterar y se puedan cruzar con el plan actual
// (ej. inferir qué lámina / espacio causó el error). Los textos nombran la
// lámina con `rotuloLamina` («Lámina 3, “título”»), como el backend; el id
// viaja aparte en `slideRef.id`.
//
// Patrones cubiertos (80% de errores típicos):
//   - 'argument "var" is missing, with no default' → slot sin variable
//   - "object 'xxx' not found" (o `object '...' not found`) → variable
//     renombrada o borrada del instrumento
//   - "non-numeric argument to binary operator" → variable no numérica
//     usada en graficador que espera números (media, boxplot, etc.)
//   - "Graficador no registrado: xxx" → paquete prosecnur desactualizado
//   - E_GRAFICOS_CONSOLIDADO_DRAFT_STALE → otra pestaña o persona guardó el informe compartido (A7 H3)

export type HumanizedError = {
  message: string;
  hint?: string;
  slideRef?: { id: string; label: string };
  /** Falta un ícono del cliente: el aviso va con el botón que abre Íconos propios. */
  faltaIcono?: boolean;
  /** El error tal como llegó del motor, para copiar o mandar a soporte; nunca es el texto principal. */
  detalle?: string;
};

export function humanizeGraficosExportError(raw: string, plan: PlanJson): HumanizedError {
  // Quitar el prefijo legado "[E_CODE] " y el sufijo canónico " · E_CODE" del client.
  const detalle = raw.replace(/^\[[A-Z_]+\]\s*/, "").replace(/\s*·\s*(?:E_|HTTP_)[A-Z0-9_]+\s*$/, "").trim();
  // El código se mira en el crudo, antes de quitarle el sufijo: es la única marca segura del 409 de revisión vieja.
  if (raw.includes(CODIGO_BORRADOR_STALE) || raw.includes(MENSAJE_CONFLICTO_BORRADOR)) {
    return {
      message: MENSAJE_CONFLICTO_BORRADOR,
      hint: `Se usa "${ACCION_RECARGAR_BORRADOR}" en el aviso y se vuelve a exportar.`,
      ...(detalle ? { detalle } : {}),
    };
  }
  const causa = sinEnvolturaCallr(detalle);
  const h = humanizar(causa, plan);
  // El motor nombra la lámina que falló («Lámina 33 «título»: …», graficos_jobs.R): sin ese número, «Revisa la lámina
  // indicada» no indicaba ninguna y el analista buscaba entre 50 (Arte, 2026-10-20).
  const nombrada = h.slideRef ? null : laminaNombrada(causa, plan);
  if (nombrada) {
    const generico = h.message === MENSAJE_SIN_PATRON;
    // Además de dónde, por qué: la causa del rechazo en lenguaje llano, si el mensaje del motor tiene forma conocida.
    const porque = generico ? causaLlana(causa) : null;
    return {
      ...h,
      message: generico
        ? `${nombrada.label}: su gráfico no se puede dibujar ${porque ? `porque ${porque}` : "como está configurado"}, y el informe se detuvo ahí.`
        : h.message,
      hint: generico
        ? `Falta revisar ${porque ? "ese ajuste en " : ""}su gráfico; al previsualizar esa lámina se ve qué falla.`
        : h.hint,
      slideRef: nombrada,
      ...(detalle ? { detalle } : {}),
    };
  }
  return { ...h, ...(detalle ? { detalle } : {}) };
}

// Sin lámina nombrada no se pide «revisa la lámina indicada»: no hay ninguna indicada.
const MENSAJE_SIN_PATRON = "No se pudo generar el informe. Se puede intentar de nuevo.";

/** La lámina que el motor nombra en el error («Lámina 33 «…»: …», o «Sección 33» en el Word), si existe en el plan. */
export function laminaNombrada(msg: string, plan: PlanJson): { id: string; label: string } | null {
  const m = /(?:^|[\s:])(?:Lámina|Sección) (\d+)(?: «[^»]*»)?:/.exec(msg);
  if (!m) return null;
  const indice = Number(m[1]) - 1;
  const slide = plan.slides[indice];
  return slide ? { id: slide.id, label: rotuloLamina(slide, indice) } : null;
}

/**
 * El worker `callr` envuelve el error real: «! in callr subprocess. Caused by error: ! Base 'x': …». Para reconocerlo
 * hay que quedarse con la causa, sin los «!» de rlang.
 */
export function sinEnvolturaCallr(msg: string): string {
  const causa = /Caused by error[^:]*:\s*([\s\S]*)$/i.exec(msg);
  const texto = causa ? causa[1] : msg;
  return texto.replace(/^\s*!\s*/gm, "").replace(/\s+/g, " ").trim();
}

function humanizar(msg: string, plan: PlanJson): HumanizedError {
  // 0) Preguntas agrupadas por tema sin nombre de grupo ---------------------
  // «Base 'estudiantes': modo='var_cruce': cuando `vars` es lista, debe ser una lista nombrada.» (también el radar en
  // modo `box`): el gráfico compara grupos de preguntas y alguno quedó sin su tema.
  const gruposSinNombre = /(?:Base ['"`]([^'"`]+)['"`]:\s*)?(?:[\w.]+\()?modo\s*=\s*['"`]?(\w+)['"`]?\)?:\s*cuando `?vars`? es lista, debe ser una lista nombrada/i.exec(msg);
  if (gruposSinNombre) {
    const base = gruposSinNombre[1] ? ` de la base "${gruposSinNombre[1]}"` : "";
    const culprit = findSlideWithUnnamedGroups(plan, gruposSinNombre[2]);
    const donde = culprit ? `${culprit.slideLabel}: un gráfico` : "Un gráfico";
    return {
      message: `${donde}${base} compara grupos de preguntas, pero los grupos quedaron sin el nombre de su tema.`,
      hint: "Los grupos de preguntas se vuelven a armar en el gráfico, con un tema para cada uno.",
      slideRef: culprit ? { id: culprit.slideId, label: culprit.slideLabel } : undefined,
    };
  }

  // 1) argument "xxx" is missing ----------------------------------------
  const missingMatch = /argument "(\w+)" is missing, with no default/.exec(msg);
  if (missingMatch) {
    const argName = missingMatch[1];
    // Buscar el primer slide que tiene algún slot con un graficador
    // que referencia este arg (ej. `var` missing → primer graficador
    // donde args.var es undefined/"").
    const culprit = findSlideWithMissingArg(plan, argName);
    if (culprit) {
      return {
        message: `${culprit.slideLabel}: un gráfico quedó sin variable.`,
        hint: "La variable se elige en el espacio del gráfico de la lámina.",
        slideRef: { id: culprit.slideId, label: culprit.slideLabel },
      };
    }
    return {
      message: "Algún gráfico del informe quedó sin variable.",
      hint: "Falta revisar los espacios de gráfico de cada lámina: probablemente alguno quedó sin variable asignada.",
    };
  }

  // 2) object 'xxx' not found --------------------------------------------
  const notFoundMatch = /object ['"`](\w+)['"`] not found/.exec(msg);
  if (notFoundMatch) {
    const objName = notFoundMatch[1];
    const culprit = findSlideWithVariable(plan, objName);
    const where = culprit ? ` (usada en ${culprit.slideLabel})` : "";
    return {
      message: `La variable "${objName}" no existe en los datos cargados${where}.`,
      hint: "Puede que se haya renombrado en la carga o que se llame distinto en el formulario. Se cambia en el gráfico afectado.",
      slideRef: culprit ? { id: culprit.slideId, label: culprit.slideLabel } : undefined,
    };
  }

  // 3) non-numeric argument to binary operator --------------------------
  if (/non-numeric argument to binary operator/.test(msg)) {
    return {
      message: "Un gráfico que necesita números (media, rango, diagrama de caja) usa una variable que no es numérica.",
      hint: "Falta revisar los gráficos numéricos del informe: la variable tiene que ser un número entero o decimal.",
    };
  }

  // 4) Graficador desconocido -------------------------------------------
  const unknownGrafMatch = /Graficador no registrado:\s*(\S+)/.exec(msg);
  if (unknownGrafMatch) {
    return {
      message: "El informe usa un tipo de gráfico que esta versión de Prosecnur no reconoce.",
      hint: "Probablemente se importó un plan de una versión más nueva. Se actualiza la aplicación o se quita ese gráfico del informe.",
    };
  }

  // 5) needs at least N rows / zero-length / empty data ------------------
  if (/zero-length|needs at least|no cases in data|empty/i.test(msg)) {
    return {
      message: "Un gráfico quedó sin datos después de aplicar los filtros.",
      hint: "Falta revisar los filtros o el cruce del gráfico: probablemente dejan un subconjunto vacío.",
    };
  }

  // 6) Iconos de slides de población ------------------------------------
  const iconMissingMatch = /Icono no encontrado:\s*['"`]?([^'"`.]+)['"`]?/i.exec(msg);
  if (iconMissingMatch) {
    return {
      message: "Un ícono del informe ya no está disponible en el catálogo.",
      hint: "El ícono se vuelve a elegir en Gráficos, Formato, Íconos propios, o el campo se deja en (ninguno) para exportar sin ícono.",
      faltaIcono: true,
    };
  }

  // El backend nombra la lámina por su tipo visible: «La lámina «Objetivo con ícono» requiere un ícono.»
  // (router_graficos.R). Se acepta también la forma vieja «La slide 'p_slide_…' requiere un icono».
  const iconRequiredMatch = /La (?:lámina|slide) [«'"`]([^»'"`]+)[»'"`] requiere un [ií]cono/i.exec(msg);
  if (iconRequiredMatch) {
    return {
      message: `Una lámina "${labelForSlideType(iconRequiredMatch[1])}" necesita un ícono.`,
      hint: "Falta un PNG en Gráficos, Formato, Íconos propios. En las láminas de población puede quedar en (ninguno), pero esta plantilla lo requiere.",
      faltaIcono: true,
    };
  }

  if (/icono['"`]?\s+debe ser.*ppt_element|['"`]icono['"`]\s+debe ser.*ppt_element/i.test(msg)) {
    return {
      message: "Una lámina tiene un ícono vacío o inválido.",
      hint: "El campo se deja en (ninguno) para exportar sin ícono, o se selecciona un PNG subido en Gráficos, Formato, Íconos propios.",
      faltaIcono: true,
    };
  }

  // 7) cannot open file / file not found (casi siempre iconos) ----------
  if (/cannot open file|No such file or directory/.test(msg)) {
    return {
      message: "Un archivo referenciado por el plan no se pudo abrir.",
      hint: "Si usas láminas de población con íconos, verifica que los PNG estén subidos en Gráficos, Formato, Íconos propios.",
      faltaIcono: true,
    };
  }

  // Fallback: nunca el error crudo como texto principal; va en `detalle` ----
  return {
    message: MENSAJE_SIN_PATRON,
    hint: "Si se repite, copia el detalle técnico y envíalo a soporte.",
  };
}

function findSlideWithUnnamedGroups(plan: PlanJson, modo: string):
  | { slideId: string; slideLabel: string }
  | null {
  for (const [indice, slide] of plan.slides.entries()) {
    for (const v of Object.values(slide.payload as Record<string, unknown>)) {
      if (isGraficadorRef(v) && v.args?.modo === modo && Array.isArray(v.args?.vars)) {
        return { slideId: slide.id, slideLabel: rotuloLamina(slide, indice) };
      }
    }
  }
  return null;
}

function findSlideWithMissingArg(plan: PlanJson, argName: string):
  | { slideId: string; slideLabel: string; graficador: string }
  | null {
  for (const [indice, slide] of plan.slides.entries()) {
    const payload = slide.payload as Record<string, unknown>;
    for (const key of Object.keys(payload)) {
      const v = payload[key];
      if (isGraficadorRef(v)) {
        const args = v.args ?? {};
        const argVal = args[argName];
        if (argVal === undefined || argVal === null || argVal === "") {
          return {
            slideId: slide.id,
            slideLabel: rotuloLamina(slide, indice),
            graficador: v.graficador,
          };
        }
      }
    }
  }
  return null;
}

function findSlideWithVariable(plan: PlanJson, varName: string):
  | { slideId: string; slideLabel: string }
  | null {
  for (const [indice, slide] of plan.slides.entries()) {
    const payload = slide.payload as Record<string, unknown>;
    for (const key of Object.keys(payload)) {
      const v = payload[key];
      if (isGraficadorRef(v) && referencesVariable(v, varName)) {
        return { slideId: slide.id, slideLabel: rotuloLamina(slide, indice) };
      }
    }
  }
  return null;
}

function referencesVariable(graf: GraficadorRef, varName: string): boolean {
  const args = graf.args ?? {};
  for (const key of ["var", "cruces", "cruce"]) {
    if (args[key] === varName) return true;
  }
  const vars = args["vars"];
  if (Array.isArray(vars) && vars.includes(varName)) return true;
  return false;
}

function isGraficadorRef(v: unknown): v is GraficadorRef {
  return !!v && typeof v === "object" && "graficador" in (v as object);
}

/** El backend nuevo ya manda el nombre visible («Objetivo con ícono»); el viejo, el tipo interno `p_slide_*`. */
function labelForSlideType(tipo: string): string {
  return /^p_slide_/.test(tipo) ? nombreTipoLamina(tipo) : tipo;
}
