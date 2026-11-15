// Quién manda en las reglas del informe (R1 del rediseño, 2026-10-15): la regla general del informe, la de un tipo de
// gráfico y la de un gráfico desde su tarjeta en Láminas. Manda la más específica; cada regla dice debajo qué tipos y
// qué gráficos tienen la suya.

const NIVELES = [
  { titulo: "Informe", texto: "La regla general, para todo el informe" },
  { titulo: "Tipo de gráfico", texto: "Una para cada tipo, como las tortas" },
  { titulo: "Un gráfico", texto: "Desde su tarjeta en Láminas" },
] as const;

export function NivelesReglas() {
  return (
    <div className="pulso-f6-niveles" role="note" aria-label="Manda la más específica" data-qa-geometry-member>
      <span className="pulso-f6-niveles-lab" aria-hidden="true">Manda la más específica</span>
      <ol className="pulso-f6-niveles-lista" data-qa-geometry-group="graficos/f6-niveles" data-qa-geometry-contract="intrinsic">
        {NIVELES.map((n, i) => (
          <li key={n.titulo} className="pulso-f6-nivel">
            {i > 0 ? <span className="pulso-f6-nivel-flecha" aria-hidden="true">›</span> : null}
            <span className="pulso-f6-nivel-texto"><b>{n.titulo}</b><small>{n.texto}</small></span>
          </li>
        ))}
      </ol>
    </div>
  );
}
