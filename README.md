# Expediente · Gestión para abogados

App web instalable en el celular (PWA) para que el abogado independiente o el estudio chico
tenga sus causas, plazos, clientes y honorarios en un solo lugar, sin perder un vencimiento.

> "Expediente" es un nombre provisorio.

## Qué hace

- **Hoy**: vencidos, lo que vence hoy, los próximos 7 días, audiencias y cobros atrasados.
- **Plazos en días hábiles**: no cuenta el día de la notificación; saltea fines de semana,
  feriados nacionales (calendario oficial 2026), la feria judicial de enero y los días inhábiles
  que cargues (feria de invierno, acordadas, caídas del sistema) por jurisdicción. Muestra el día
  de gracia (cargo).
- **Causas** con búsqueda por partes de palabras, estado, juzgado, fuero y jurisdicción.
- **Clientes** con mensaje de WhatsApp armado en lenguaje simple sobre cómo van sus causas.
- **Honorarios** en cuotas, pagos, saldo, atrasos y recordatorio por WhatsApp.
- **Excel**: importar causas y clientes desde una planilla, y exportar todo cuando quieras.
- **Avisos** del navegador 3 días antes, el día anterior y el mismo día.
- **Instalable** en Android, iPhone y compu; funciona sin conexión.

## Dos modos

| Modo | Cuándo | Dónde quedan los datos |
| --- | --- | --- |
| Local | Sin variables de entorno | En el navegador del dispositivo |
| Nube | Con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` | En Supabase, con cuentas y estudios |

En modo nube cada usuario nuevo recibe su propio **estudio** y queda como titular. Todas las tablas
tienen `estudio_id` y seguridad a nivel de fila (RLS): cada usuario sólo ve los datos de los
estudios de los que es miembro. Así se pueden sumar colegas al estudio sin migrar datos.

## Correr en tu compu

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # pruebas de plazos, feriados, cuotas y WhatsApp
npm run build      # genera dist/ para publicar en cualquier hosting estático
```

## Publicación

Cada cambio en `main` corre las pruebas y publica la app en GitHub Pages
(`.github/workflows/publicar.yml`), conectada al proyecto de Supabase `expediente-abogados`
(región São Paulo). La dirección queda en https://bastosmadian23.github.io/appjuridica-/.

## Conectar Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. Aplicá la migración `supabase/migrations/20261213000000_inicial.sql`
   (con la CLI: `supabase link` y `supabase db push`, o pegándola en el editor SQL).
3. Copiá `.env.example` a `.env.local` y completá la URL y la clave publicable del proyecto.
4. En Authentication › URL Configuration, agregá la URL donde publiques la app.

## Estructura

```
src/lib/fechas.ts      Días hábiles, feriados, feria y cálculo de plazos
src/lib/calculos.ts    Cuotas, saldos y mensajes de WhatsApp
src/lib/repo.ts        Datos: modo local (localStorage) y nube (Supabase)
src/lib/excel.ts       Importar y exportar Excel (ExcelJS, carga diferida)
src/lib/avisos.ts      Avisos de vencimientos
src/pages/             Pantallas
supabase/migrations/   Esquema, roles y seguridad
```

## Próximas etapas

1. Avisos con la app cerrada (push desde Supabase Edge Functions).
2. Invitar colegas al estudio, con permisos por rol.
3. Cobro del plan Premium con Mercado Pago.
4. Novedades sincronizadas con PJN y MEV, y resúmenes con IA que muestren la fuente.

El cálculo de plazos es una ayuda: verificalo siempre con el código procesal aplicable.
Los feriados trasladables de años sin calendario oficial cargado se toman en su fecha original.
