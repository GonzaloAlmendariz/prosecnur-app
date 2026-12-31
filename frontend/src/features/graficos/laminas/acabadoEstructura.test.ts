// Acabado de Láminas, oleada W2-A (2026-11-08): la ESTRUCTURA de la superficie. Guardas de fuente para que no vuelvan
// los botones hechos a mano (F1/F2), la X en tres dialectos, «Previsualizar» lleno ni el «Ajustar» nativo sin chevron.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => fs.readFileSync(path.join(dir, rel), "utf8");
const sinComentarios = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const listar = (sub: string, ext: RegExp) => fs.readdirSync(path.join(dir, sub))
  .filter((f) => ext.test(f) && !/\.test\./.test(f))
  .map((f) => path.join(sub, f));

/** Los TSX de la estructura de la superficie (los de W2-A). Las tarjetas (W2-B) quedan fuera a propósito. */
const PROPIOS = [
  "VisorLamina.tsx",
  "BarraLaminas.tsx",
  "InspectorLamina.tsx",
  "PanelAvisos.tsx",
  "AvisosLamina.tsx",
  "EditorAmplio.tsx",
  "LaminasWorkbench.tsx",
  "EstructuraInforme.tsx",
  "SelectorVistaEstructura.tsx",
  ...listar("guias", /\.tsx$/),
  ...listar("selectores", /\.tsx$/),
];

describe("W2-A: sin botones F1/F2 en la estructura de Láminas", () => {
  it.each(PROPIOS)("%s no usa .pulso-f6-boton, .pulso-f6-icono-boton ni .pulso-f6-texto-boton", (archivo) => {
    const src = sinComentarios(leer(archivo));
    expect(src).not.toMatch(/pulso-f6-(boton|icono-boton|texto-boton)\b/);
    expect(src).not.toMatch(/\bis-primario\b/);
  });
});

/** Todos los TSX de laminas/, en cualquier profundidad (W2-B: las tarjetas también). */
const todo = (sub = ""): string[] => fs.readdirSync(path.join(dir, sub), { withFileTypes: true }).flatMap((e) => {
  const rel = path.join(sub, e.name);
  if (e.isDirectory()) return todo(rel);
  return /\.tsx$/.test(e.name) && !/\.test\./.test(e.name) ? [rel] : [];
});

describe("W2-B: sin botones F1/F2 en todo laminas/", () => {
  const archivos = todo();
  it("recorre el árbol entero", () => {
    expect(archivos.length).toBeGreaterThan(150);
    expect(archivos).toContain(path.join("tarjetaGrafico", "IndicePlegables.tsx"));
  });
  it.each(archivos)("%s no usa F1/F2, is-primario ni un botón de ícono con caja", (archivo) => {
    const src = sinComentarios(leer(archivo));
    expect(src).not.toMatch(/pulso-f6-(boton|icono-boton|texto-boton)\b/);
    expect(src).not.toMatch(/\bis-primario\b/);
    // W3: el ícono es quieto por defecto; con caja sólo si pide tone="framed".
    expect(src).not.toMatch(/variant="icon"[^>]*tone="framed"/);
    expect(src).not.toMatch(/subpestanas\/Segmentado"/);
  });
  it("las hojas de laminas/ no definen F1/F2 (sólo el bloque heredado de laminasWorkbench.css, para fuera de Láminas)", () => {
    const hojas = (sub = ""): string[] => fs.readdirSync(path.join(dir, sub), { withFileTypes: true }).flatMap((e) => {
      const rel = path.join(sub, e.name);
      return e.isDirectory() ? hojas(rel) : e.name.endsWith(".css") && rel !== "laminasWorkbench.css" ? [rel] : [];
    });
    for (const h of hojas()) expect(sinComentarios(leer(h)), h).not.toMatch(/pulso-f6-(boton|icono-boton|texto-boton)\b/);
  });
});

describe("W2-B: cierre y acabado de las tarjetas", () => {
  it.each(["diferencias/PorQuePopover.tsx", "diferencias/RevisionDiferenciasPanel.tsx", "mazoResumen/EdicionReglaMazo.tsx", "propuestaResumen/PropuestaResumen.tsx"])(
    "%s cierra con CabeceraPanel y no pinta una X de cierre propia", (archivo) => {
      const src = sinComentarios(leer(archivo));
      expect(src).toMatch(/<CabeceraPanel\b/);
      // La X de «no cumple» de una condición es un ícono de estado, no un cierre: se mira la X dentro de un botón.
      expect(src).not.toMatch(/<PulsoButton[^>]*aria-label="Cerrar[^>]*>\s*<X\b/);
      expect(src).not.toMatch(/aria-label=\{?["`]Cerrar[^>]*>\s*<X\b/);
    });
  it("la propuesta cierra con Escape", () => {
    expect(sinComentarios(leer("propuestaResumen/PropuestaResumen.tsx"))).toMatch(/e\.key !== "Escape"[\s\S]{0,80}cerrar\(\)/);
  });
  it("la tarjeta abierta no lleva anillo de 2 px y el antetítulo del grupo no va en el acento", () => {
    const insp = sinComentarios(leer("inspectorLamina.css"));
    // G4 (pulido): la ranura ya no es una caja dentro del inspector; ni borde ni anillo propios.
    const ranura = insp.slice(insp.indexOf(".pulso-f6-ranura {"), insp.indexOf("}", insp.indexOf(".pulso-f6-ranura {")));
    expect(ranura).not.toMatch(/border:|box-shadow/);
    expect(insp).not.toContain(".pulso-f6-ranura.is-abierta {");
    const datos = sinComentarios(leer("datosGrafico.css"));
    const titulo = datos.slice(datos.indexOf(".pulso-f6-grupo-titulo {"), datos.indexOf("}", datos.indexOf(".pulso-f6-grupo-titulo {")));
    // G4 (hallazgo 17): el rótulo de sección va en castellano normal, en el color del texto (neutro, nunca el acento).
    expect(titulo).toMatch(/color: var\(--pulso-text(-faint|-soft)?\)/);
    expect(titulo).not.toContain("--module-accent");
    expect(titulo).not.toMatch(/text-transform:\s*uppercase/);
  });
  it("«Usar» de la comparación es secundario", () => {
    const src = sinComentarios(leer("selectores/VistaComparar.tsx"));
    const i = src.indexOf("data-usar-comparada");
    expect(src.slice(src.lastIndexOf("<PulsoButton", i), i)).toContain('variant="secondary"');
  });
});

describe("W2-A: jerarquía de la barra del visor", () => {
  const visor = sinComentarios(leer("VisorLamina.tsx"));
  const barra = visor.slice(visor.indexOf('<header ref={barraRef} className="pulso-f6-visor-barra"'), visor.indexOf("</header>"));

  it("«+ Lámina» es el único primario de la barra", () => {
    expect(barra.match(/variant="primary"/g)).toHaveLength(1);
    expect(barra).toMatch(/variant="primary" className="pulso-f6-visor-insertar"/);
  });

  it("Estructura, Previsualizar y Ajustes son secundarios con aria-pressed", () => {
    for (const nombre of ['aria-label="Estructura"', 'className="pulso-f6-previsualizar"', 'aria-label="Ajustes"']) {
      const i = barra.indexOf(nombre);
      expect(i).toBeGreaterThan(-1);
      const boton = barra.slice(barra.lastIndexOf("<PulsoButton", i), barra.indexOf(">", i));
      expect(boton).toContain('variant="secondary"');
      expect(boton).toContain("aria-pressed=");
    }
  });

  it("‹ › son íconos quietos; «Ajustar» es PulsoSelect, no un select nativo", () => {
    for (const nombre of ["Lámina anterior", "Lámina siguiente"]) {
      const i = visor.indexOf(`aria-label="${nombre}"`);
      const boton = visor.slice(visor.lastIndexOf("<PulsoButton", i), i);
      expect(boton).toContain('variant="icon"');
      expect(boton).toContain('tone="quiet"');
    }
    expect(barra).toMatch(/<PulsoSelect[\s\S]*ariaLabel="Zoom de la lámina"/);
    expect(visor).not.toMatch(/<select\b/);
  });

  it("«Previsualizar» ya no se pinta lleno con el acento", () => {
    expect(sinComentarios(leer("visorLamina.css"))).not.toMatch(/pulso-f6-previsualizar\[aria-pressed="true"\]/);
  });
});

describe("W2-A: una sola gramática de cierre", () => {
  it.each(["InspectorLamina.tsx", "PanelAvisos.tsx", "EstructuraInforme.tsx", "EditorAmplio.tsx", "guias/BotonGuias.tsx"])(
    "%s usa CabeceraPanel y no pinta una X propia",
    (archivo) => {
      const src = sinComentarios(leer(archivo));
      expect(src).toMatch(/<CabeceraPanel\b/);
      expect(src).not.toMatch(/<X\b/);
    },
  );

  it("W3: el selector usa la cabecera del kit con antetítulo y título de Radix, sin X ni cabecera propias", () => {
    const src = sinComentarios(leer("selectores/DialogoSelector.tsx"));
    expect(src).toMatch(/<CabeceraPanel\b[\s\S]*enDialogo[\s\S]*antetitulo=/);
    expect(src).toMatch(/etiquetaCerrar="Cerrar sin cambiar"/);
    expect(src).not.toMatch(/<BotonCerrar\b|<Dialog\.Title\b|<X\b/);
    const css = sinComentarios(leer("selectores/selectores.css"));
    expect(css).not.toMatch(/pulso-f6-selector-cerrar|--pulso-f6-selector-antetitulo-lh/);
  });

  it("«Listo» y la X no conviven en el editor amplio: queda la X", () => {
    const src = sinComentarios(leer("EditorAmplio.tsx"));
    expect(src).not.toMatch(/>Listo</);
    expect(src).toMatch(/onCerrar=\{cerrar\}/);
  });

  it("«Cambiar lámina» se distingue del «Cambiar» del gráfico", () => {
    expect(leer("InspectorLamina.tsx")).toMatch(/>\s*Cambiar lámina\s*</);
  });
});

describe("W2-A: acabado común de controles", () => {
  const css = sinComentarios(leer("laminasWorkbench.css"));

  it("un solo lenguaje de pulsado: tinte del acento con su borde", () => {
    const i = css.indexOf('.pulso-button.pulso-button--secondary:is([aria-pressed="true"]');
    expect(i).toBeGreaterThan(-1);
    const cuerpo = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
    expect(cuerpo).toContain("var(--module-accent-border)");
    expect(cuerpo).toContain("var(--module-accent-soft)");
  });

  // W3: el deshabilitado honesto, el anillo único y el hover sin sombra ni salto pasaron al kit; Láminas no los repite.
  const kit = sinComentarios(leer("../../../components/kit-buttons.css"));
  const tema = sinComentarios(leer("../../../app/theme.css"));

  it("W3: deshabilitado honesto en el kit (tokens de control deshabilitado, sin opacidad), no en Láminas", () => {
    const i = kit.indexOf(".pulso-button:is(.pulso-button--primary, .pulso-button--secondary):is(:disabled, [aria-disabled=\"true\"])");
    expect(i).toBeGreaterThan(-1);
    const cuerpo = kit.slice(kit.indexOf("{", i) + 1, kit.indexOf("}", i));
    expect(cuerpo).toContain("opacity: 1");
    expect(cuerpo).toContain("var(--pulso-control-disabled-bg)");
    expect(cuerpo).toContain("var(--pulso-control-disabled-fg)");
    expect(cuerpo).toContain("var(--pulso-control-disabled-border)");
    expect(css).not.toContain(':is(:disabled, [aria-disabled="true"])');
  });

  it("W3: un solo anillo de foco y sin halo en el kit; Láminas no neutraliza sombras ni saltos de PulsoButton", () => {
    const i = tema.indexOf(".pulso-button:focus-visible {");
    const cuerpo = tema.slice(tema.indexOf("{", i) + 1, tema.indexOf("}", i));
    expect(cuerpo).toContain("outline: var(--mov-foco)");
    expect(cuerpo).toContain("box-shadow: none");
    expect(cuerpo).not.toMatch(/0 0 0 3px/);
    expect(css).not.toMatch(/\.pulso-button:is\([^)]*\)(:hover:not\(:disabled\)|:focus-visible) \{/);
    expect(css).not.toMatch(/\.pulso-button:hover:not\(:disabled\):not\(:active\)/);
  });
});

/** R9-1: los árboles de graficos/ que se abren desde Láminas (editor amplio de multiapiladas, índice, barra extra, …). */
const ALCANZADOS = [
  "../BarraExtraControl.tsx",
  "../BarraExtraBloque.tsx",
  ...todo("../multiapiladas"),
  ...todo("../indice"),
  ...todo("../temasEquivalentes"),
  ...todo("../armarDesde"),
  ...todo("../subpestanas"),
];

describe("R9-1: sin F1/F2 en lo que Láminas abre fuera de laminas/", () => {
  it("recorre multiapiladas/, indice/ y los demás", () => {
    expect(ALCANZADOS).toContain(path.join("../multiapiladas", "TemasPorPublico.tsx"));
    expect(ALCANZADOS).toContain(path.join("../indice", "EditorIndice.tsx"));
  });
  it.each(ALCANZADOS)("%s no usa F1/F2, is-primario, .pulso-icon ni un botón de ícono con caja", (archivo) => {
    const src = sinComentarios(leer(archivo));
    expect(src).not.toMatch(/pulso-f6-(boton|icono-boton|texto-boton)\b/);
    expect(src).not.toMatch(/\bis-primario\b/);
    expect(src).not.toMatch(/className="pulso-icon\b/);
    // W3: el ícono es quieto por defecto; con caja sólo si pide tone="framed".
    expect(src).not.toMatch(/variant="icon"[^>]*tone="framed"/);
    expect(src).not.toMatch(/subpestanas\/Segmentado"/);
    expect(src).not.toMatch(/ButtonStyle\b/);
  });
  it("multiapiladas.css no trae su segmentado propio ni deshabilita con opacidad", () => {
    const css = sinComentarios(leer("../multiapiladas/multiapiladas.css"));
    expect(css).not.toMatch(/pulso-mapi-segmento/);
    expect(css).not.toMatch(/opacity:\s*\.\d/);
    expect(css).not.toMatch(/border-radius:\s*(6|7|10|12)px/);
  });
  it("qué es cada barra se elige con RadioSegmentado; cada pregunta elegida dice su público", () => {
    expect(sinComentarios(leer("../multiapiladas/SelectorTipoBarra.tsx"))).toMatch(/<RadioSegmentado<TipoBarra>[\s\S]*deshabilitada:/);
    expect(sinComentarios(leer("../preguntas/FilasDePreguntas.tsx"))).toMatch(/conPublico && source \? nombrePublico\(source\)/);
  });
  it("las multiapiladas se editan en el panel, con la lámina a la vista: el panel ancho queda para los filtros", () => {
    expect(sinComentarios(leer("DatosGrafico.tsx"))).toMatch(/<EditorMultiapiladas\b/);
    expect(sinComentarios(leer("EditorAmplio.tsx"))).not.toMatch(/ultiapiladas/);
  });
});

describe("R9-5: los títulos de las cabeceras no se recortan por sus acciones", () => {
  it("Estructura lleva la cuenta de subtítulo y «Cerrar todo» en la fila de la búsqueda", () => {
    const src = sinComentarios(leer("EstructuraInforme.tsx"));
    const cabecera = src.slice(src.indexOf("<CabeceraPanel"), src.indexOf("/>", src.indexOf("<CabeceraPanel")));
    expect(cabecera).toContain("subtitulo=");
    expect(cabecera).not.toContain("acciones=");
    const busca = src.slice(src.indexOf('className="pulso-f6-estructura-busca"'), src.indexOf("{acciones}"));
    expect(busca).toMatch(/Cerrar todo/);
  });
  it("Avisos deja «Siguiente sin título» en un ícono con nombre", () => {
    const src = sinComentarios(leer("PanelAvisos.tsx"));
    expect(src).toMatch(/variant="icon" tone="quiet" className="pulso-f6-avisos-sin-titulo" aria-label="Siguiente lámina sin título"/);
  });
});

describe("R9-7: «Armar desde un plan sugerido» en el dialecto del kit", () => {
  const src = sinComentarios(leer("../SuggestedPlanButton.tsx"));
  const popover = src.slice(src.indexOf('className="pulso-gv2-suggest-popover"'));
  it("cabecera del kit con la X; sin «Cancelar» al pie", () => {
    expect(popover).toMatch(/<CabeceraPanel\b[\s\S]*onCerrar=\{cerrarDevolviendoFoco\}/);
    expect(popover).not.toMatch(/>\s*Cancelar\s*</);
    expect(popover).not.toMatch(/<X\b/);
  });
  it("los tres segmentados son RadioSegmentado y las acciones PulsoButton con un solo primario", () => {
    expect(popover.match(/<RadioSegmentado\b/g)).toHaveLength(3);
    expect(popover).not.toMatch(/role="radiogroup"/);
    expect(popover.match(/variant="primary"/g)).toHaveLength(1);
    expect(popover).not.toMatch(/<button\b/);
  });
});

describe("R9-8: la maqueta no muestra un título generado como real", () => {
  it("sin título escrito pinta el marcador «Título» atenuado, nunca el enunciado", () => {
    const src = sinComentarios(leer("MaquetaLamina.tsx"));
    expect(src).toMatch(/const tituloVisible = tituloDeLamina\(slide\.payload\) \|\| <span className="is-vacio">Título<\/span>;/);
    expect(src).not.toMatch(/\btituloQueSale\(/);
  });
  it("el recorte a dos renglones no deja asomar el tercero por el relleno", () => {
    const css = sinComentarios(leer("maquetaLamina.css"));
    expect(css).toMatch(/\.pulso-f6-maqueta-zona\.pulso-f6-maqueta-titulo \{\s*padding-block: 0;/);
  });
});

describe("R9-10: el mazo del resumen, en lo que se resuelve dentro de Láminas", () => {
  it("el deshabilitado honesto y el anillo único alcanzan al mazo (portal fuera del host)", () => {
    const css = sinComentarios(leer("laminasWorkbench.css"));
    const i = css.indexOf(':is(:disabled, [aria-disabled="true"])');
    expect(css.slice(css.lastIndexOf("\n", i), i)).toContain(".pulso-f6-mazo");
  });
  it("el asa mide 28 con el radio de control", () => {
    const css = sinComentarios(leer("mazoResumen/mazoResumen.css"));
    const asa = css.slice(css.indexOf(".pulso-f6-mazo-asa {"), css.indexOf("}", css.indexOf(".pulso-f6-mazo-asa {")));
    expect(asa).toContain("height: var(--pulso-control-height-sm)");
    expect(asa).toContain("border-radius: var(--pulso-control-radius)");
    expect(css).not.toMatch(/border-radius:\s*5px/);
  });
});

describe("R9-13: el antetítulo «Lámina de resumen» no va en el acento", () => {
  it.each(["selectores/selectores.css", "inspectorLamina.css"])("%s no pinta la clase «resumen» con --module-accent", (hoja) => {
    const css = sinComentarios(leer(hoja));
    expect(css).not.toMatch(/\[data-clase-tarjeta="resumen"\][^{]*\{[^}]*--module-accent/);
  });
});

describe("R9-14 y G2 (19-12): el vacío del informe tiene un solo primario, «Agregar lámina»", () => {
  it("sin plantilla ni plan sugerido ni resumen ejecutivo; el estilo de cliente es secundario", () => {
    const src = sinComentarios(leer("AccionesInformeVacio.tsx"));
    expect(src.match(/variant="primary"/g)).toHaveLength(1);
    expect(src).toMatch(/variant="primary" onClick=\{onAgregar\}/);
    expect(src).toMatch(/variant="secondary" onClick=\{irAlEstilo\}/);
    expect(src).not.toMatch(/BotonArmarDesdeVacio|resumen/i);
    expect(sinComentarios(leer("LaminasWorkbench.tsx"))).not.toMatch(/Armar el resumen ejecutivo/);
  });
});

describe("R9-15: el cuerpo del inspector vuelve arriba al cambiar de lámina", () => {
  it("un efecto sobre slide.id lleva el scroll a 0", () => {
    const src = sinComentarios(leer("InspectorLamina.tsx"));
    expect(src).toMatch(/useLayoutEffect\(\(\) => \{\s*if \(cuerpoRef\.current\) cuerpoRef\.current\.scrollTop = 0;\s*\}, \[slide\.id, activo\]\);/);
    expect(src).toMatch(/ref=\{cuerpoRef\}\s*className="pulso-f6-inspector-cuerpo"/);
  });
});

describe("R9-16: una acción, una vez", () => {
  it("«Cambiar de lámina…» sale de Composición; queda «Cambiar lámina» en la cabecera", () => {
    expect(sinComentarios(leer("SeccionComposicion.tsx"))).not.toMatch(/Cambiar de lámina/);
    expect(leer("InspectorLamina.tsx")).toMatch(/>\s*Cambiar lámina\s*</);
  });
  it("con el enlace «Lámina N» el aviso no repite su rótulo", () => {
    const src = sinComentarios(leer("PanelAvisos.tsx"));
    expect(src).toMatch(/posicionDe\.has\(i\.slideId\) \? avisoDentroDeLamina\(i\.message\) : i\.message/);
    expect(src).toMatch(/avisoDentroDeLamina\(avisoConLaminaActual\(a, posicionDe\.get\(m\.slideId\)\)\)/);
  });
  it("la falta de «Dividir por» con regla se dice una vez (en la regla)", () => {
    expect(sinComentarios(leer("brecha/BrechaEntreGrupos.tsx"))).toMatch(/faltaEnTarjeta === FALTA_CRUCE && conReglaDePreguntas \? null : faltaEnTarjeta/);
  });
});

describe("R9-18: el segmentado del selector lleva el radio único de control", () => {
  it("controlModo.css: radio 8, riel surface-3, pulgar del segmentado del kit", () => {
    const css = sinComentarios(leer("selectores/controlModo.css"));
    const raiz = css.slice(css.indexOf(".pulso-f6-modo.pulso-gliding-tab-list {"), css.indexOf("}", css.indexOf(".pulso-f6-modo.pulso-gliding-tab-list {")));
    expect(raiz).toContain("border-radius: var(--pulso-control-radius)");
    expect(raiz).toContain("background: var(--pulso-surface-3)");
    expect(raiz).toContain("--pulso-gliding-indicator-border: var(--pulso-border)");
    expect(raiz).toContain("--pulso-gliding-indicator-shadow: var(--pulso-shadow-low)");
    expect(css).not.toContain("var(--pulso-radius-card)");
  });
});

describe("R10-1: sin botones F1/F2 en vistaGeneral/", () => {
  const vg = (sub = ""): string[] => fs.readdirSync(path.join(dir, "..", "vistaGeneral", sub), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(sub, e.name);
    if (e.isDirectory()) return vg(rel);
    return /\.(tsx|css)$/.test(e.name) && !/\.test\./.test(e.name) ? [path.join("..", "vistaGeneral", rel)] : [];
  });
  const archivos = vg();
  it("recorre la carpeta entera", () => {
    expect(archivos).toContain(path.join("..", "vistaGeneral", "VistaGeneral.tsx"));
    expect(archivos).toContain(path.join("..", "vistaGeneral", "vistaGeneral.css"));
  });
  it.each(archivos)("%s no usa F1/F2, is-primario ni un botón de ícono con caja", (archivo) => {
    const src = sinComentarios(leer(archivo));
    expect(src).not.toMatch(/pulso-f6-(boton|icono-boton|texto-boton)\b/);
    expect(src).not.toMatch(/\bis-primario\b/);
    // W3: el ícono es quieto por defecto; con caja sólo si pide tone="framed".
    expect(src).not.toMatch(/variant="icon"[^>]*tone="framed"/);
  });
  it("el vacío de la Vista general tiene un solo primario: «Ver en lista» es secundario y navega (K4)", () => {
    const src = sinComentarios(leer("../vistaGeneral/VistaGeneral.tsx"));
    const vacio = src.slice(src.indexOf("if (!slides.length)"), src.indexOf("let indiceCapitulo"));
    expect(vacio).toContain("<BotonArmarDesdeVacio />");
    expect(vacio).not.toMatch(/variant="primary"/);
    expect(vacio).toMatch(/<PulsoButton variant="secondary" nav [^\n]*>Ver en lista<\/PulsoButton>/);
  });
  it("el «Eliminar» final del diálogo es el rojo relleno y «Cancelar» es secundario", () => {
    const src = sinComentarios(leer("../vistaGeneral/ConfirmarEliminar.tsx"));
    // R11-7: al pie de un diálogo, lg (36).
    expect(src).toMatch(/<PulsoButton variant="danger" size="lg" confirm onClick=\{onConfirmar\}>/);
    expect(src).toMatch(/<Dialog\.Close asChild>\s*<PulsoButton ref=\{cancelarRef\} variant="secondary" size="lg">Cancelar<\/PulsoButton>/);
  });
});

describe("W3-9: el mazo y el emparejado heredan la cabecera del Dialog del kit", () => {
  it.each(["emparejado/RevisarEmparejado.tsx"])("%s no pinta X, cabecera ni closeLabel propios", (archivo) => {
    const src = sinComentarios(leer(archivo));
    expect(src).not.toMatch(/<X\b|<BotonCerrar\b|<CabeceraPanel\b|closeLabel=|>Listo</);
  });

  it.each(["mazoResumen/mazoResumen.css", "emparejado/emparejado.css"])("%s no parchea la cabecera, el título ni la X del diálogo", (hoja) => {
    const css = sinComentarios(leer(hoja));
    expect(css).not.toMatch(/pulso-dialog__(head|title|subtitle|close|tile)|pulso-cerrar|pulso-cabecera-panel__(titulo|cerrar)/);
  });
});

