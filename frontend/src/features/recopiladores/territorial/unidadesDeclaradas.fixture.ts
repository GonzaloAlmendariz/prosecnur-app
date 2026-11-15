// ADR 0147 §6 y §7: lo que devuelve GET campaigns/territorial/unidades con dimensiones declaradas y fichas.
export const UNIDADES_DECLARADAS = {
  ok: true, campaign_id: "territorial.principal", fase: "field", kind: "cuotas", unit_type: "territorial_ficha",
  declarado: true, n_fichas: 2, n_zonas: 1, n_entrevistas: 16, enviado_at: "2026-11-15T10:00:00Z", sample_fingerprint: "sha256:x", stale: false,
  dimensiones: [
    { clave: "sexo", etiqueta: "Sexo", tipo: "sexo", niveles: [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }] },
    { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "no_cursa", etiqueta: "No cursa" }] },
  ],
  filtro_edad: { min: 18, max: 25 },
  avisos: [{ code: "W_HOJAS_RUTA_CUOTA_X", message: "Comas: la cuota no se reparte exacta, sobra 1 encuesta." }],
  units: [1, 2].map((i) => ({
    unit_id: `F00${i}`, unit_type: "territorial_ficha", tipo_unidad: "ficha", role: "ficha", label: `Ficha ${i}`, n: 8, ump: i,
    rango_inicio: (i - 1) * 8 + 1, rango_fin: i * 8, sede: null, zona_o_area: "150110", zona_o_area_nombre: "Comas",
    estrato: [], estrato_rotulo: "", area_asignada: [], tope_por_punto: null,
    cuotas: [
      { celda: { sexo: "hombre", condicion: "cursa" }, rotulo: "Hombre, cursa", n: 2 },
      { celda: { sexo: "mujer", condicion: "no_cursa" }, rotulo: "Mujer, no cursa", n: 2 },
    ],
  })),
  unidades_cuota: [{
    unit_id: "150110", unit_type: "territorial_zona", tipo_unidad: "zona", role: "zona", label: "Comas", ubigeo: "150110", n: 16, sede: null, zonas: ["150110"],
    dimensiones: [{ clave: "sexo", etiqueta: "Sexo", tipo: "sexo" }, { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "no_cursa", etiqueta: "No cursa" }] }],
    cuotas: [
      { celda: { sexo: "hombre", condicion: "cursa" }, rotulo: "Hombre, cursa", n: 4 },
      { celda: { sexo: "hombre", condicion: "no_cursa" }, rotulo: "Hombre, no cursa", n: 4 },
      { celda: { sexo: "mujer", condicion: "cursa" }, rotulo: "Mujer, cursa", n: 4 },
      { celda: { sexo: "mujer", condicion: "no_cursa" }, rotulo: "Mujer, no cursa", n: 4 },
    ],
  }],
};

