// Una fuente conectada al monitoreo, en Insumos de los cuatro modos
// (rediseño del 9 dic 2026: "el agregador de conexiones se ve simplón y poco
// cuidado"). Antes cada modo tenía su propia fila (lista en telefónico, tabla
// en territorial y aulas, ficha en Multiactor) con el estado, el volumen y la
// lectura en sitios distintos. Ahora es una tarjeta con la misma gramática que
// las campañas de Material:
//
//   - quién es: el ícono del tipo de fuente, el papel que cumple en el estudio
//     con su servicio, el nombre entero y el detalle (pestaña, rango,
//     formulario);
//   - los datos que la fuente publica (registros, última lectura y lo propio
//     del modo) en celdas con rótulo;
//   - a la derecha, su estado y la acción.
// En una fila cuando hay ancho; en un panel angosto los datos bajan.
//
// La tarjeta no calcula nada: cada modo le pasa lo que ya sabe.

import type { ReactNode } from "react";

import { EstadoChip } from "../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import type { LucideIcon } from "../../../vendor/lucide-react";
import "./tarjetaDeConexion.css";

export type DatoDeConexion = {
  rotulo: string;
  valor: ReactNode;
  /** Línea chica bajo el valor ("70 UMP citadas"). */
  nota?: ReactNode;
  /** Pinta el valor como dato faltante o con problema. */
  tono?: "aviso" | "error";
  /** El valor es una cifra: va en tabular. */
  cifra?: boolean;
};

export type TarjetaDeConexionProps = {
  icono: LucideIcon;
  /** El papel en el estudio: "Universo y barrido", "Respuestas", "Plan de cursos-horario". */
  papel: string;
  /** Servicio donde vive ("Google Sheets", "Kobo"); se pinta como marca. */
  servicio?: string;
  /** Otras marcas ("De Material de campo", "Condicional", "Apagada"). */
  marcas?: readonly { texto: string; tono?: "material" | "aviso" | "neutro" }[];
  /** El nombre de la fuente; puede ser un campo editable. */
  nombre: ReactNode;
  detalle?: ReactNode;
  estado?: { texto: string; tono: ChromeStatusTone } | null;
  datos: readonly DatoDeConexion[];
  /** Botones de la banda, a la derecha. */
  acciones?: ReactNode;
  /** Contenido extra bajo la cabecera (un aviso de la fuente). */
  children?: ReactNode;
  apagada?: boolean;
  /** Tarjeta elegida en una lista con detalle (Multiactor). */
  elegida?: boolean;
  /** Clave para pruebas y capturas. */
  clave?: string;
  className?: string;
};

export function TarjetaDeConexion({
  icono: Icono, papel, servicio, marcas = [], nombre, detalle, estado, datos, acciones, children, apagada = false, elegida = false, clave, className,
}: TarjetaDeConexionProps) {
  const clases = ["mon-conexion", apagada ? "is-apagada" : null, elegida ? "is-elegida" : null, className].filter(Boolean).join(" ");
  return (
    <article className={clases} data-fuente={clave} aria-label={`${papel}${typeof nombre === "string" ? `: ${nombre}` : ""}`}>
      <div className="mon-conexion-fila">
        <span className="mon-conexion-icono" aria-hidden="true"><Icono size={20} /></span>
        <div className="mon-conexion-quien">
          <div className="mon-conexion-papel">
            <span>{papel}</span>
            {servicio ? <em className="mon-conexion-marca">{servicio}</em> : null}
            {marcas.map((marca) => (
              <em key={marca.texto} className={`mon-conexion-marca is-${marca.tono ?? "neutro"}`}>{marca.texto}</em>
            ))}
          </div>
          <div className="mon-conexion-nombre">{nombre}</div>
          {detalle ? <div className="mon-conexion-detalle">{detalle}</div> : null}
        </div>
        <dl className="mon-conexion-datos">
          {datos.map((dato) => (
            <div key={dato.rotulo} className={["mon-conexion-dato", dato.tono ? `is-${dato.tono}` : null].filter(Boolean).join(" ")}>
              <dt>{dato.rotulo}</dt>
              <dd>
                <span className={dato.cifra ? "is-cifra" : undefined}>{dato.valor}</span>
                {dato.nota ? <small>{dato.nota}</small> : null}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mon-conexion-lado">
          {estado ? <EstadoChip label={estado.texto} tone={estado.tono} /> : null}
          {acciones ? <div className="mon-conexion-acciones">{acciones}</div> : null}
        </div>
      </div>
      {children ? <div className="mon-conexion-extra">{children}</div> : null}
    </article>
  );
}

/** Lista de tarjetas con su cabecera (título, resumen y acciones del modo). */
export function ListaDeConexiones({
  titulo, resumen, acciones, children, vacio, className, ariaLabel,
}: {
  titulo: ReactNode;
  resumen?: ReactNode;
  acciones?: ReactNode;
  children: ReactNode;
  /** Lo que se dice cuando no hay fuentes. */
  vacio?: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <section className={["mon-conexiones", className].filter(Boolean).join(" ")} aria-label={ariaLabel ?? (typeof titulo === "string" ? titulo : undefined)}>
      <header className="mon-conexiones-cabecera">
        <div>
          <strong>{titulo}</strong>
          {resumen ? <span>{resumen}</span> : null}
        </div>
        {acciones ? <div className="mon-conexiones-acciones">{acciones}</div> : null}
      </header>
      {vacio ?? <div className="mon-conexiones-lista">{children}</div>}
    </section>
  );
}
