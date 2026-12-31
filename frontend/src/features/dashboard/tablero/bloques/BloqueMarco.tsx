/**
 * Marco común de los bloques: título, aviso de base insuficiente, ficha del
 * filtro cuando el bloque muestra otra cosa que el resto de la página, cuerpo y
 * base al pie (prototipo aprobado, `tablero.js`, `crearArticulo`).
 *
 * El marco no depende de los datos: con 0, 1 o muchas filas, con o sin cifra,
 * conserva el tamaño que le da la rejilla (C2) y el vacío vive dentro (C3).
 *
 * Sin store: recibe todo por props (`modelo/contratoVista.ts`).
 */

import { agruparFiltro, textoDeOpciones } from "../modelo/filtroConVarias";
import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { CATALOGO, nombreDelTipoDeBloque } from "../modelo/catalogo";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque, ListasDePreguntas, ModoDeVista } from "../modelo/contratoVista";
import { corteDelBloque, notaDeFiltros, notaDelFiltroPropio, opcionesDelFiltroPropio, type CorteDelBloque } from "../modelo/corteDeBloque";
import { colorDelBloque, estiloDelBloque } from "../modelo/estiloDeBloque";
import { leerFormato, ordenDePartida, type FormatoDeBloque } from "../modelo/formatoBloque";
import { esEnunciado, rotuloCorto, tituloDeBateria, tituloDePregunta } from "../modelo/rotulos";
import type { Aviso, Bloque, ObjetoLibre, Resultado, Tablero, RotulosDeBase } from "../modelo/tipos";
import { avisosParaElModo, baseYAvisos } from "./causas";
import { AVISO_SIN_SU_FILTRO, enunciadoGuardado } from "./partes";
import { AvisoDeConteos, EstadoCargando, EstadoError, EstadoPorCompletar, EstadoVacio } from "./estados";
import { CuerpoDelBloque } from "./CuerpoDelBloque";
import { cuentaDeFilas, useDesplazamiento } from "./desplazamiento";
import { useCortePorPalabra } from "./cortePorPalabra";
import { BotonImagen } from "../lector/publicado/BotonImagen";
import { BotonDatos } from "../lector/publicado/BotonDatos";
import { tieneDatos } from "../lector/publicado/datosDelBloque";
import { pieDeLaImagen } from "../lector/publicado/ExportarImagen";
import { BotonPantallaCompleta } from "../lector/publicado/PantallaCompleta";
import { leerPermisos } from "../lector/publicado/permisosDelLector";

// --- Lecturas del aspecto ---------------------------------------------------------

/** Texto libre del aspecto, o `null` si no es un texto con contenido. */
export function textoDelAspecto(aspecto: ObjetoLibre, clave: string): string | null {
  const v = aspecto[clave];
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

/** Entero del aspecto dentro de un rango, o el valor de partida. */
export function enteroDelAspecto(aspecto: ObjetoLibre, clave: string, partida: number, min: number, max: number): number {
  const v = aspecto[clave];
  return typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : partida;
}

/**
 * Título del bloque. El que puso el analista, tal cual si es un rótulo; si es
 * el enunciado de la pregunta (lo que la plantilla pone de partida), el rótulo
 * del documento o, sin él, el enunciado completo, que la hoja recorta a dos
 * líneas y deja entero en `title` (`modelo/rotulos.ts`, `tituloDePregunta`).
 * No se recorta por palabras: dos preguntas distintas daban el mismo título.
 * El nombre del tipo de bloque solo cuando la pregunta no tiene rótulo ni enunciado guardado; nunca el nombre interno.
 * `completo` es el enunciado cuando el título es otro texto (el rótulo).
 *
 * Un bloque de varias preguntas sin título propio se llama por su batería (`tituloDeBateria`: la nota que la abre, el
 * enunciado que comparten o su grupo del cuestionario), que sale de `listas`; sin ellas (el visor publicado), por el
 * enunciado común que el bloque guardó. El nombre del tipo de gráfico queda como último recurso.
 */
export function tituloCompletoDelBloque(bloque: Bloque, rotulos: RotulosDeBase, listas?: ListasDePreguntas): { titulo: string; completo: string | null } {
  const propio = tituloPropioDelBloque(bloque);
  const variables = bloque.consulta?.variables ?? [];
  const variable = variables.length === 1 ? variables[0] : null;
  // Un título escrito por el analista se respeta siempre, largo o corto. Solo cede al rótulo corto el que es el
  // enunciado de la pregunta que el editor puso de partida (el que el bloque guardó), o uno sin variable que lo explique.
  const normal = (t: string) => t.replace(/\s+/g, " ").trim();
  // Un bloque que no guardó el enunciado (anterior a este cambio) sigue con la regla de siempre: así ningún tablero
  // ya armado cambia de título.
  const guardado = variable ? enunciadoGuardado(bloque, variable) : undefined;
  const deLaPregunta = !!propio && !!variable && esEnunciado(propio) && (guardado == null || normal(propio) === normal(guardado));
  if (propio && !deLaPregunta) return { titulo: propio, completo: null };
  if (propio) return tituloDePregunta(variable, propio, rotulos);
  if (variable) {
    // Un bloque guardado antes de que el editor pusiera el enunciado de partida: el que el bloque guardó, y solo
    // sin él el nombre del tipo. El nombre interno de la variable no es un título.
    const guardado = enunciadoGuardado(bloque, variable);
    if (rotulos[variable] || guardado) return tituloDePregunta(variable, guardado ?? "", rotulos);
    return { titulo: CATALOGO[bloque.tipo].nombre, completo: null };
  }
  // Varias preguntas (D5): el enunciado que comparten las que el bloque guardó; sin él, el nombre de lo que el bloque
  // es ("Brecha entre grupos", no "Mapa de calor").
  if (variables.length > 1) {
    const enunciados = variables.map((v) => enunciadoGuardado(bloque, v) ?? "");
    const deLaBateria = tituloDeBateria(variables.map((v) => listas?.[v] ?? {}), enunciados);
    return { titulo: deLaBateria ?? nombreDelTipoDeBloque(bloque), completo: null };
  }
  // Una fila reúne varias cifras: su título de partida no es el de la primera ("Casos").
  if (bloque.tipo === "fila_cifras") return { titulo: "Cifras clave", completo: null };
  // El mapa de cobertura y las áreas ordenadas muestran, de partida, el porcentaje de la muestra de cada área:
  // "Casos" queda para cuando el resultado trae los casos (lo decide el bloque con `tituloDePartida`).
  if (bloque.tipo === "mapa_cobertura" || (bloque.tipo === "areas" && bloque.consulta?.medida === "conteo")) return { titulo: "Distribución de la muestra", completo: null };
  // Un tipo sin consulta propia (la ficha técnica) se llama por su tipo aunque guarde una consulta de conteo.
  if (bloque.consulta?.medida === "conteo" && CATALOGO[bloque.tipo].conConsulta) return { titulo: "Casos", completo: null };
  return { titulo: CATALOGO[bloque.tipo].nombre, completo: null };
}

/**
 * El título que escribió el analista, o `null`. En un bloque de varias preguntas no cuenta el que es el enunciado de una
 * de ellas: lo dejó el editor al pasar de una pregunta a varias (una brecha que se titulaba con su primera pregunta,
 * D5). Es la regla de la galería (`editor/galeria/resumenes.ts`, `tituloDePartida`): el enunciado que el bloque guardó
 * o, si no lo guardó, un texto con forma de enunciado.
 */
export function tituloPropioDelBloque(bloque: Pick<Bloque, "aspecto" | "consulta">): string | null {
  const propio = textoDelAspecto(bloque.aspecto, "titulo");
  const variables = bloque.consulta?.variables ?? [];
  if (!propio || variables.length < 2) return propio;
  const normal = (t: string) => t.replace(/\s+/g, " ").trim();
  const dePartida = variables.some((v) => {
    const guardado = enunciadoGuardado(bloque as Bloque, v);
    // Sin el enunciado guardado, solo una pregunta ("¿...?") delata el de partida: un título largo sin signos de
    // pregunta lo escribió el analista ("Frecuencia de uso de redes sociales y plataformas digitales").
    return guardado == null ? /[¿?]/.test(propio) : normal(guardado) === normal(propio);
  });
  return dePartida ? null : propio;
}

export function tituloDelBloque(bloque: Bloque, rotulos: RotulosDeBase, listas?: ListasDePreguntas): string {
  return tituloCompletoDelBloque(bloque, rotulos, listas).titulo;
}

/**
 * Formato del bloque con el orden de partida de su pregunta (`ordenDePartida`, la regla de Gráficos): una pregunta
 * nominal va de mayor a menor si el bloque no guarda otro orden. La lista sale del contexto (la fuente en la app, el índice en el
 * paquete publicado), así que la app y el tablero publicado ordenan igual.
 */
export function formatoDelBloque(bloque: Pick<Bloque, "aspecto" | "consulta">, contexto: Pick<ContextoDeBloque, "listas">): FormatoDeBloque {
  const variables = bloque.consulta?.variables ?? [];
  const lista = variables.length === 1 ? contexto.listas?.[variables[0]] : undefined;
  return leerFormato(bloque.aspecto, ordenDePartida(lista));
}

/** Opción que muestra una cifra destacada (`aspecto.codigo`). Elegir una celda por su código no calcula nada. */
export function codigoDelAspecto(bloque: Bloque): string | null {
  const v = bloque.aspecto.codigo;
  if (typeof v === "string" && v.trim() !== "") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

/** Nombre del filtro que ve el lector: el rótulo corto del documento, o `null` (el nombre interno no se muestra). */
export function rotuloDeVariable(contexto: ContextoDeBloque, variable: string): string | null {
  return contexto.rotulos[variable] ?? null;
}

/**
 * Rótulo corto de una pregunta para las notas al pie: el del documento o el
 * recorte del enunciado que el bloque guardó. Nunca el enunciado entero ni el
 * nombre interno (`null` si no hay otro).
 */
export function rotuloCortoDe(bloque: Bloque, contexto: ContextoDeBloque, variable: string): string | null {
  const propio = contexto.rotulos[variable];
  if (propio) return propio;
  const enunciado = enunciadoGuardado(bloque, variable);
  return enunciado ? rotuloCorto(enunciado) || null : null;
}

/** Rótulo de una categoría de filtro, o `null` si el contexto no lo trae (nunca el código). */
export function etiquetaDeCategoria(contexto: ContextoDeBloque, variable: string, codigo: string): string | null {
  return contexto.categorias?.[variable]?.[codigo] ?? null;
}

/**
 * Une las notas del pie en frases: cada una cierra con un punto, salvo que ya
 * cierre con signo propio; así no quedan "?." ni "..".
 */
export function unirNotas(notas: readonly (string | null | undefined)[]): string {
  return notas
    .filter((x): x is string => !!x && !!x.trim())
    .map((x) => x.trim().replace(/[.:;,]+$/, ""))
    .map((x) => (/[?!]$/.test(x) ? x : `${x}.`))
    .join(" ");
}

/** Qué filtro aplica el bloque con el contexto de su página. */
export function corteDesdeContexto(bloque: Bloque, contexto: ContextoDeBloque): CorteDelBloque {
  return corteDelBloque(bloque, { filtro: contexto.filtroDePagina ?? null }, contexto.filtro, contexto.territorio ?? null);
}

// --- Marco -----------------------------------------------------------------------

export type BloqueMarcoProps = {
  bloque: Bloque;
  contexto: ContextoDeBloque;
  /** El resultado que dibuja el bloque: lo que baja "Datos del bloque" en el lector. */
  datos?: Resultado | null;
  /** Aviso junto al título (base insuficiente). */
  aviso?: string | null;
  /** Base y notas del pie, ya escritas. */
  pie?: string | null;
  /**
   * Notas del bloque que siguen a la base (cómo se lee el gráfico). Aparte de `pie` para que la escena de un recorrido,
   * que dice la base una sola vez en su propio pie, las conserve en el pie del bloque.
   */
  notas?: readonly (string | null)[];
  /** Avisos del resultado: los que se dicen al pie se redactan desde su código (`causas.notasDeAvisos`). */
  avisos?: readonly Aviso[];
  /**
   * Bloques sin pregunta (texto, imagen, filtro): sin título propio no llevan
   * cabecera; el nombre del tipo queda como nombre accesible del bloque.
   */
  tituloOpcional?: boolean;
  /**
   * Título cuando el analista no escribió uno y el bloque no tiene una sola pregunta que lo nombre: lo decide el
   * bloque con su resultado (el mapa de cobertura dice "Casos" o "Distribución de la muestra" según lo que muestra).
   */
  tituloDePartida?: string | null;
  /** Lo que flota sobre el bloque sin ocupar lugar: el detalle del puntero (E5). */
  flotante?: ReactNode;
  /** La cifra principal del gráfico (`CifraPrincipalDelBloque.tsx`): bajo el título, en la cabecera. */
  principal?: ReactNode;
  children: ReactNode;
};

/** `data-estilo` del marco: el estilo del bloque (`modelo/estiloDeBloque.ts`); la tarjeta de siempre no lleva marca. */
export function estiloDeMarco(bloque: Pick<Bloque, "tipo" | "aspecto">): string | undefined {
  const estilo = estiloDelBloque(bloque);
  return estilo === "tarjeta" ? undefined : estilo;
}

/** `data-color` del marco: el tono que eligió el analista (`modelo/estiloDeBloque.ts`); el de partida no lleva marca. */
export function colorDeMarco(bloque: Pick<Bloque, "tipo" | "aspecto">): number | undefined {
  const color = colorDelBloque(bloque);
  return color === 1 ? undefined : color;
}

/** Alto en píxeles de las filas que el bloque declara (`--tb-fila` de 36 px y separación de 12). */
export function altoDeclarado(bloque: Pick<Bloque, "posicion">): number {
  const filas = Math.max(1, Math.round(bloque.posicion.alto));
  return filas * 36 + (filas - 1) * 12;
}

/**
 * Valor de `--tb-alto-px` del bloque: el alto real de su celda en la página (`--tb-alto-celda`, que pone
 * `PaginaRender` cuando la fila creció sobre lo declarado) y, fuera de la página o sin medida, el declarado.
 */
export function altoDelMarco(bloque: Pick<Bloque, "posicion">): string {
  return `var(--tb-alto-celda, ${altoDeclarado(bloque)}px)`;
}

/** La celda del bloque en la página: lo que va a la imagen y a pantalla completa. */
const celdaDelBloque = (boton: HTMLElement) => boton.closest<HTMLElement>(".tb-celda");

/** Filtros del bloque en palabras para el pie de su imagen: "Sexo, Mujer". */
function filtrosEnPalabras(bloque: Bloque, contexto: ContextoDeBloque, corte: CorteDelBloque): { filtros: string[]; fijo: string | null } {
  const palabras = (variable: string, codigo: string) => {
    const nombre = rotuloCortoDe(bloque, contexto, variable);
    const cat = etiquetaDeCategoria(contexto, variable, codigo);
    return [nombre, cat].filter(Boolean).join(", ") || "otra pregunta";
  };
  const fijoDePagina = corte.fijos.find((f) => f.nivel === "pagina");
  return {
    // Varias opciones de un filtro van juntas: "Región, Arequipa, Puno y Cusco".
    filtros: agruparFiltro(corte.aplica.filter((f) => !corte.fijos.some((x) => x.variable === f.variable && x.nivel === "pagina"))).map((g) =>
      g.codigos.length === 1
        ? palabras(g.variable, g.codigos[0])
        : [rotuloCortoDe(bloque, contexto, g.variable), textoDeOpciones(g.codigos.map((c) => etiquetaDeCategoria(contexto, g.variable, c) ?? c))].filter(Boolean).join(", "),
    ),
    fijo: fijoDePagina ? palabras(fijoDePagina.variable, fijoDePagina.codigo) : null,
  };
}

/**
 * Imagen y pantalla completa del bloque, solo en el lector y en bloques con cifras, y solo las que el analista
 * deja al lector (grupo Lector del inspector, `permisosDelLector.ts`). Fuera de la imagen exportada.
 */
function AccionesDelBloque({ bloque, contexto, corte, titulo, pie, datos }: { bloque: Bloque; contexto: ContextoDeBloque; corte: CorteDelBloque; titulo: string; pie: string; datos?: Resultado | null }) {
  const permisos = leerPermisos(bloque.interaccion);
  const entregar = permisos.imagen ? contexto.entregarImagen : undefined;
  const conDatos = permisos.datos && contexto.entregarImagen && tieneDatos(datos) ? datos : null;
  if (!entregar && !conDatos && !permisos.pantalla) return null;
  const pieConFiltros = () => {
    const f = filtrosEnPalabras(bloque, contexto, corte);
    return pieDeLaImagen({ filtros: f.filtros, filtroFijo: f.fijo, base: pie || null });
  };
  return (
    <div className="tb-bloque-acciones" data-exportar="no">
      {entregar ? (
        <BotonImagen
          rotulo="Imagen del bloque"
          objetivo={celdaDelBloque}
          entregar={entregar}
          encabezado={() => ({ titulo, pie: pieConFiltros() })}
        />
      ) : null}
      {conDatos && contexto.entregarImagen ? <BotonDatos resultado={conDatos} entregar={contexto.entregarImagen} encabezado={() => ({ titulo, pie: pieConFiltros() })} /> : null}
      {permisos.pantalla ? <BotonPantallaCompleta objetivo={celdaDelBloque} ampliar /> : null}
    </div>
  );
}

export function BloqueMarco({ bloque, contexto, datos, aviso, pie, notas, avisos, tituloOpcional = false, tituloDePartida = null, flotante, principal, children }: BloqueMarcoProps) {
  const idTitulo = useId();
  const delDocumento = tituloCompletoDelBloque(bloque, contexto.rotulos, contexto.listas);
  const sinNombrePropio = !tituloPropioDelBloque(bloque) && (bloque.consulta?.variables ?? []).length !== 1;
  const { titulo, completo } = tituloDePartida && sinNombrePropio ? { titulo: tituloDePartida, completo: null } : delDocumento;
  const subtitulo = textoDelAspecto(bloque.aspecto, "subtitulo");
  const corte = corteDesdeContexto(bloque, contexto);
  // La ficha aparece solo cuando el bloque no sigue el filtro del lector: muestra el total del estudio.
  const ficha = corte.aplica.length === 0 && corte.ignorados.some((f) => f.causa === "no_responde") ? "Total del estudio" : null;
  const nota = notaDeFiltros(
    corte,
    (v) => rotuloCortoDe(bloque, contexto, v),
    (v, c) => etiquetaDeCategoria(contexto, v, c),
  );
  // Un filtro sobre la propia pregunta no parte el bloque: muestra todas sus opciones y marca la filtrada, y el pie lo
  // dice para que su base no parezca un error al lado de la del filtro. Una escala o una fila ya lo dicen por su aviso.
  const marcada = contexto.modo === "lector" ? opcionesDelFiltroPropio(bloque, contexto.filtro) : null;
  const notaPropia = marcada && !(avisos ?? []).some((a) => a.codigo === AVISO_SIN_SU_FILTRO) ? notaDelFiltroPropio(marcada.codigos.map((c) => etiquetaDeCategoria(contexto, marcada.variable, c))) : null;
  const [base, ...deAvisos] = baseYAvisos(pie, avisosParaElModo(avisos ?? [], contexto.modo), { variable: (v) => contexto.rotulosDeFiltros?.[v] ?? rotuloCortoDe(bloque, contexto, v), base: contexto.base?.rotulo });
  // Una lámina no se desplaza. En el lienzo el contenido es inerte: se ve que sigue, pero solo el lector lo recorre.
  const marco = useRef<HTMLElement | null>(null);
  useCortePorPalabra(marco);
  const caja = useRef<HTMLDivElement | null>(null);
  const { desplaza, filas } = useDesplazamiento(caja, contexto.modo !== "lamina", contexto.modo === "lector", titulo);
  // Cuando la lista se desplaza, el pie dice cuántas filas tiene: lo que no se ve no queda sin anunciar.
  const cuenta = desplaza && contexto.modo === "lector" ? cuentaDeFilas(bloque.tipo, filas) : null;
  const propias = notas ?? [];
  const textoPie = unirNotas(pie ? [base, ...propias, cuenta, notaPropia, nota, ...deAvisos] : [nota, notaPropia, base, ...propias, cuenta, ...deAvisos]);
  const sinCabecera = tituloOpcional && !textoDelAspecto(bloque.aspecto, "titulo") && !ficha && !aviso;
  const conAcciones = contexto.modo === "lector" && CATALOGO[bloque.tipo].conConsulta && !sinCabecera;
  return (
    <article
      ref={marco}
      className={`tb-bloque${sinCabecera ? " sin-cabecera" : ""}`}
      data-tipo={bloque.tipo}
      data-estilo={estiloDeMarco(bloque)}
      data-color={colorDeMarco(bloque)}
      // El alto con que la hoja reparte el contenido: el real de la celda si la página lo midió y pasa del declarado
      // (`--tb-alto-celda`, `PaginaRender`); si no, el que el analista declaró, en píxeles de la rejilla.
      // `--tb-alto-min`, el declarado, da los mínimos que aportan alto propio (el marco de un dibujo, un rótulo que se
      // parte en líneas): si salieran del alto real, el bloque agrandaría la fila que lo agranda a él.
      style={{ "--tb-alto-px": altoDelMarco(bloque), "--tb-alto-min": `${altoDeclarado(bloque)}px` } as CSSProperties}
      aria-labelledby={sinCabecera ? undefined : idTitulo}
      aria-label={sinCabecera ? CATALOGO[bloque.tipo].nombre : undefined}
    >
      {sinCabecera ? null : (
      <header className="tb-bloque-cab">
        <div className="tb-bloque-tits">
          <h3 className="tb-bloque-titulo" id={idTitulo} title={completo ?? titulo} aria-description={completo ?? undefined}>
            {titulo}
          </h3>
          {subtitulo ? <p className="tb-bloque-sub">{subtitulo}</p> : null}
        </div>
        {conAcciones ? <AccionesDelBloque bloque={bloque} contexto={contexto} corte={corte} titulo={titulo} pie={textoPie} datos={datos} /> : null}
        {ficha || aviso ? (
          <div className="tb-bloque-fichas">
            {ficha ? <span className="tb-bloque-corte">{ficha}</span> : null}
            {aviso ? <AvisoDeConteos>{aviso}</AvisoDeConteos> : null}
          </div>
        ) : null}
        {principal}
      </header>
      )}
      <CuerpoDelBloque tipo={bloque.tipo} modo={contexto.modo} caja={caja}>{children}</CuerpoDelBloque>
      {flotante}
      {textoPie ? (
        <footer
          className="tb-bloque-pie"
          // Aditivo para la escena de un recorrido: si todos sus bloques comparten la base, el pie del bloque no la
          // repite y muestra solo las demás notas (`escenas/escenario.css`). En el tablero no cambia nada.
          data-base={pie && base ? unirNotas([base]) : undefined}
          data-resto={pie && base ? unirNotas([...propias, cuenta, notaPropia, nota, ...deAvisos]) : undefined}
        >
          <span className="tb-bloque-base" title={textoPie}>{textoPie}</span>
        </footer>
      ) : null}
    </article>
  );
}

/**
 * ¿El bloque todavía no tiene qué pedir a R? Un bloque de datos sin consulta,
 * sin preguntas ni cifras (un conteo de casos no lleva pregunta y sí tiene qué pedir).
 */
export function sinPregunta(bloque: Bloque): boolean {
  if (!CATALOGO[bloque.tipo].conConsulta) return false;
  const c = bloque.consulta;
  if (!c) return true;
  if (bloque.tipo === "fila_cifras") return c.items.length === 0;
  return c.variables.length === 0 && c.items.length === 0 && c.medida !== "conteo";
}

/** Lo que dice un bloque sin pregunta: qué falta y, solo en el editor, dónde se elige, en su propio marco (C3). */
export function EstadoSinPregunta({ bloque, modo }: { bloque: Bloque; modo?: ModoDeVista }) {
  return bloque.tipo === "fila_cifras" ? (
    <EstadoPorCompletar titulo="Sin cifras" instruccion="Se agregan de dos a seis cifras desde el panel." modo={modo} />
  ) : (
    <EstadoPorCompletar titulo="Sin pregunta" instruccion="La pregunta se elige en el panel." modo={modo} />
  );
}

/**
 * Cuerpo según la carga: la espera y el error se dibujan dentro del marco; con
 * el resultado listo, `listo` dibuja el contenido. Con `bloque`, un bloque sin
 * pregunta dice qué falta en lugar de quedarse en la espera. `modo` decide si además dice dónde se elige: sin él
 * (o fuera del editor) no se dan instrucciones.
 */
export function segunCarga(carga: CargaDeBloque, listo: (resultado: Resultado | null) => ReactNode, bloque?: Bloque, modo?: ModoDeVista): ReactNode {
  if (bloque && sinPregunta(bloque)) return <EstadoSinPregunta bloque={bloque} modo={modo} />;
  if (carga.estado === "cargando") return <EstadoCargando tipo={bloque?.tipo} />;
  if (carga.estado === "error") return <EstadoError mensaje={carga.mensaje} enlace={carga.enlace} />;
  return listo(carga.resultado);
}

/**
 * Un tipo que no tiene vista (hoy, el control "Comparar con"): la biblioteca no lo ofrece (`tieneVista`), pero un
 * tablero puede traerlo guardado. Conserva su marco, se titula con el nombre del tipo y no con el de su consulta
 * ("Casos"), y dice en llano que no muestra nada; en el editor dice además qué hacer con él.
 */
export function BloqueSinVista({ bloque, contexto }: BloqueProps) {
  const { titulo, instruccion } = textoSinVista(bloque);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} tituloDePartida={CATALOGO[bloque.tipo].nombre}>
      <EstadoPorCompletar titulo={titulo} instruccion={instruccion} modo={contexto.modo} />
    </BloqueMarco>
  );
}

/** Lo que dice un bloque de un tipo sin vista. */
export function textoSinVista(bloque: Pick<Bloque, "tipo">): { titulo: string; instruccion: string } {
  if (bloque.tipo === "comparar") {
    return {
      titulo: "Este control no muestra nada en el tablero",
      instruccion: "Quítalo. Para comparar grupos, abre el menú de una opción del gráfico y elige Comparar por.",
    };
  }
  return { titulo: "Este bloque no muestra nada en el tablero", instruccion: "Quítalo o cámbialo por otro tipo." };
}
