# airline_app_angular

Migración de una aplicación Next.js y React a **Angular 20**: mismas pantallas, funciones y estilos. Funciona contra [airline_service_java](https://github.com/alvaroocola/airline_service_java) (clonado al lado de este repositorio).

## Arrancar

```bash
cd ../airline_service_java && docker compose up -d redis && ./start.sh
cd ../airline_app_angular && npm install && npm start      # http://localhost:4200
```

Para usar otros servicios: `FLIGHT_SERVICE_URL`, `TICKET_SERVICE_URL` y `PAYMENT_SERVICE_URL`. Si aún no hay vuelos, genéralos como indica el README del backend.

## Pruebas

```bash
npm test                          # Vitest: reglas de negocio
npx playwright install chromium
npm run test:e2e && npm run test:acceptance   # con el stack arriba
```

La suite de Playwright hace muchas reservas seguidas: arranca los servicios con `RATE_LIMIT_PER_MIN=5000 RESERVE_LIMIT_PER_MIN=1000 TOKENIZE_LIMIT_PER_MIN=1000`.

## Estructura

| Carpeta (`src/app`) | Qué hay |
|---|---|
| `domain/` | Modelos y reglas en TypeScript puro (precios, asientos, validaciones), con sus pruebas |
| `application/` | `BookingStore` (estado con signals), guard de pasos, avisos |
| `infrastructure/` | `ApiService` (HTTP) |
| `presentation/` | `pages/` (6 pantallas), `components/` (piezas de la reserva), `ui/` (botón, campos, diálogo…) |

## De React a Angular

| Antes | Ahora |
|---|---|
| Redux Toolkit | Servicio `BookingStore` con `signal` y `computed` |
| `useState`, `useMemo`, `useEffect` | `signal`, `computed`, `effect` |
| Hook `useRequireStep` | Guard de ruta `requireStep` |
| axios | `HttpClient` |
| CSS Modules | Los mismos estilos en `src/styles/components`, con el nombre del componente como prefijo |
| react-datepicker y react-toastify | `DateField` y `ToastService` propios |
| Proxy de Next | `proxy.conf.mjs` (desarrollo) y nginx (imagen Docker) |

Muchos componentes se usan como atributo (`<button appButton>`, `<li appFlightCard>`) para que el HTML resultante sea el mismo que antes, sin etiquetas envoltorio que rompan la maquetación.

## Diferencias

- El calendario es propio: se ve parecido al anterior, no idéntico.
- No hay renderizado en el servidor; la app original tampoco obtenía datos en él.
