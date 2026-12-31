/**
 * Publicación > Paquete (prototipo aprobado `22-v14-maq-despues-publicacion-final`; contrato E8, 13.7). Lo que
 * tendría el tablero publicado antes de armarlo: contenido, páginas, qué más viaja, efecto de la regla de cifras,
 * filtros del lector y lo que se publica y lo que no. Los destinos son la carpeta o el zip, el archivo HTML único y
 * el enlace público en Cloudflare; el destino se elige en la revisión antes de publicar. Aquí se dice si cada uno
 * está disponible: el HTML con su peso estimado y el chip del umbral de R, el enlace con la causa y el botón que
 * abre Conexiones.
 *
 * "Publicar" no está aquí: es la acción de la sección y vive en la barra del módulo (`BotonPublicar`), a la vista
 * en cualquier alto de ventana. Un tablero sin páginas o sin bloques muestra su vacío propio, sin cifras en cero.
 *
 * La vista previa en marcos de dispositivo del prototipo no está: necesita dibujar cada página en miniatura.
 */

import { textoDeTopes } from "../modelo/opcionesALaVez";
import { avisoDeSinTerminar, type BloqueSinTerminar } from "../modelo/bloquesSinTerminar";
import type { Practica } from "../modelo/buenasPracticasTablero";
import { SugerenciasDePracticas } from "./SugerenciasDePracticas";
import { Alert } from "../../../../components/Alert";
import { CifrasEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { EstadoChip } from "../../../../components/EstadoChip";
import { ColumnasDeHoja, Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { PulsoButton } from "../../../../components/PulsoButton";
import { EmptyState } from "../../../../components/States";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Check, FileCode2, Filter, FolderOpen, Globe2, Minus, Package, ShieldCheck } from "../../../../vendor/lucide-react";
import type { FuenteDelTablero, ResumenDelPaquete, Tablero } from "../modelo/tipos";
import { AvisosDeRecorridos, type LaminaConAvisos } from "./AvisosDeRecorridos";
import { falloPrevisto, causaDelFallo, cifrasSinBaseFijada, combinacionesDeFiltros, NOTA_SIN_BASE_FIJADA, plural, tableroSinContenido, textoDelArmado, textoDelPeso, VALOR_SIN_BASE_FIJADA } from "./modeloPublicacion";
import { PanelEfecto } from "./PanelEfecto";
import { RecorridosAPublicar } from "./RecorridosAPublicar";
import { conexionCompleta } from "../../../../api/publicacionCloudflare";
import { KeyRound } from "../../../../vendor/lucide-react";
import { TEXTO_SIN_CONEXION } from "./modeloEnlace";
import { causaDelHtmlApagado, htmlElegible, textoDelUmbral } from "./modeloHtml";
import { usePublicacionStore } from "./usePublicacionStore";

export type PestanaPaqueteProps = {
  tablero: Tablero;
  fuente: FuenteDelTablero | null;
  resumen: ResumenDelPaquete;
  rotulo: (variable: string) => string;
  laminas: readonly LaminaConAvisos[];
  onIrA: (seccion: "recorridos" | "datos" | "diseno") => void;
  /** Bloques por completar del tablero: se listan como aviso, sin impedir publicar. */
  sinTerminar?: readonly BloqueSinTerminar[];
  /** Sugerencias de buenas prácticas (`modelo/buenasPracticasTablero.ts`). Sin la lista no se dibuja la sección. */
  practicas?: readonly Practica[];
  /** Abre Ajustes, Cuentas conectadas. */
  onAbrirConexiones?: () => void;
  /** Abre Diseño en la página del bloque, con el bloque elegido y a la vista. */
  onVerBloque?: (paginaId: string, bloqueId: string) => void;
};

/** Lo que viaja además de páginas y bloques. */
function queMasViaja(r: ResumenDelPaquete): { id: string; texto: string; si: boolean }[] {
  return [
    { id: "imagenes", texto: r.viaja.imagenes ? `${plural(r.viaja.imagenes, "imagen", "imágenes")} del tablero` : "Sin imágenes", si: r.viaja.imagenes > 0 },
    { id: "geo", texto: r.viaja.geo ? "Contornos de los mapas" : "Sin mapas", si: r.viaja.geo },
    ...(r.filtros.variables.length ? [opcionesQueViajan(r)] : []),
  ];
}

/** Cuántas opciones de un filtro puede elegir el lector a la vez en el publicado (`modelo/opcionesALaVez.ts`). */
function opcionesQueViajan(r: ResumenDelPaquete): { id: string; texto: string; si: boolean } {
  const texto = textoDeTopes(r.filtros.variables.map((v) => r.opciones_a_la_vez?.[v] ?? 1));
  return texto ? { id: "varias", texto, si: true } : { id: "varias", texto: "Una opción por filtro", si: false };
}

/** La fila "Enlace público" de Destino según la conexión con Cloudflare. */
function FilaDelEnlace({ onAbrirConexiones }: { onAbrirConexiones?: () => void }) {
  const carga = usePublicacionStore((s) => s.cargaDeConexion);
  const conexion = usePublicacionStore((s) => s.conexion);
  const conectada = conexionCompleta(conexion);
  const sabido = carga === "listo" || carga === "error";
  let detalle = "Leyendo la conexión con Cloudflare";
  if (sabido && !conectada) detalle = TEXTO_SIN_CONEXION;
  else if (conectada) detalle = conexion?.subdominio ? `En ${conexion.subdominio}.workers.dev` : "Cloudflare conectado; falta probar la conexión para leer el subdominio";
  return (
    <li data-pendiente={conectada ? undefined : "si"}>
      <Globe2 size={18} aria-hidden="true" />
      <span className="tablero-publicacion-destino-texto"><strong>Enlace público</strong><small>{detalle}</small></span>
      {conectada ? (
        <EstadoChip label="Disponible" tone="success" />
      ) : sabido && onAbrirConexiones ? (
        <PulsoButton variant="secondary" size="sm" onClick={onAbrirConexiones}>
          <KeyRound size={14} aria-hidden="true" />
          Abrir Cuentas conectadas
        </PulsoButton>
      ) : null}
    </li>
  );
}

/** La fila "Archivo HTML único" de Destino: su peso estimado y si pasa el umbral del aviso, o la causa si no se puede. */
function FilaDelHtml({ resumen }: { resumen: ResumenDelPaquete }) {
  const html = resumen.html ?? null;
  const causa = causaDelHtmlApagado(resumen);
  return (
    <li data-pendiente={causa ? "si" : undefined} data-destino="html">
      <FileCode2 size={18} aria-hidden="true" />
      <span className="tablero-publicacion-destino-texto">
        <strong>Archivo HTML único</strong>
        <small>{causa ?? (html && !cifrasSinBaseFijada(resumen) ? `Junto al proyecto, unos ${textoDelPeso(html.peso_estimado_bytes)}` : "Junto al proyecto")}</small>
      </span>
      {causa ? (
        <EstadoChip label="No disponible" tone="neutral" detail={causa} />
      ) : !html ? null : html.nivel === "aviso" ? (
        <EstadoChip label={textoDelUmbral(html.umbral_aviso_bytes)} tone="warn" />
      ) : (
        <EstadoChip label="Disponible" tone="success" />
      )}
    </li>
  );
}

export function PestanaPaquete({ tablero, fuente, resumen, rotulo, laminas, onIrA, sinTerminar = [], practicas, onAbrirConexiones, onVerBloque }: PestanaPaqueteProps) {
  const previsto = falloPrevisto(resumen);
  const pendientes = avisoDeSinTerminar(sinTerminar);
  // Sin páginas o sin bloques no hay contenido que describir: la pestaña dice qué falta y dónde se arma.
  if (tableroSinContenido(resumen)) {
    return (
      <Hoja className="tablero-publicacion-paquete tablero-publicacion-sin-contenido">
        <EmptyState
          icon={<Package size={22} aria-hidden="true" />}
          // El resumen del motor cuenta las páginas que publican (con bloques): una página vacía no es "sin páginas".
          title={resumen.paginas > 0 || tablero.paginas.length > 0 ? "Tablero sin bloques" : "Tablero sin páginas"}
          hint="Publicar requiere al menos un bloque en una página."
          cta={<PulsoButton variant="secondary" size="sm" nav onClick={() => onIrA("diseno")}>Ir al Dashboard</PulsoButton>}
        />
      </Hoja>
    );
  }
  const combinaciones = combinacionesDeFiltros(resumen);
  const filtros = tablero.cortes.variables;
  const categorias = filtros.reduce((n, v) => n + (fuente?.variables.find((x) => x.variable === v)?.categorias.length ?? 0), 0);
  // "Efecto en el estudio" ya cuenta las combinaciones de filtros en su primera tarjeta: Contenido no la repite (y queda
  // con cuatro tarjetas, que se reparten parejas también en angosto).
  const conEfecto = !!resumen.efecto && resumen.efecto.grupos > 0;
  const sinBase = cifrasSinBaseFijada(resumen);
  const cifras = [
    { id: "paginas", rotulo: resumen.paginas === 1 ? "Página" : "Páginas", valor: formatoConteo(resumen.paginas) },
    { id: "bloques", rotulo: resumen.bloques === 1 ? "Bloque" : "Bloques", valor: formatoConteo(resumen.bloques) },
    { id: "filtros", rotulo: filtros.length === 1 ? "Filtro" : "Filtros", valor: formatoConteo(filtros.length), nota: categorias ? plural(categorias, "categoría") : undefined },
    ...(conEfecto
      ? []
      : [
          sinBase
            ? { id: "estados", rotulo: "Combinaciones de filtros", valor: VALOR_SIN_BASE_FIJADA, nota: NOTA_SIN_BASE_FIJADA }
            : { id: "estados", rotulo: combinaciones === 1 ? "Combinación de filtros" : "Combinaciones de filtros", valor: formatoConteo(combinaciones), nota: filtros.length ? (resumen.filtros.cruzar_dos ? "Uno y dos filtros" : "Un filtro a la vez") : "Sin filtros" },
        ]),
    sinBase
      ? { id: "peso", rotulo: "Peso de los datos", valor: VALOR_SIN_BASE_FIJADA, nota: NOTA_SIN_BASE_FIJADA }
      : { id: "peso", rotulo: "Peso de los datos", valor: textoDelPeso(resumen.peso_estimado_bytes), nota: textoDelArmado(resumen.segundos_estimados) },
  ];
  // Un bloque se omite en varios archivos (uno por combinación): se cuentan bloques, no archivos.
  const omitidos = new Set(resumen.omitidos.map((o) => `${o.pagina}/${o.bloque}`)).size;

  return (
    <Hoja className="tablero-publicacion-paquete">
      <ColumnasDeHoja proporcion="ancha">
      <div className="tablero-hoja-col" data-qa-geometry-group="tablero/publicacion/principal" data-qa-geometry-contract="intrinsic">
        <SeccionDeHoja titulo="Contenido" icono={Package} grupo="tablero/publicacion/contenido-partes">
          <CifrasEnTarjeta cifras={cifras} grupo="tablero/publicacion/contenido" />
          <h4 className="tablero-publicacion-subtitulo">Páginas</h4>
          <ul className="tablero-hoja-lista tablero-publicacion-paginas" data-qa-geometry-group="tablero/publicacion/paginas" data-qa-geometry-contract="intrinsic">
            {tablero.paginas.map((p) => (
              <li key={p.id} className="tablero-hoja-renglon">
                <strong>{p.nombre || "Página sin nombre"}</strong>
                <span>{plural(p.bloques.length, "bloque")}</span>
              </li>
            ))}
          </ul>
          <h4 className="tablero-publicacion-subtitulo">También viaja</h4>
          <ul className="tablero-publicacion-lista tablero-publicacion-marcas">
            {queMasViaja(resumen).map((x) => (
              <li key={x.id} data-si={x.si ? "si" : "no"}>
                {x.si ? <Check size={14} aria-hidden="true" /> : <Minus size={14} aria-hidden="true" />}
                <span>{x.texto}</span>
              </li>
            ))}
          </ul>
        </SeccionDeHoja>
        <RecorridosAPublicar tablero={tablero} causaDelHtml={htmlElegible(resumen) ? null : causaDelHtmlApagado(resumen)} />
        {resumen.efecto ? <PanelEfecto efecto={resumen.efecto} /> : null}
      </div>

      <div className="tablero-hoja-col" data-qa-geometry-group="tablero/publicacion/lateral" data-qa-geometry-contract="intrinsic">
        <SeccionDeHoja titulo="Destino" icono={Globe2}>
          <ul className="tablero-publicacion-destinos" data-qa-geometry-group="tablero/publicacion/destinos" data-qa-geometry-contract="intrinsic">
            <li>
              <FolderOpen size={18} aria-hidden="true" />
              <span className="tablero-publicacion-destino-texto"><strong>Carpeta o zip</strong><small>Junto al proyecto</small></span>
              <EstadoChip label="Disponible" tone="success" />
            </li>
            <FilaDelHtml resumen={resumen} />
            <FilaDelEnlace onAbrirConexiones={onAbrirConexiones} />
          </ul>
          {previsto ? (
            <Alert kind="warn">{causaDelFallo(previsto, "", resumen).causa}</Alert>
          ) : null}
          {pendientes ? (
            <Alert
              kind="warn"
              acciones={onVerBloque && sinTerminar[0] ? (
                <PulsoButton variant="secondary" size="sm" nav onClick={() => onVerBloque(sinTerminar[0].paginaId, sinTerminar[0].id)}>
                  {sinTerminar.length === 1 ? "Verlo en el Dashboard" : "Ver el primero en el Dashboard"}
                </PulsoButton>
              ) : undefined}
            >
              <strong>{pendientes.titulo}</strong>
              {`: ${pendientes.detalle}.`}
            </Alert>
          ) : null}
          {previsto === "E_TABLERO_RECORRIDO" ? <AvisosDeRecorridos laminas={laminas} onIrARecorridos={() => onIrA("recorridos")} /> : null}
          {omitidos ? (
            <p className="tablero-publicacion-nota">
              {`${plural(omitidos, "bloque")} no ${omitidos === 1 ? "se calcula" : "se calculan"} con dos filtros a la vez: con esa combinación ${omitidos === 1 ? "muestra" : "muestran"} su cifra con un solo filtro.`}
            </p>
          ) : null}
        </SeccionDeHoja>

        {practicas ? <SugerenciasDePracticas practicas={practicas} onVer={onVerBloque} /> : null}

        <SeccionDeHoja titulo="Filtros del lector" icono={Filter} cuenta={filtros.length || null}>
          {filtros.length ? (
            <ul className="tablero-publicacion-filtros">
              {filtros.map((v) => {
                const cats = fuente?.variables.find((x) => x.variable === v)?.categorias ?? [];
                return (
                  <li key={v}>
                    <strong>{rotulo(v)}</strong>
                    <span className="tablero-publicacion-categorias">
                      {cats.map((c) => <span key={c.codigo}>{c.etiqueta ?? c.codigo}</span>)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="tablero-hoja-vacio">Sin filtros: el lector ve todo el estudio.</p>
          )}
        </SeccionDeHoja>

        <SeccionDeHoja titulo="Alcance de la publicación" icono={ShieldCheck} grupo="tablero/publicacion/alcance">
          <h4 className="tablero-publicacion-subtitulo">Se publica</h4>
          <ul className="tablero-publicacion-lista tablero-publicacion-marcas">
            <li data-si="si"><Check size={14} aria-hidden="true" /><span>{combinaciones ? `Porcentajes del estudio completo y de ${plural(combinaciones, "combinación de filtros", "combinaciones de filtros")}, con la base de cada cifra` : "Porcentajes del estudio completo, con la base de cada cifra"}</span></li>
            {tablero.mostrar_casos ? <li data-si="si"><Check size={14} aria-hidden="true" /><span>El número de casos de cada opción</span></li> : null}
            <li data-si="si"><Check size={14} aria-hidden="true" /><span>Páginas, bloques y colores, sin datos de personas</span></li>
          </ul>
          <h4 className="tablero-publicacion-subtitulo">No se publica</h4>
          <ul className="tablero-publicacion-lista tablero-publicacion-marcas">
            <li data-si="no"><Minus size={14} aria-hidden="true" /><span>La base de datos, ni respuestas por persona ni identificadores</span></li>
            {tablero.mostrar_casos ? null : <li data-si="no"><Minus size={14} aria-hidden="true" /><span>El número de casos de cada opción</span></li>}
            <li data-si="no"><Minus size={14} aria-hidden="true" /><span>Los recorridos, que se publican aparte</span></li>
          </ul>
        </SeccionDeHoja>
      </div>
      </ColumnasDeHoja>
    </Hoja>
  );
}
