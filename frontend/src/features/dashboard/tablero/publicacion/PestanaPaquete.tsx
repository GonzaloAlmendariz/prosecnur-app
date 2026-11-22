/**
 * Publicación > Paquete (prototipo aprobado `22-v14-maq-despues-publicacion-final`; contrato E8, 13.7). Lo que
 * tendría el tablero publicado antes de armarlo: contenido, páginas, qué más viaja, efecto de la regla de cifras,
 * filtros del lector y lo que se publica y lo que no. El destino es la carpeta o el zip; el enlace público queda
 * previsto y sin botón hasta que el estudio tenga cuenta de publicación (decisión pendiente del dueño).
 *
 * La vista previa en marcos de dispositivo del prototipo no está: necesita dibujar cada página en miniatura.
 */

import { Alert } from "../../../../components/Alert";
import { CifrasEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { EstadoChip } from "../../../../components/EstadoChip";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Check, Filter, FolderOpen, Globe2, Minus, Package, ShieldCheck, UploadCloud } from "../../../../vendor/lucide-react";
import type { FuenteDelTablero, ResumenDelPaquete, Tablero } from "../modelo/tipos";
import { AvisosDeRecorridos, type LaminaConAvisos } from "./AvisosDeRecorridos";
import { falloPrevisto, causaDelFallo, plural, textoDelPeso, textoDelTiempo } from "./modeloPublicacion";
import { PanelEfecto } from "./PanelEfecto";

export type PestanaPaqueteProps = {
  tablero: Tablero;
  fuente: FuenteDelTablero | null;
  resumen: ResumenDelPaquete;
  rotulo: (variable: string) => string;
  laminas: readonly LaminaConAvisos[];
  ocupado: boolean;
  onPublicar: () => void;
  onIrA: (seccion: "recorridos" | "datos" | "diseno") => void;
};

function Titulo({ icono, texto }: { icono: JSX.Element; texto: string }) {
  return <span className="tablero-datos-titulo">{icono}{texto}</span>;
}

/** Lo que viaja además de páginas y bloques. */
function queMasViaja(r: ResumenDelPaquete): { id: string; texto: string; si: boolean }[] {
  return [
    { id: "recorridos", texto: r.viaja.recorridos ? `${plural(r.viaja.recorridos, "recorrido")} con ${plural(r.viaja.pasos, "lámina")}` : "Sin recorridos", si: r.viaja.recorridos > 0 },
    { id: "imagenes", texto: r.viaja.imagenes ? `${plural(r.viaja.imagenes, "imagen", "imágenes")} del tablero` : "Sin imágenes", si: r.viaja.imagenes > 0 },
    { id: "geo", texto: r.viaja.geo ? "Contornos de los mapas" : "Sin mapas", si: r.viaja.geo },
    { id: "visor", texto: r.viaja.visor ? "El visor que abre el tablero sin la app" : "Sin el visor: la app no lo tiene compilado", si: r.viaja.visor },
  ];
}

export function PestanaPaquete({ tablero, fuente, resumen, rotulo, laminas, ocupado, onPublicar, onIrA }: PestanaPaqueteProps) {
  const previsto = falloPrevisto(resumen);
  const filtros = tablero.cortes.variables;
  const categorias = filtros.reduce((n, v) => n + (fuente?.variables.find((x) => x.variable === v)?.categorias.length ?? 0), 0);
  const cifras = [
    { id: "paginas", rotulo: resumen.paginas === 1 ? "Página" : "Páginas", valor: formatoConteo(resumen.paginas) },
    { id: "bloques", rotulo: resumen.bloques === 1 ? "Bloque" : "Bloques", valor: formatoConteo(resumen.bloques) },
    { id: "filtros", rotulo: filtros.length === 1 ? "Filtro" : "Filtros", valor: formatoConteo(filtros.length), nota: categorias ? plural(categorias, "categoría") : undefined },
    { id: "estados", rotulo: "Combinaciones de filtros", valor: formatoConteo(resumen.estados), nota: filtros.length ? (resumen.filtros.cruzar_dos ? "Uno y dos filtros" : "Un filtro a la vez") : "Sin filtros" },
    { id: "peso", rotulo: "Peso de los datos", valor: textoDelPeso(resumen.peso_estimado_bytes), nota: `Sin contar el visor. ${textoDelTiempo(resumen.segundos_estimados)}` },
  ];
  // Un bloque se omite en varios archivos (uno por combinación): se cuentan bloques, no archivos.
  const omitidos = new Set(resumen.omitidos.map((o) => `${o.pagina}/${o.bloque}`)).size;

  return (
    <div className="tablero-publicacion-paquete">
      <div className="tablero-publicacion-principal" data-qa-geometry-group="tablero/publicacion/principal" data-qa-geometry-contract="intrinsic">
        <Panel className="tablero-datos-panel" title={<Titulo icono={<Package size={16} aria-hidden="true" />} texto="Contenido del tablero publicado" />}>
          <CifrasEnTarjeta cifras={cifras} grupo="tablero/publicacion/contenido" />
          <h3 className="tablero-publicacion-subtitulo">Páginas</h3>
          <ul className="tablero-publicacion-paginas">
            {tablero.paginas.map((p) => (
              <li key={p.id}>
                <strong>{p.nombre || "Página sin nombre"}</strong>
                <span>{plural(p.bloques.length, "bloque")}</span>
              </li>
            ))}
          </ul>
          <h3 className="tablero-publicacion-subtitulo">También viaja</h3>
          <ul className="tablero-publicacion-lista tablero-publicacion-marcas">
            {queMasViaja(resumen).map((x) => (
              <li key={x.id} data-si={x.si ? "si" : "no"}>
                {x.si ? <Check size={14} aria-hidden="true" /> : <Minus size={14} aria-hidden="true" />}
                <span>{x.texto}</span>
              </li>
            ))}
          </ul>
        </Panel>
        {resumen.efecto ? <PanelEfecto efecto={resumen.efecto} /> : null}
      </div>

      <div className="tablero-publicacion-lateral" data-qa-geometry-group="tablero/publicacion/lateral" data-qa-geometry-contract="intrinsic">
        <Panel className="tablero-datos-panel" title={<Titulo icono={<Globe2 size={16} aria-hidden="true" />} texto="Destino" />}>
          <ul className="tablero-publicacion-destinos">
            <li>
              <FolderOpen size={18} aria-hidden="true" />
              <span className="tablero-publicacion-destino-texto"><strong>Carpeta o zip</strong><small>Se guarda junto al proyecto para abrirlo en local o entregarlo.</small></span>
              <EstadoChip label="Elegido" tone="success" />
            </li>
            <li data-pendiente="si">
              <Globe2 size={18} aria-hidden="true" />
              <span className="tablero-publicacion-destino-texto"><strong>Enlace público</strong><small>Se habilita cuando el estudio tenga una cuenta de publicación.</small></span>
              <EstadoChip label="Pendiente" tone="neutral" detail="Falta decidir la cuenta y el lugar donde se publican los tableros." />
            </li>
          </ul>
          {previsto ? (
            <Alert kind="warn">{causaDelFallo(previsto, "", resumen).causa}</Alert>
          ) : null}
          {previsto === "E_TABLERO_RECORRIDO" ? <AvisosDeRecorridos laminas={laminas} onIrARecorridos={() => onIrA("recorridos")} /> : null}
          <PulsoButton variant="primary" className="tablero-publicacion-publicar" disabled={ocupado || previsto !== null} onClick={onPublicar}>
            <UploadCloud size={15} aria-hidden="true" />
            Publicar
          </PulsoButton>
          {omitidos ? (
            <p className="tablero-publicacion-nota">
              {`${plural(omitidos, "bloque")} no ${omitidos === 1 ? "se calcula" : "se calculan"} con dos filtros a la vez: con esa combinación ${omitidos === 1 ? "muestra" : "muestran"} su cifra con un solo filtro.`}
            </p>
          ) : null}
        </Panel>

        <Panel className="tablero-datos-panel" title={<Titulo icono={<Filter size={16} aria-hidden="true" />} texto="Filtros del lector" />}>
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
            <p className="tablero-publicacion-nota">El tablero no declara filtros: el lector ve el estudio completo. Se declaran en Datos.</p>
          )}
        </Panel>

        <Panel className="tablero-datos-panel" title={<Titulo icono={<ShieldCheck size={16} aria-hidden="true" />} texto="Lo que se publica y lo que no" />}>
          <h3 className="tablero-publicacion-subtitulo">Se publica</h3>
          <ul className="tablero-publicacion-lista tablero-publicacion-marcas">
            <li data-si="si"><Check size={14} aria-hidden="true" /><span>{`Porcentajes de ${plural(resumen.estados, "combinación de filtros", "combinaciones de filtros")}, con la base de cada cifra`}</span></li>
            {tablero.mostrar_casos ? <li data-si="si"><Check size={14} aria-hidden="true" /><span>El número de casos de cada opción</span></li> : null}
            <li data-si="si"><Check size={14} aria-hidden="true" /><span>Páginas, bloques, colores y recorridos, sin datos de personas</span></li>
          </ul>
          <h3 className="tablero-publicacion-subtitulo">No se publica</h3>
          <ul className="tablero-publicacion-lista tablero-publicacion-marcas">
            <li data-si="no"><Minus size={14} aria-hidden="true" /><span>La base de datos, ni respuestas por persona ni identificadores</span></li>
            {tablero.mostrar_casos ? null : <li data-si="no"><Minus size={14} aria-hidden="true" /><span>El número de casos de cada opción</span></li>}
            <li data-si="no"><Minus size={14} aria-hidden="true" /><span>El número de casos de cada categoría de filtro</span></li>
            <li data-si="no"><Minus size={14} aria-hidden="true" /><span>Las notas del expositor de los recorridos</span></li>
          </ul>
        </Panel>
      </div>
    </div>
  );
}
