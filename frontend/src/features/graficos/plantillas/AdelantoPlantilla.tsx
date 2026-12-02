// Adelanto visual de una plantilla: sus láminas tipo dibujadas como salen en el PowerPoint (portada con logos, índice,
// sección y una pregunta con los colores del estilo) y lo que declara de estilo, formato y contenido. Los colores salen
// del perfil de estilo (modeloAdelantoVisual.ts) y los textos, del estudio cuando ya se leyó el cuestionario.

import type { CSSProperties } from "react";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import type { PlantillaInforme } from "./catalogoPlantillas";
import { conteo } from "./modeloPlantillas";
import { laminasDeEjemplo, rasgosDePlantilla, type TipoLaminaEjemplo } from "./modeloAdelanto";
import { BARRAS_EJEMPLO, aparienciaDePlantilla, type AparienciaPlantilla, type TextosAdelanto } from "./modeloAdelantoVisual";
import "./marcasPlantilla.css";

const LOGO_PULSO = "/logos-estandar/pulso.png";
const LOGO_PUCP = "/logos-estandar/pucp.png";

/** La portada como sale en el PowerPoint. También la dibuja la muestra de Identidad (MuestraIdentidad.tsx). */
export function Portada({ a, textos }: { a: AparienciaPlantilla; textos: Pick<TextosAdelanto, "titulo"> }) {
  if (a.portada === "acnur") {
    return (
      <>
        <span className="adl-portada-texto">
          <span className="adl-titulo-portada is-mayusculas">{textos.titulo}</span>
          <i className="adl-subtitulo-portada" />
        </span>
        <img className="adl-logo is-pie is-blanco" src={LOGO_PULSO} alt="" />
      </>
    );
  }
  return (
    <>
      <span className="adl-logos">
        <img className="adl-logo" src={LOGO_PULSO} alt="" />
        {a.portada === "pulso" ? <img className="adl-logo" src={LOGO_PUCP} alt="" /> : null}
      </span>
      <span className="adl-portada-texto is-centrada">
        {a.portada === "pulso" ? <i className="adl-antetitulo" /> : null}
        <span className="adl-titulo-portada">{textos.titulo}</span>
        {a.portada === "pulso" ? <i className="adl-regla" /> : null}
      </span>
    </>
  );
}

function Lineas({ textos, n }: { textos: readonly string[]; n: number }) {
  return (
    <span className="adl-lineas">
      {Array.from({ length: n }, (_, i) => (
        textos[i] ? <span key={i} className="adl-linea-texto">{i + 1}. {textos[i]}</span> : <i key={i} className="adl-linea" />
      ))}
    </span>
  );
}

function Dibujo({ tipo, a, textos }: { tipo: TipoLaminaEjemplo; a: AparienciaPlantilla; textos: TextosAdelanto }) {
  if (tipo === "portada") return <Portada a={a} textos={textos} />;
  if (tipo === "indice") {
    return (
      <>
        <span className="adl-titulo-lamina">Índice</span>
        <Lineas textos={textos.secciones} n={4} />
      </>
    );
  }
  if (tipo === "seccion") {
    return (
      <span className="adl-seccion">
        <span className="adl-seccion-numero">1</span>
        {textos.secciones[0] ? <span className="adl-titulo-seccion">{textos.secciones[0]}</span> : <i className="adl-titulo-seccion-vacio" />}
      </span>
    );
  }
  if (tipo === "mapa") {
    return (
      <>
        <span className="adl-titulo-lamina">Cobertura</span>
        <span className="adl-mapa"><b /><b /><b /><b /><b /><b /><b /><b /></span>
      </>
    );
  }
  return (
    <>
      {textos.pregunta ? <span className="adl-titulo-lamina is-pregunta">{textos.pregunta}</span> : <i className="adl-titulo-vacio" />}
      <span className="adl-grafico">
        {BARRAS_EJEMPLO.map((ancho, i) => (
          <span key={i} className="adl-barra-fila">
            <i className="adl-barra-rotulo" />
            <b className="adl-barra" style={{ width: `${ancho}%` }} />
          </span>
        ))}
      </span>
      {a.portada === "acnur" ? <img className="adl-logo is-pie" src={LOGO_PULSO} alt="" /> : null}
    </>
  );
}

/** Los colores de la apariencia como variables `--adl-*` de plantillas.css. */
export function varsAdelanto(a: AparienciaPlantilla): CSSProperties {
  return {
    "--adl-titulo-portada": a.tituloPortada,
    "--adl-acento-portada": a.acentoPortada,
    "--adl-titulo-lamina": a.tituloLamina,
    "--adl-titulo-seccion": a.tituloSeccion,
    "--adl-barras": a.barras,
  } as CSSProperties;
}

export function AdelantoPlantilla({ plantilla, perfil, textos }: {
  plantilla: PlantillaInforme;
  /** El perfil de estilo de la plantilla, cuando el backend ya lo mandó. */
  perfil: PptStyleProfileMeta | null;
  textos: TextosAdelanto;
}) {
  const laminas = laminasDeEjemplo(plantilla);
  const a = aparienciaDePlantilla(plantilla, perfil);
  const estilo = varsAdelanto(a);
  return (
    <div className="pulso-plantillas-adelanto">
      <ol
        className="pulso-plantillas-laminas"
        aria-label={`Láminas de ejemplo de ${plantilla.nombre}`}
        style={estilo}
        data-portada={a.portada}
        data-qa-geometry-group="graficos/plantillas-laminas-ejemplo"
        data-qa-geometry-contract="equal"
      >
        {laminas.map((l) => (
          <li key={l.tipo} className="pulso-plantillas-lamina" data-tipo={l.tipo}>
            <span className="pulso-plantillas-lamina-dibujo" aria-hidden="true" data-tipo={l.tipo} data-qa-geometry-exento="miniatura de la lámina">
              <Dibujo tipo={l.tipo} a={a} textos={textos} />
            </span>
            <span className="pulso-plantillas-lamina-rotulo">{l.rotulo}</span>
          </li>
        ))}
      </ol>
      <dl className="pulso-plantillas-rasgos">
        {rasgosDePlantilla(plantilla).map((r) => (
          <div key={r.clave}>
            <dt>{r.rotulo}</dt>
            <dd>{r.valor}</dd>
          </div>
        ))}
        {plantilla.enBlanco ? null : (
          <div>
            <dt>Colores</dt>
            <dd className="pulso-plantillas-paleta">
              {a.paleta.map((c, i) => <i key={`${c}-${i}`} style={{ background: c }} aria-hidden="true" />)}
              <span className="pulso-sr-only">{conteo(a.paleta.length, "color", "colores")}</span>
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
