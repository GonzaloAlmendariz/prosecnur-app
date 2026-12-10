# Liquid Glass (copia)

Componentes de [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT, ver `LICENSE`),
copiados del commit 476bd84 de ese repositorio. Solo están los archivos que usa la prueba de
Material de campo: el motor (`engine.ts`, `dom-snapshot.ts`, `glass-layer.tsx`), `GlassButton`,
`GlassSelect` con su `glass-popup.tsx` y el `Switch` de `controls/`.

Un único cambio respecto del original, el mismo del prototipo (`prototipos/liquid-glass/`):
`setGlassControlOptics()` en `glass-layer.tsx`, que `glass-popup.tsx` aplica también al control de
un select, para atenuar el bisel de dos tonos. Se fija en `src/lib/vidrio/vidrio.ts`.

No se edita a mano. La integración con el kit vive en `src/components/vidrio/` y `src/lib/vidrio/`.
