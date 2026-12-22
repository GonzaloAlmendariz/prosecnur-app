# Checklist: interfaz de Gráficos, ronda 1 (2026-12-22)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-22
Autoridad: pedido de Gonzalo del 2026-12-22 (rondas de mejora de la interfaz de Gráficos). No reabre las decisiones GI1 a GI7.

Alcance: cabecera, Láminas, Informe y Salida. Formato y Plantillas van en su propio frente.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| U1 | La cabecera no muestra cifras mientras el informe se lee, ni repite el nombre del proyecto abierto | `laminas/BarraLaminas.tsx` | Hecho |
| U2 | Estructura: filas de 40 px seguidas; el punto de estado solo cuando hay algo que atender | `laminas/estructuraInforme.css`, `FilaLaminaContenido.tsx` | Hecho. Los 8 px de más entre filas venían de una clase compartida con `contenidoEspecial.css` |
| U3 | Informe, Comparaciones: un panel con el estado vigente y sus acciones | `informe/PestanaInforme.tsx`, `modeloInforme.ts` | Hecho |
| U4 | Salida: conteo y etiqueta de tipo sin repetir; la lista de partes no corta su detalle | `salida/`, `components/listaPartesModelo.ts` | Hecho |
| U5 | Tipo de lámina: zonas de gráfico visibles; "Comparar" al pasar, enfocar o elegir | `laminas/selectores/` | Hecho |
| U6 | Tipo de gráfico: galería continua por familia, que abre en la familia del gráfico actual | `laminas/selectores/SelectorTipoGrafico.tsx` | Hecho |
| U7 | Públicos de Cobertura: lista plana y "Base principal" en lugar de "Default" | `laminas/gruposPadron/` | Hecho |
| U8 | Nombre bajo el ícono en el riel de Gráficos | `components/ContextTabRail.tsx` (`nombresAbajo`) | En la rama, por aprobar: se aparta del riel solo con ícono de los demás módulos y lo decide Gonzalo |
| U9 | Ventana de 1280: chip del proyecto centrado con la barra de módulos; la barra de acciones de Estructura no repite el número de la lámina, que se cortaba | `app/theme.css`, `laminas/estructuraInforme.css` | Hecho |
