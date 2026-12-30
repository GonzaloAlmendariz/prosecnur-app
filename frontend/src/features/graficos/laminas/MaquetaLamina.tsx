// Maqueta de la lámina: lo que el visor muestra sin pedir la vista previa del motor. Cada gráfico ocupa su ranura real
// (la composición del tipo de lámina) con su FICHA VISUAL (contrato docs/qa/contrato-maqueta-lamina-2026-10-13.md): qué
// gráfico es, su dibujo con la configuración, preguntas, públicos, leyenda y ajustes; los textos son los de la lámina. Todo es seleccionable, igual que sobre la imagen: un gráfico abre su tarjeta y un texto, su
// campo. No necesita LibreOffice, así que abrir una lámina nunca obliga a esperar.

import { dependenciaDe, quienesPorDefecto } from "./DependenciaLamina";
import { useMemo, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import type { Slide } from "../../../api/graficos";
import { ComposicionLamina } from "../iconos/ComposicionLamina";
import { composicionDe } from "../iconos/composicion";
import { IconoTipo } from "../iconos/IconoTipo";
import { LAMINA_PULGADAS } from "../iconos/composicion";
import { graficadorDisplayName } from "../graficadorDisplay";
import { fichaRetirado } from "../retirados";
import { SLIDE_GRAF_SLOTS, usePlanStore } from "../store";
import { useGraficosRegistry } from "../useGraficosRegistry";
import { useVariablesConIndicadores } from "./useVariablesConIndicadores";
import type { LaminaEnEstructura } from "./modeloEstructura";
import { baseAutomatica, nBaseDeLamina, ranurasDeMaqueta } from "./modeloMaqueta";
import { useNBaseFiltrada } from "./maqueta/useNBaseFiltrada";
import { formatoConteo } from "../../../lib/formatoNumero";
import { fichaDeRanura, TTB_SIN_RESPUESTAS } from "./maqueta/fichaModelo";
import { nombreGraficoEnFicha, nombreTipoEnFicha } from "./maqueta/nombreEnFicha";
import { FichaRanura } from "./maqueta/FichaRanura";
import { ConceptoRanura } from "./maqueta/concepto/ConceptoRanura";
import { tieneDibujo } from "./maqueta/concepto/escenaConcepto";
import { faltaEnGrafico } from "./faltaLamina";
import { conSubtitulo } from "./maqueta/subtituloMaqueta";
import { avisoDeDisposicion, avisoSinCifras, dibujaLaCaja, lineaDelGrafico, subtituloDeLamina } from "./maqueta/concepto/textosMaqueta";
import { useAnchoHoja } from "./maqueta/concepto/useAnchoHoja";
import { usePublicarDibujos } from "./editorGrafico/graficoEnEdicion";
import { useCifrasMaqueta } from "./maqueta/concepto/useCifrasMaqueta";
import { AvisoMaqueta } from "./maqueta/AvisoMaqueta";
import { ParrafoMaqueta, unionDeRects, zonaParrafo } from "./maqueta/ParrafoMaqueta";
import { llevaParrafo } from "./previaLaminas";
import { filasQueHabilitan, LlaveDependencia } from "./maqueta/LlaveDependencia";
import { useConteosMaqueta } from "./maqueta/useConteosMaqueta";
import { firmaReglaDeRanura } from "./maqueta/reglaDeRanura";
import { useTotalesRegla } from "./reglaPreguntas/useConteoRegla";
import { useGraficosReportScope } from "../reportScope";
import { datosEstructura } from "./maqueta/datosEstructura";
import { varianteDe } from "./selectores/tiposLamina";
import { camposTextoDe, ZonasTextoLamina, zonasPortada, type CampoTextoLamina } from "./ZonasTextoLamina";
import { tituloDeLamina } from "../rotuloLamina";
import { antetituloQueSale, useAntetituloSeccionActivo } from "./antetituloQueSale";
import { leerSlideMeta } from "../slideMeta";
import { useTituloEnLienzo } from "./modeloTituloLienzo";
import { TituloEnLienzo } from "./TituloEnLienzo";
import { disposicionDe } from "./disposicion/modeloDisposicion";
import { useFormatoVigente } from "../formato/useFormatos";
import { LaminaDeFormato } from "../formato/LaminaDeFormato";
import { estructuraDelFormato } from "./maqueta/estructuraDelFormato";
import { textoBase, TINTA_SECUNDARIA, type AparienciaFormato, type LogoFormato } from "../formato/modeloFormato";
import "../plantillas/marcasPlantilla.css";
import "./maquetaLamina.css";

const LOGO: Readonly<Record<LogoFormato, string>> = {
  pulso: "/logos-estandar/pulso.png",
  pucp: "/logos-estandar/pucp.png",
  unhcr: "/logos-estandar/unhcr.png",
};

/** El marco de la lámina con el formato vigente (revamp del formato, escena 4): fondo, letra y título. */
function varsMarco(f: AparienciaFormato): CSSProperties {
  const t = f.lamina.titulo;
  return {
    "--maqueta-fondo": f.lamina.fondo,
    "--maqueta-letra": `${f.letra}, Helvetica, Arial, sans-serif`,
    "--maqueta-titulo-color": t.color,
    "--maqueta-titulo-peso": t.negrita ? 700 : 400,
    "--maqueta-titulo-barra": t.barra ?? "transparent",
    "--maqueta-principal": f.graf.principal,
    "--maqueta-tinta": f.graf.cifras,
    "--maqueta-base-color": f.lamina.base.modelo === "corto" ? TINTA_SECUNDARIA : "var(--plantilla-marca-lamina-texto)",
  } as CSSProperties;
}

/** Logos, línea del pie y número de lámina donde los pone el formato; no capturan clics. */
function MarcoDelFormato({ f, posicion }: { f: AparienciaFormato; posicion: number }) {
  const L = f.lamina;
  const cliente = L.logoCliente.logo && L.logoCliente.lugar !== "ninguno" ? L.logoCliente : null;
  const pie = L.logoCasa === "pie-izq" || cliente?.lugar === "pie-der" || L.pieLinea || L.pagina;
  return (
    <>
      {L.logoCasa === "arriba-der" && <img className="pulso-f6-maqueta-logo-arriba" src={LOGO.pulso} alt="" aria-hidden="true" draggable={false} />}
      {cliente?.logo && cliente.lugar === "arriba-der" && (
        <img className={`pulso-f6-maqueta-logo-arriba${L.logoCasa === "arriba-der" ? " is-segundo" : ""}`} src={LOGO[cliente.logo]} alt="" aria-hidden="true" draggable={false} />
      )}
      {pie && (
        <span className={`pulso-f6-maqueta-pie-formato${L.pieLinea ? " is-con-linea" : ""}`} aria-hidden="true">
          {L.logoCasa === "pie-izq" && <img className="is-izq" src={LOGO.pulso} alt="" draggable={false} />}
          {cliente?.logo && cliente.lugar === "pie-der" && <img className="is-der" src={LOGO[cliente.logo]} alt="" draggable={false} />}
          {L.pagina && <span className="pulso-f6-maqueta-numero">{posicion}</span>}
        </span>
      )}
    </>
  );
}

type Props = {
  slide: Slide;
  lamina: LaminaEnEstructura;
  ranuraActiva: number | null;
  onRanura: (k: number) => void;
  onCambiar: (k: number) => void;
  onTexto: (campo: CampoTextoLamina) => void;
  /** Pide la vista real: la maqueta se declara como tal y lleva «Previsualizar» al alcance (AvisoMaqueta). */
  onPrevisualizar?: () => void;
  prepOk?: boolean;
  /** El dato obligatorio que falta (faltaLamina.ts): la maqueta lo dice en vez de ofrecer la vista previa. */
  falta?: string | null;
  /** Su miniatura se está dibujando: la maqueta lo dice mientras tanto (AvisoMaqueta). */
  dibujando?: boolean;

};

/** Los tipos que dibujan una barra por opción de respuesta: cuántas pistas mostrar mientras llegan las cifras. */
const BARRAS_POR_OPCION: ReadonlySet<string> = new Set(["p_barras_agrupadas", "p_lollipop"]);

/** Una nota por gráfico: el aviso manda; si no lo hay, la dependencia con el otro gráfico de la lámina. */
function notaDeRanura(avisos: readonly string[], dependencia: string | null): { texto: string; aviso: boolean } | null {
  if (avisos.length) return { texto: avisos.join(". "), aviso: true };
  return dependencia ? { texto: dependencia, aviso: false } : null;
}

export function MaquetaLamina({ slide, lamina, ranuraActiva, onRanura, onCambiar, onTexto, onPrevisualizar, prepOk, falta = null, dibujando = false }: Props) {
  const variables = useVariablesConIndicadores(useMemo(() => [slide], [slide]));
  const { graficadoresById, slidesById, registry } = useGraficosRegistry();
  const slots = SLIDE_GRAF_SLOTS[slide.tipo] ?? [];
  const estructura = composicionDe(slide.tipo, slots, disposicionDe(slide)).fuente === "estructura";
  const presets = usePlanStore((s) => s.presets);
  const informe = usePlanStore((s) => s.plan.slides);
  const paletas = usePlanStore((s) => s.paletas);
  const vinculos = usePlanStore((s) => s.paletasVinculos);
  const ranurasDelTipo = useMemo(() => ranurasDeMaqueta(slide, variables, presets, { paletas, vinculos }), [slide, variables, presets, paletas, vinculos]);
  // Las cifras de la lámina final, sin armarla: con ellas la maqueta dibuja lo que dice cada gráfico (concepto/).
  const { cifras, composicion } = useCifrasMaqueta(slide, !estructura && prepOk !== false);
  // Con varios gráficos el subtítulo va bajo el título y los gráficos le ceden su renglón, como en el PowerPoint.
  const subtituloAparte = !composicion?.lista && ranurasDelTipo.filter((r) => r.k !== null && r.graficador).length > 1 ? subtituloDeLamina(slide.payload) : "";
  const ranuras = useMemo(() => (subtituloAparte ? conSubtitulo(ranurasDelTipo) : ranurasDelTipo), [ranurasDelTipo, subtituloAparte]);
  usePublicarDibujos(slide.id, cifras);   // la tabla de variables muestra las mismas barras
  const { refHoja, unidades } = useAnchoHoja();
  const { conteos, listos: conteosListos } = useConteosMaqueta(ranuras);
  // M3: cuántas elige la regla de cada gráfico de resumen, por la misma caché que el inspector (un solo pedido).
  const scope = useGraficosReportScope(useLocation().search);
  const firmasRegla = useMemo(() => ranuras.map((r) => firmaReglaDeRanura(r, scope)), [ranuras, scope]);
  const totalesRegla = useTotalesRegla(firmasRegla);
  const dep = dependenciaDe(slide);
  const rectDe = dep ? ranuras.find((r) => r.slot === dep.de)?.rect : undefined;
  const rectA = dep ? ranuras.find((r) => r.slot === dep.a)?.rect : undefined;
  // Con las barras del filtro dibujadas, la llave sale de sus filas; si no, va entre los dos paneles (LlaveDependencia).
  const filasFiltro = dep && rectDe && rectA && rectA.x >= rectDe.x + rectDe.w - 0.001 ? filasQueHabilitan(cifras.get(dep.de)?.dibujo, dep.habilita) : undefined;
  const quienes = dep ? (dep.frase || quienesPorDefecto(dep.habilita)) : "";
  const seccionActiva = useAntetituloSeccionActivo();
  const antetitulo = antetituloQueSale(leerSlideMeta(slide).antetitulo, lamina.antetituloHeredado, seccionActiva);
  // El pie dice lo que saldrá: la base escrita por el usuario o, si no hay, la que arma el motor.
  const baseEscrita = typeof (slide.payload as Record<string, unknown>).base === "string" ? ((slide.payload as Record<string, unknown>).base as string).trim() : "";
  const formatoBase = typeof (presets.base as Record<string, unknown> | undefined)?.formato === "string" ? ((presets.base as Record<string, unknown>).formato as string) : undefined;
  // Con filtros (la lámina de un servicio), la n contada con ellos: el conteo de la variable cuenta la tabla entera.
  const nFiltrada = useNBaseFiltrada(slide);
  const baseAuto = useMemo(() => baseAutomatica(slide, variables, formatoBase, nFiltrada), [slide, variables, formatoBase, nFiltrada]);
  const campos = camposTextoDe(slide.tipo, slidesById[slide.tipo]?.args, !estructura);
  // R9-8 (criterio del analista: ningún título generado se muestra como real): la maqueta sólo pinta el título ESCRITO.
  // Sin él, el marcador «Título», atenuado (hallazgo 12); nunca el enunciado de la pregunta en el color del texto, que
  // se leía como un título ya puesto. El clic lo vuelve un campo vacío, sin título sugerido.
  const tituloVisible = tituloDeLamina(slide.payload) || <span className="is-vacio">Título</span>;
  const titulo = useTituloEnLienzo(slide);
  const conGrafico = ranuras.filter((r) => r.k !== null && r.graficador).length;
  const formato = useFormatoVigente();
  // Menos el borde de 1 px del botón: una unidad es un píxel de la hoja.
  const medidas = (r: { w: number; h: number }) => ({ w: r.w * unidades - 2, h: r.h * unidades * (LAMINA_PULGADAS.h / LAMINA_PULGADAS.w) - 2, familia: formato.letra });
  const delFormato = estructura ? estructuraDelFormato(slide.tipo, formato) : null;
  // Con un público, la base sale con el texto del formato ("Base: 617" o "617 respuestas de la muestra total (100%)"),
  // nunca con el nombre interno de la base; con varios, cada público por su nombre (baseAutomatica).
  const nBase = nBaseDeLamina(slide, variables, nFiltrada);
  // El párrafo, como el título, se ve en la maqueta mientras se escribe (ParrafoMaqueta).
  const conParrafo = llevaParrafo(slidesById[slide.tipo]?.args);
  const parrafoVisible = String((slide.payload as Record<string, unknown>).texto ?? "");
  // El subtítulo de la lámina es la pregunta de la batería: con un solo gráfico va sobre él, como en el PowerPoint.
  const subtitulo = subtituloDeLamina(slide.payload);
  const zonaDelParrafo = conParrafo ? zonaParrafo(unionDeRects(ranuras.map((r) => r.rect))) : null;
  const baseDelFormato = nBase !== null ? textoBase(formato, formatoConteo(nBase)) : baseAuto;
  const logoArriba = formato.lamina.logoCasa === "arriba-der" || formato.lamina.logoCliente.lugar === "arriba-der";

  // Qué es, en el renglón del pie: el tipo del gráfico o, con varios, el de la lámina. Cede el lugar al aviso y al logo.
  const conRanura = ranuras.filter((r) => r.k !== null);
  const unico = conRanura.length === 1 && conRanura[0].graficador ? conRanura[0] : undefined;
  const pieLibre = !falta && !dibujando && !onPrevisualizar && formato.lamina.logoCliente.lugar !== "pie-der";
  // Una ficha ya lleva el nombre de su tipo: el pie no lo repite.
  const conDibujo = (slot: string | null | undefined) => { const c = slot ? cifras.get(slot) : undefined; return !!c && (!c.dibujo || tieneDibujo(c.dibujo)); };
  // Lo que decide el motor al componer: en cuántas láminas sale y su pie. Con un gráfico viene con sus cifras.
  const solo = conGrafico === 1 && unico?.slot ? cifras.get(unico.slot)?.dibujo ?? null : null;
  const laminas = solo?.laminas ?? composicion?.laminas ?? 1, avisoLaminas = laminas > 1 ? `Sale en ${formatoConteo(laminas)} láminas` : null;
  // Dos gráficos con las mismas respuestas salen en una sola lista: se dibuja una vez, sobre las dos ranuras.
  const lista = composicion?.lista ?? null, zonaLista = lista ? unionDeRects(ranuras.map((r) => r.rect)) : undefined;
  const baseDelMotor = solo?.base || (composicion && composicion.laminas > 1 ? "Cada lámina lleva su base" : composicion?.base);
  const nombrePie = !pieLibre || !conRanura.some((r) => conDibujo(r.slot)) ? null : unico?.graficador
    ? nombreTipoEnFicha(slide, nombreGraficoEnFicha(unico.graficador, unico.args, graficadorDisplayName(unico.graficador, graficadoresById[unico.graficador])), conGrafico)
    : lamina.tipoLabel;

  if (estructura) {
    // Portada, índice, separadores: su dibujo de estructura; el título sigue siendo editable con un clic.
    return (
      <div className="pulso-f6-maqueta is-estructura" data-maqueta-tipo={slide.tipo} aria-busy={dibujando || undefined}>
        {delFormato ? (
          <LaminaDeFormato f={formato} tipo={delFormato} className="pulso-f6-maqueta-del-formato" subtitulo={datosEstructura(slide, informe).subtitulo}
            textos={delFormato === "portada" ? { portada: lamina.titulo } : { seccion: lamina.titulo }} />
        ) : (
          <ComposicionLamina tipo={slide.tipo} slots={slots} variante={varianteDe(slide)} datos={datosEstructura(slide, informe)} />
        )}
        {zonasPortada(slide.tipo, varianteDe(slide)) ? (
          <ZonasTextoLamina onTexto={onTexto} campos={campos} zonas={zonasPortada(slide.tipo, varianteDe(slide)) ?? undefined} />
        ) : campos.has("titulo") && (
          <button type="button" className="pulso-f6-maqueta-zona pulso-f6-maqueta-titulo-estructura" onClick={() => onTexto("titulo")} aria-label="Editar título">
            <span className="pulso-f6-maqueta-titulo">{lamina.titulo}</span>
          </button>
        )}
        <AvisoMaqueta onPrevisualizar={onPrevisualizar} prepOk={prepOk} falta={falta} dibujando={dibujando} />
      </div>
    );
  }

  return (
    // `data-maqueta-conteos`: la leyenda ya lista lo que el motor dibuja (CCSS-UI-3); el QA puede esperarlo.
    <div ref={refHoja} className="pulso-f6-maqueta is-con-formato" data-maqueta-tipo={slide.tipo} data-maqueta-conteos={conteosListos ? "listos" : "pendientes"}
      data-formato={formato.id} style={varsMarco(formato)} aria-busy={dibujando || undefined}>
      <MarcoDelFormato f={formato} posicion={lamina.posicion} />
      <div className={`pulso-f6-maqueta-cabecera${formato.lamina.titulo.barra ? " is-con-barra" : ""}${formato.lamina.titulo.mayus ? " is-mayus" : ""}${logoArriba ? " is-con-logo" : ""}`}>
        {campos.has("antetitulo") && (
          <button type="button" className="pulso-f6-maqueta-zona pulso-f6-maqueta-ante" onClick={() => onTexto("antetitulo")} aria-label="Editar antetítulo">
            {antetitulo || <span className="is-vacio">Antetítulo</span>}
          </button>
        )}
        {campos.has("titulo") ? (
          <TituloEnLienzo {...titulo} variante="maqueta" mostrado={tituloVisible} />
        ) : (
          <span className="pulso-f6-maqueta-titulo">{tituloVisible}</span>
        )}
        {subtituloAparte && <span className="pulso-f6-maqueta-subtitulo" title={subtituloAparte}>{subtituloAparte}</span>}
      </div>

      {/* Segunda pasada, hallazgo 21: el nombre del tipo ("Tres gráficos: dos apilados + uno alto") no cabe en la esquina
          y salía cortado; la insignia es el ícono y el nombre va en su title y en su nombre accesible. */}
      {/* Con el logo del formato arriba a la derecha, la insignia cede su lugar: el tipo sigue en la barra del visor. */}
      {!logoArriba && (
        <span className="pulso-f6-maqueta-composicion" role="img" aria-label={`Composición: ${lamina.tipoLabel}`} title={lamina.tipoLabel}>
          <IconoTipo clase="lamina" tipo={slide.tipo} size={16} />
        </span>
      )}

      {ranuras.map((r, i) => {
        // F1: con un solo gráfico, el nombre que el mazo le dio a la lámina (`meta.nombre`) manda sobre el de su tipo.
        // Ronda 19: una versión del catálogo se nombra «<tipo>, versión <versión>», como en el inspector y el selector.
        const nombreTipo = nombreTipoEnFicha(slide, r.graficador ? nombreGraficoEnFicha(r.graficador, r.args, graficadorDisplayName(r.graficador, graficadoresById[r.graficador])) : null, conGrafico);
        const activa = r.k !== null && r.k === ranuraActiva;
        const estilo = { left: `${r.rect.x * 100}%`, top: `${r.rect.y * 100}%`, width: `${r.rect.w * 100}%`, height: `${r.rect.h * 100}%` };
        const cifra = r.slot ? cifras.get(r.slot) : undefined;
        if (r.k === null) {
          return (
            <span key={r.slot ?? i} className="pulso-f6-maqueta-ranura is-cifra" style={estilo} aria-hidden="true">
              {tieneDibujo(cifra?.dibujo)
                ? <ConceptoRanura key={slide.id} clave={`${slide.id}|${r.slot}`} dibujo={cifra?.dibujo ?? null} recalculando={cifra?.estado === "recalculando"}
                    titulo={null} nota={null} filas={1} circular={false} {...medidas(r.rect)} />
                : <span className="pulso-f6-maqueta-cifras">Cifras</span>}
            </span>
          );
        }
        const base = fichaDeRanura(r, nombreTipo, r.variable ? conteos.get(r.variable) : null, totalesRegla.get(firmasRegla[i]) ?? null);
        // Dependencia entre los dos gráficos: el dependiente dice quiénes lo responden; el independiente, a quién habilita.
        const conDependencia = !dep ? base : r.slot === dep.a
          ? { ...base, ajustes: [`Sólo quienes ${quienes.replace(/^que\s+/, "")}`, ...base.ajustes] }
          : r.slot === dep.de ? { ...base, ajustes: [`Habilita: ${dep.habilita.join(", ") || "…"}`, ...base.ajustes] } : base;
        // R11-3: un tipo retirado (ADR 0137) no se dibuja como uno vigente: su nombre, la ranura punteada y el aviso.
        const retirada = r.graficador ? fichaRetirado(r.graficador, registry) : null;
        const ficha = retirada
          ? { ...conDependencia, tipo: retirada.titulo_humano, preguntas: [], publicos: [], leyendas: [], ajustes: [], faltaPregunta: false, avisos: ["Tipo retirado: sale en blanco"], retirada: true }
          : { ...conDependencia, avisos: [...conDependencia.avisos.filter((a) => !cifra || !(a.startsWith("Sale en ") || (a === TTB_SIN_RESPUESTAS && dibujaLaCaja(cifra.dibujo)))), ...(avisoLaminas && !pieLibre && i === 0 ? [avisoLaminas] : []), ...avisoSinCifras(cifra?.dibujo, conDependencia.faltaPregunta, r.graficador ? faltaEnGrafico({ graficador: r.graficador, args: r.args ?? {} }) : null), ...avisoDeDisposicion(cifra?.dibujo)] };
        // El dibujo conceptual con las cifras, o sus pistas mientras llegan. Sin gráfico, sin pregunta, retirado o sin dibujo
        // propio, la ficha del tipo.
        const dibujo = cifra?.dibujo ?? null;
        const conceptual = !ficha.vacia && !retirada && !!cifra && (dibujo ? tieneDibujo(dibujo) : !ficha.faltaPregunta);
        return (
          <button
            key={r.slot ?? i}
            type="button"
            className={`pulso-f6-maqueta-ranura${activa ? " is-activa" : ""}${r.graficador ? "" : " is-vacia"}${retirada ? " is-retirada" : ""}${conceptual ? " is-conceptual" : ""}`}
            style={estilo}
            aria-pressed={activa}
            data-retirada={retirada ? "" : undefined}
            aria-label={`Gráfico ${r.k}: ${ficha.vacia ? "sin gráfico" : ficha.tipo}${ficha.preguntas[0] ? `, ${ficha.preguntas[0]}` : ""}${ficha.publicos.length ? `, ${ficha.publicos.join(", ")}` : ""}${ficha.avisos.length ? `. ${ficha.avisos.join(". ")}` : ""}`}
            // Una ranura vacía va directo a «¿Qué gráfico?»; una con gráfico abre su tarjeta.
            onClick={() => (r.graficador ? onRanura(r.k as number) : onCambiar(r.k as number))}
            onDoubleClick={() => onCambiar(r.k as number)}
          >
            {conceptual && zonaLista ? null : conceptual ? (
              <ConceptoRanura key={slide.id} clave={`${slide.id}|${r.slot}`} dibujo={dibujo} enEdicion={activa} recalculando={cifra?.estado === "recalculando"}
                titulo={conGrafico === 1
                  ? lineaDelGrafico({ subtitulo, dibujo, pregunta: ficha.preguntas.length === 1 ? ficha.preguntas[0] : r.tituloPanel, conTitulo: !!tituloDeLamina(slide.payload) })
                  : ficha.preguntas.length === 1 ? ficha.preguntas[0] : r.tituloPanel}
                nota={notaDeRanura(ficha.avisos, conDependencia === base || r.slot === dep?.a || filasFiltro ? null : ficha.ajustes[0])}
                quienes={r.slot === dep?.a && r.slot ? ficha.ajustes[0] : null}
                filete={r.args?.filete_temas === true}
                llave={filasFiltro && rectDe && rectA && r.slot === dep?.de ? { k: filasFiltro.k, x: (rectA.x - rectDe.x) * unidades, y: 9 } : null}
                filas={r.preguntas.length > 1 ? r.preguntas.length : Math.max(r.preguntas[0]?.filas ?? 1, BARRAS_POR_OPCION.has(r.graficador ?? "") ? r.preguntas[0]?.opciones.length ?? 1 : 1)}
                circular={r.graficador === "p_pie" || r.graficador === "p_donut"} {...medidas(r.rect)} />
            ) : (
              <FichaRanura info={ficha} w={r.rect.w * LAMINA_PULGADAS.w} h={r.rect.h * LAMINA_PULGADAS.h} clave={`${slide.id}-${r.slot ?? i}-`} />
            )}
          </button>
        );
      })}

      {lista && zonaLista && (
        <span className="pulso-f6-maqueta-lista" aria-hidden="true" style={{ left: `${zonaLista.x * 100}%`, top: `${zonaLista.y * 100}%`, width: `${zonaLista.w * 100}%`, height: `${zonaLista.h * 100}%` }}>
          <ConceptoRanura key={slide.id} clave={`${slide.id}|lista`} dibujo={lista} titulo={subtitulo} nota={null} filas={lista.forma === "paneles" ? lista.filas.length : 1} circular={false} {...medidas(zonaLista)} />
        </span>
      )}

      {rectDe && rectA && !filasFiltro && <LlaveDependencia de={rectDe} a={rectA} />}

      {zonaDelParrafo && <ParrafoMaqueta zona={zonaDelParrafo} texto={parrafoVisible} onEditar={() => onTexto("texto")} />}

      {campos.has("base") && (
        <button type="button" className={`pulso-f6-maqueta-zona pulso-f6-maqueta-pie is-${formato.lamina.base.lugar}`} onClick={() => onTexto("base")} aria-label="Editar base"
          title={baseEscrita || baseDelMotor || baseDelFormato || undefined}>
          {baseEscrita || baseDelMotor || baseDelFormato || (slots.length > 1 ? "Cada gráfico lleva su base debajo" : "Base del gráfico")}
        </button>
      )}
      {nombrePie && (
        <span className={`pulso-f6-maqueta-tipo${formato.lamina.pagina ? " is-con-numero" : ""}${avisoLaminas ? " is-aviso" : ""}`} aria-hidden={avisoLaminas ? undefined : true}>
          {avisoLaminas ?? nombrePie}
        </span>
      )}
      <AvisoMaqueta onPrevisualizar={onPrevisualizar} prepOk={prepOk} falta={falta} dibujando={dibujando} />
    </div>
  );
}
