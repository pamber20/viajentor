# Guía de Esquema y Coherencia UI/UX — Viajentor 2.0

Este documento define el esquema estándar que deben seguir **todas las secciones actuales y nuevas** de **Viajentor 2.0** para garantizar coherencia visual, operativa y técnica en toda la plataforma (modo claro, modo oscuro y marcas white-label multi-agencia).

---

## 1. Principios de diseño

1. **Mesa operativa editorial para agencias de viajes:** la interfaz prioriza el dato accionable (destinos, fechas, pasajeros, tarifas, saldos y vencimientos) sobre la decoración.
2. **Coherencia estructural al navegar:** cambiar entre *Cotizaciones*, *Paquetes*, *Viajes*, *Pagos*, *Vouchers*, *Proveedores*, *Seguimiento* o *Calendario Operativo* debe sentirse como una sola aplicación con la misma cabecera, barra de filtros, ritmo y estados de interacción.
3. **Un solo acento dominante:** la barra lateral (configurable en **Ajustes → Marca** entre oscura azul marino `.nav-dark` o clara siguiendo el tema, y colapsable entre `224px` expandida por defecto y `60px` solo íconos con tooltips) funciona como ancla neutra y el color white-label de la agencia (`--accent` / `brand-*`) guía únicamente las acciones primarias y el elemento activo.
4. **Accesibilidad y contraste garantizados (WCAG AA):** ningún componente puede romper el modo oscuro ni los pisos validados en `tests/unit/contraste-temas.test.ts`.
5. **Lenguaje claro de agencia:** textos en voz activa, *Sentence case* (sin abusar de MAYÚSCULAS), orientados al asesor turístico y no a la arquitectura interna.

---

## 2. Esquema estándar de toda sección (Layout de 3 franjas)

Toda pantalla dentro de `src/app/(app)/` debe organizarse en un contenedor `flex h-full flex-col overflow-y-auto bg-background` con **3 franjas bien definidas**:

```text
+-----------------------------------------------------------------------+
| FRANJA 1: <PageHeader /> (bg-card, border-b)                          |
| Título (20px bold)  [Badge opcional]              [Acciones / + CTA]  |
| Subtítulo conciso en 1 línea (13px text-text-3)                       |
| --------------------------------------------------------------------- |
| Métricas inline opcionales:  Total 24   Activos 18   Pendientes 6     |
+-----------------------------------------------------------------------+
| FRANJA 2: Barra de búsqueda y filtros (bg-subtle, border-b)           |
| [🔍 Buscar...]          [Filtros de estado / categoría]   [Vista ⊞/☰] |
+-----------------------------------------------------------------------+
| FRANJA 3: Contenido principal (flex-1 p-4 sm:p-6)                     |
| Grilla de tarjetas (1/2/3 cols), tabla operativa o vista calendario   |
+-----------------------------------------------------------------------+
```

### Reglas por franja

- **Franja 1 — `<PageHeader>` (`src/components/ui/page-header.tsx`):**
  - Usar siempre `<PageHeader>` en lugar de cabeceras artesanales con `<h1>` de tamaños distintos.
  - **Prohibido** abrir una sección con filas de 3 o 4 tarjetas KPI gigantes (`rounded-2xl` con ícono `40×40`) que empujan el contenido hacia abajo; usar la prop `metrics` de `<PageHeader>` (franja compacta inline con `tabular-nums`).
  - Máximo **1 botón primario** (`variant="default"`) a la derecha; acciones secundarias en `variant="outline"`.
- **Franja 2 — Barra de herramientas y filtros:**
  - Fondo `bg-subtle`, borde inferior `border-b border-border`, padding `px-4 py-3 sm:px-6`.
  - Buscador a la izquierda (`w-full sm:w-80`, altura `h-9`), chips de filtro o selector de vista (`Cuadrícula / Lista` o `Mes / Agenda`) a la derecha.
- **Franja 3 — Contenido principal:**
  - Padding `p-4 sm:p-6`.
  - Grillas de tarjetas: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4`.
  - Si hay panel lateral de detalle (ej. Calendario o Pagos), usar `grid grid-cols-1 lg:grid-cols-12 gap-5 items-start`.

---

## 3. Estándar de tarjetas (Cards) y comportamiento de Hover

Para evitar inconsistencias (como que las tarjetas de *Paquetes* se resalten al pasar el mouse y las de *Cotizaciones* no), se establecen **dos tipos de tarjeta**:

### A. Tarjeta de entidad / registro (Cotizaciones, Paquetes, Viajes, Proveedores)

Toda tarjeta que representa un registro operativo en una grilla **debe responder de forma uniforme al pasar el mouse (`hover`)**:

```tsx
<article className="group flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all duration-150 hover:border-brand hover:shadow-md">
  {/* Título dentro de la tarjeta */}
  <h3 className="text-sm font-bold text-foreground transition-colors group-hover:text-brand-ink">
    ...
  </h3>
</article>
```

**Comportamiento obligatorio en tarjetas de registro:**
- **Estado reposo:** `rounded-xl border border-border bg-card shadow-sm`.
- **Estado hover:** `hover:border-brand hover:shadow-md` (borde en color de marca de la agencia + elevación media).
- **Título en hover:** `group-hover:text-brand-ink` (legible tanto en tema claro como en tema oscuro).
- **Sin saltos exagerados:** no usar `hover:-translate-y-1` ni `hover:scale-*` en tarjetas (el micro-desplazamiento queda reservado solo a botones primarios).

**Anatomía estándar de una tarjeta de registro:**
1. **Cabecera:** identificador técnico en `font-mono text-xs font-semibold text-brand-ink` (ej. `COT-2026-0001`) + badge de estado a la derecha usando tokens semánticos.
2. **Resumen clave:** bloque interior `rounded-lg bg-subtle p-2.5 text-xs` con destino, fechas y pasajeros.
3. **Dato económico:** alineado con `tabular-nums`, etiqueta en `text-xs text-text-3` y monto en `text-base font-extrabold tabular-nums text-foreground`.
4. **Pie de acciones:** separado por `border-t border-border pt-3 mt-3`, acciones secundarias como `Button variant="ghost" size="sm"`, acción principal destacada a la derecha y eliminación con `text-danger-text hover:bg-danger-tint`.

### B. Tarjeta contenedora / formulario / panel de detalle

Bloques estáticos (formularios, paneles de configuración, resúmenes laterales) **no llevan efecto hover**:
- `rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm`.

---

## 4. Sistema de colores, modo oscuro y reglas de Tailwind 3

### Tokens semánticos obligatorios

| Uso | Clase Tailwind | Notas |
|---|---|---|
| Lienzo de página | `bg-background` | Claro `#ffffff`, oscuro `#1c263c` |
| Superficie de tarjeta | `bg-card` | Se adapta automáticamente al tema |
| Franja / bloque suave | `bg-subtle` | Claro `#f6f8fc`, oscuro `#141c30` |
| Panel / control inactivo | `bg-muted` / `bg-secondary` | Pills inactivos, segmented controls |
| Hover en filas o botones ghost | `hover:bg-accent` | Nunca usar `hover:bg-muted/40` |
| Texto principal / secundario / meta | `text-foreground`, `text-text-2`, `text-text-3` | Cumplen contraste AA |
| Bordes | `border-border`, `border-border-strong` | Nunca `border-slate-*` ni `border-gray-*` |
| Marca (white-label) | `bg-brand`, `text-brand-fg`, `bg-brand-tint`, `border-brand-soft`, `text-brand-ink` | Usar `text-brand-ink` para texto legible en ambos temas |
| Éxito / Activo / Pagado | `bg-success-tint`, `border-success-soft`, `text-success-text` | Reemplaza `emerald-*` / `green-*` |
| Alerta / Pendiente / Borrador | `bg-warning-tint`, `border-warning-soft`, `text-warning-text` | Reemplaza `amber-*` / `yellow-*` |
| Peligro / Vencido / Error | `bg-danger-tint`, `border-danger-soft`, `text-danger-text` | Reemplaza `rose-*` / `red-*` |
| Informativo / Enviado | `bg-info-tint`, `border-info-soft`, `text-info-text` | Reemplaza `blue-*` / `sky-*` |

### Prohibiciones estrictas en Tailwind 3

1. **Nunca usar modificadores `/opacity` sobre tokens `var(--x)`** (`bg-primary/10`, `bg-muted/30`, `border-brand/20`): Tailwind 3 los descarta en silencio y deja el elemento transparente. Usar el token de tinta correspondiente (`bg-brand-tint`, `bg-subtle`, `border-brand-soft`).
2. **Nunca usar `shadow-xs` ni `shadow-2xs`**: son utilidades de Tailwind v4 inexistentes en v3. Usar `shadow-sm`, `shadow-md` o `shadow-pop`.
3. **Nunca usar colores literales de Tailwind en la UI** (`bg-white`, `text-slate-600`, `text-emerald-600`, `bg-amber-50`): rompen el modo oscuro. *Única excepción:* generadores de PDF imprimibles en `src/components/travel/pdf/`.

---

## 5. Tipografía, números y microcopy

- **Fuentes self-hosted (100% offline en `src/app/fonts/`):**
  - `font-sans` (`Archivo`): interfaz completa, títulos, formularios y botones.
  - `font-mono` (`IBM Plex Mono`): **exclusivamente** para códigos de referencia (`COT-2026-0001`, `VCH-...`, PNR, pasaportes, horas). Nunca para etiquetas de texto.
- **Alineación numérica:** aplicar `tabular-nums` en todos los precios (COP/USD/EUR), fechas, conteos de badges y métricas.
- **Uso de mayúsculas:**
  - **Sentence case** en todos los títulos, botones, pestañas, encabezados de tabla y etiquetas de formulario (ej. *Cotizaciones turísticas*, *Crear paquete*, *Fecha de salida*).
  - **Prohibido** `uppercase tracking-wider` / `tracking-widest` en etiquetas.
  - Mantener mayúsculas únicamente en siglas reales (`COP`, `USD`, `PDF`, `PNR`, `SMTP`, `IA`, `CSV`) o inputs de códigos (`font-mono uppercase`).
- **Coherencia de vocabulario (CTA ↔ Toast):**
  - Botón *Crear paquete* → toast *Paquete creado*.
  - Botón *Crear cotización* / *Guardar cotización* → toast *Cotización guardada*.
  - Botón *Crear tarea* → toast *Tarea creada*.
  - Botón *Eliminar ...* → confirmar con `<ConfirmDialog variant="danger" />` → toast *... eliminado*.
- **Estados vacíos y errores:** nunca mostrar solo "Error" o una pantalla en blanco. Usar `<EmptyState>` con explicación breve y botón de acción directa; en errores de formulario usar `role="alert"` con `border-danger-soft bg-danger-tint text-danger-text`.

---

## 6. Primitivas obligatorias y accesibilidad

| Necesidad | Componente obligatorio | Regla |
|---|---|---|
| Cabecera de módulo | `@/components/ui/page-header` | Obligatorio en todas las vistas principales |
| Interruptor binario | `@/components/ui/switch` | Prohibido crear `role="switch"` manuales (`tests/unit/switch.test.ts`) |
| Confirmación destructiva | `@/components/ui/confirm-dialog` | Nunca usar `window.confirm()` |
| Notificaciones | `useToast()` (`@/components/ui/toast`) | Mensajes breves en voz activa |
| Estado vacío | `@/components/ui/empty-state` | Siempre con CTA cuando el usuario puede crear el primer registro |
| Navegación | `src/lib/nav.ts` | Actualizar `tests/unit/nav.test.ts` al agregar rutas |

- **Foco visible por teclado:** todo botón/enlace interactivo debe conservar `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`.
- **Movimiento reducido:** respetado globalmente en `globals.css` (`@media (prefers-reduced-motion: reduce)`).
- **Móvil:** inputs ≥ 16px en `< 768px` (regla global en `globals.css` para evitar auto-zoom en iOS) y tablas dentro de contenedores `overflow-x-auto`.

---

## 7. Homologación aplicada en secciones actuales

| Sección | Archivo | Estado |
|---|---|---|
| **Cotizaciones** | `src/components/travel/quotes/quotes-client.tsx` | Homologado: `group ... hover:border-brand hover:shadow-md` + `group-hover:text-brand-ink` y `tabular-nums`. |
| **Viajes** | `src/components/travel/trips/trips-client.tsx` | Homologado: mismo hover en cuadrícula, `group-hover:text-brand-ink` y `tabular-nums`. |
| **Paquetes** | `src/components/travel/packages/packages-client.tsx` | Homologado: `group-hover:text-brand-ink` para contraste AA en modo claro y oscuro. |
| **Vouchers** | `src/components/travel/vouchers/vouchers-client.tsx` | Homologado: tarjetas con `rounded-xl ... hover:border-brand hover:shadow-md`. |

---

## 8. Checklist antes de dar por terminada una nueva sección

- [ ] Usa `<PageHeader>` (sin tarjetas KPI gigantes encima del contenido).
- [ ] Barra de filtros en `bg-subtle border-b border-border`.
- [ ] Tarjetas de registro usan `group rounded-xl border border-border bg-card shadow-sm transition-all duration-150 hover:border-brand hover:shadow-md`.
- [ ] Cero clases `/opacity` sobre tokens `var(--x)` y cero `shadow-xs` / `shadow-2xs`.
- [ ] Cero colores literales (`bg-white`, `text-slate-*`, `text-emerald-*`, `bg-amber-*`); probado visualmente en **modo claro y modo oscuro**.
- [ ] Todas las cifras monetarias, fechas y contadores usan `tabular-nums`.
- [ ] Etiquetas y títulos en *Sentence case* (sin `uppercase tracking-wider` decorativo).
- [ ] Usa `<Switch>`, `<EmptyState>` y `<ConfirmDialog>` de `@/components/ui/`.
- [ ] `npx tsc --noEmit`, `npx vitest run` y `npm run build` pasan sin errores.
