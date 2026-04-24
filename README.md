# Backoffice de Pedidos B2B

Monorepo con dos APIs REST y un orquestador Lambda para gestionar clientes, productos y pedidos B2B.

| Servicio              | Puerto       | Descripción                |
| --------------------- | ------------ | -------------------------- |
| `customers-api`       | 3001         | CRUD de clientes           |
| `orders-api`          | 3002         | Productos, stock y órdenes |
| `lambda-orchestrator` | 3003 (local) | Orquestador Serverless     |

## Stack

- **Runtime:** Node.js 24
- **Framework:** Express
- **Base de datos:** MySQL 8 mediante Drizzle ORM (consultas parametrizadas)
- **Validación:** Zod
- **Autenticación:** JWT (HS256) para operadores, `SERVICE_TOKEN` compartido para llamadas internas entre servicios
- **Infraestructura:** Docker Compose (local), AWS Lambda (Serverless Framework)

---

## Requisitos previos

- Node.js >= 24
- Docker y Docker Compose
- (Solo para despliegue en Lambda) AWS CLI configurado con los permisos correspondientes y Serverless Framework (`npm i -g serverless`)

---

## Levantamiento local con Docker Compose

```bash
# 1. Clonar el repositorio
git clone <repo-url>
cd jelou-test

# 2. Copiar y editar los archivos de entorno
cp customers-api/.env.example customers-api/.env
cp orders-api/.env.example     orders-api/.env

# 3. Construir y levantar los servicios
docker-compose build
docker-compose up -d

# 4. Verificar que todo esté corriendo
curl http://localhost:3001/health
curl http://localhost:3002/health
```

MySQL levanta con el esquema y los datos de ejemplo aplicados automáticamente (`db/schema.sql` → `db/seed.sql`).

---

## Variables de entorno

### customers-api

| Variable         | Descripción                      | Default    |
| ---------------- | -------------------------------- | ---------- |
| `PORT`           | Puerto de escucha                | `3001`     |
| `DB_HOST`        | Host de MySQL                    | `mysql`    |
| `DB_PORT`        | Puerto de MySQL                  | `3306`     |
| `DB_USER`        | Usuario de MySQL                 | `jelou`    |
| `DB_PASSWORD`    | Contraseña de MySQL              | `jelou`    |
| `DB_NAME`        | Nombre de la base de datos       | `jelou_db` |
| `JWT_SECRET`     | Secreto para firmar tokens HS256 | —          |
| `SERVICE_TOKEN`  | Token compartido entre servicios | —          |
| `ADMIN_EMAIL`    | Email del operador de backoffice | —          |
| `ADMIN_PASSWORD` | Contraseña del operador          | —          |

### orders-api

Mismas variables que `customers-api`, más:

| Variable             | Descripción                                                    |
| -------------------- | -------------------------------------------------------------- |
| `CUSTOMERS_API_BASE` | URL base de la Customers API (ej. `http://customers-api:3001`) |

### lambda-orchestrator

| Variable             | Descripción                                           |
| -------------------- | ----------------------------------------------------- |
| `CUSTOMERS_API_BASE` | URL base de la Customers API                          |
| `ORDERS_API_BASE`    | URL base de la Orders API                             |
| `SERVICE_TOKEN`      | Debe coincidir con el valor configurado en ambas APIs |

---

## Referencia rápida de endpoints

### Customers API — `http://localhost:3001`

| Método   | Ruta                      | Auth          | Descripción                      |
| -------- | ------------------------- | ------------- | -------------------------------- |
| `GET`    | `/health`                 | Ninguna       | Health check                     |
| `POST`   | `/auth/token`             | Ninguna       | Obtener JWT de operador          |
| `POST`   | `/customers`              | JWT           | Crear cliente                    |
| `GET`    | `/customers`              | JWT           | Listar clientes (paginado)       |
| `GET`    | `/customers/:id`          | JWT           | Obtener cliente                  |
| `PUT`    | `/customers/:id`          | JWT           | Actualizar cliente               |
| `DELETE` | `/customers/:id`          | JWT           | Soft-delete de cliente           |
| `GET`    | `/internal/customers/:id` | SERVICE_TOKEN | Consulta interna entre servicios |

### Orders API — `http://localhost:3002`

| Método  | Ruta                  | Auth    | Descripción                   |
| ------- | --------------------- | ------- | ----------------------------- |
| `GET`   | `/health`             | Ninguna | Health check                  |
| `POST`  | `/auth/token`         | Ninguna | Obtener JWT de operador       |
| `POST`  | `/products`           | JWT     | Crear producto                |
| `GET`   | `/products`           | JWT     | Listar productos (paginado)   |
| `GET`   | `/products/:id`       | JWT     | Obtener producto              |
| `PATCH` | `/products/:id`       | JWT     | Actualizar precio / stock     |
| `POST`  | `/orders`             | JWT     | Crear orden                   |
| `GET`   | `/orders`             | JWT     | Listar órdenes (filtrado)     |
| `GET`   | `/orders/:id`         | JWT     | Obtener orden con sus items   |
| `POST`  | `/orders/:id/confirm` | JWT     | Confirmar orden (idempotente) |
| `POST`  | `/orders/:id/cancel`  | JWT     | Cancelar orden                |

---

## Ejemplos cURL

### Obtener un JWT

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/auth/token \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"changeme123"}' \
  | jq -r .token)
```

### Crear un cliente

```bash
curl -X POST http://localhost:3001/customers \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Widgets Co.","email":"orders@widgets.co","phone":"+1-555-9999"}'
```

### Listar clientes (con búsqueda y paginación)

```bash
curl "http://localhost:3001/customers?search=acme&limit=10" \
  -H "Authorization: Bearer $TOKEN"

# Página siguiente (usar el nextCursor de la respuesta anterior)
curl "http://localhost:3001/customers?cursor=<nextCursor>" \
  -H "Authorization: Bearer $TOKEN"
```

### Crear un producto

```bash
curl -X POST http://localhost:3002/products \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"sku":"WIDGET-C","name":"Widget Type C","price_cents":59900,"stock":75}'
```

### Crear una orden

```bash
curl -X POST http://localhost:3002/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"customer_id":1,"items":[{"product_id":1,"qty":2}]}'
```

### Confirmar una orden (idempotente)

```bash
curl -X POST http://localhost:3002/orders/1/confirm \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Idempotency-Key: unique-key-abc-123"
```

Si se repite la misma petición con el mismo `X-Idempotency-Key`, se devuelve la respuesta cacheada sin reprocesar.

### Cancelar una orden

```bash
curl -X POST http://localhost:3002/orders/1/cancel \
  -H "Authorization: Bearer $TOKEN"
```

### Listar órdenes (filtradas por estado y rango de fechas)

```bash
curl "http://localhost:3002/orders?status=CONFIRMED&from=2026-01-01T00:00:00Z" \
  -H "Authorization: Bearer $TOKEN"
```

---

## Lambda Orquestador

### Ejecutar en local

> **Requisito:** tener corriendo las APIs (`docker-compose up -d`) antes de iniciar el orquestador.

```bash
cd lambda-orchestrator
npm install

# Copiar el archivo de entorno (los valores por defecto apuntan a localhost)
cp .env.example .env

npm run dev
# HTTP disponible en http://localhost:3003
# Lambda interno en http://localhost:3004 (no entra en conflicto con orders-api)
```

**Notas sobre el runtime:**

- `serverless.yml` usa `nodejs20.x` (máximo soportado por Serverless Framework v3)
- Las variables de entorno se cargan automáticamente desde `.env` mediante `serverless-dotenv-plugin`

### Invocar

```bash
curl -X POST http://localhost:3003/orchestrator/create-and-confirm-order \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": 1,
    "items": [{ "product_id": 2, "qty": 3 }],
    "idempotency_key": "abc-123",
    "correlation_id": "req-789"
  }'
```

Respuesta esperada (`201`):

```json
{
  "success": true,
  "correlationId": "req-789",
  "data": {
    "customer": {
      "id": 1,
      "name": "ACME Corp",
      "email": "ops@acme.com",
      "phone": "+1-555-0100"
    },
    "order": {
      "id": 2,
      "status": "CONFIRMED",
      "total_cents": 269700,
      "items": [
        {
          "product_id": 2,
          "qty": 3,
          "unit_price_cents": 89900,
          "subtotal_cents": 269700
        }
      ]
    }
  }
}
```

### (Opcional) Exponer localmente con ngrok

```bash
ngrok http 3003
# Usar la URL HTTPS generada por ngrok para invocar desde Postman o compartir externamente
```

### Desplegar en AWS

```bash
cd lambda-orchestrator

# Configurar variables de entorno apuntando a las URLs públicas de las APIs
export CUSTOMERS_API_BASE=https://tu-customers-api.ejemplo.com
export ORDERS_API_BASE=https://tu-orders-api.ejemplo.com
export SERVICE_TOKEN=tu-token-seguro

npm run deploy
# o indicando stage explícitamente:
npx serverless deploy --stage prod --region us-east-1
```

Una vez desplegado, Serverless Framework imprime la URL del endpoint. Se invoca exactamente igual que en el ejemplo local.

> **Nota sobre el runtime de Node:** `serverless.yml` usa `nodejs22.x`. Cuando AWS publique `nodejs24.x` en tu región, basta con actualizar el campo `runtime` en ese archivo.

---

## Colección Postman

En la raíz del repositorio se incluyen dos archivos listos para importar:

| Archivo                                          | Descripción                                                                                                |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `B2B-Orders-Backoffice.postman_collection.json`  | Colección con todos los endpoints organizados en carpetas (Customers API, Orders API, Lambda Orchestrator) |
| `B2B-Orders-Backoffice.postman_environment.json` | Environment **"B2B Orders Backoffice - Local"** con todas las variables precargadas                        |

### Importar

1. Abrí Postman → **Import**
2. Arrastrá **ambos archivos** a la vez (o buscalos con el selector)
3. En el selector de entorno (esquina superior derecha) elegí **"B2B Orders Backoffice - Local"**

### Variables del environment

| Variable        | Valor por defecto                  | Descripción                                     |
| --------------- | ---------------------------------- | ----------------------------------------------- |
| `customers_url` | `http://localhost:3001`            | URL base de Customers API                       |
| `orders_url`    | `http://localhost:3002`            | URL base de Orders API                          |
| `lambda_url`    | `http://localhost:3003`            | URL base del Lambda Orchestrator                |
| `token`         | _(vacío)_                          | JWT de operador — se llena automáticamente      |
| `service_token` | `internal-service-token-change-me` | Debe coincidir con el valor en `.env`           |
| `customer_id`   | `1`                                | ID usado en los requests de ejemplo             |
| `order_id`      | `1`                                | ID de orden — se llena automáticamente al crear |
| `product_id`    | `1`                                | ID usado en los requests de ejemplo             |

### Flujo de prueba recomendado

```
1. Customers API → "Obtener JWT"   →  token se guarda en el environment
2. Customers API → "Crear cliente" →  ajustar customer_id si es necesario
3. Orders API    → "Crear producto" → ajustar product_id si es necesario
4. Orders API    → "Crear orden"   →  order_id se guarda automáticamente
5. Orders API    → "Confirmar orden"
6. Lambda        → "Crear y confirmar orden"  (flujo completo en un solo request)
```

> **Autenticación:** todos los requests protegidos heredan el Bearer token desde la configuración de autenticación de la colección — no hace falta agregar el header `Authorization` manualmente en cada request. Los endpoints de `/auth/token` tienen auth desactivada explícitamente para evitar conflictos.

---

## Migraciones de base de datos (local, fuera de Docker)

Si necesitás aplicar cambios de esquema sin reconstruir Docker:

```bash
# Instalar dependencias primero
cd customers-api && npm install

# Sincronizar esquema contra MySQL local
npm run migrate  # ejecuta drizzle-kit push

# Cargar datos de ejemplo
npm run seed
```

---

## Estructura del proyecto

```
jelou-test/
├── customers-api/
│   ├── src/
│   │   ├── db/            # Cliente Drizzle + esquema
│   │   ├── middleware/    # jwtAuth, serviceTokenAuth, errorHandler
│   │   ├── routes/        # auth, customers, internal
│   │   ├── schemas/       # Esquemas Zod
│   │   ├── app.js
│   │   └── index.js
│   ├── scripts/seed.js
│   ├── openapi.yaml
│   ├── Dockerfile
│   └── package.json
├── orders-api/
│   ├── src/
│   │   ├── db/            # Cliente Drizzle + esquema
│   │   ├── middleware/    # authenticate, idempotency, errorHandler
│   │   ├── routes/        # auth, products, orders
│   │   ├── schemas/       # Esquemas Zod
│   │   ├── services/      # customerValidator (llamada HTTP a Customers API)
│   │   ├── app.js
│   │   └── index.js
│   ├── scripts/seed.js
│   ├── openapi.yaml
│   ├── Dockerfile
│   └── package.json
├── lambda-orchestrator/
│   ├── src/
│   │   ├── handler.js     # Función Lambda
│   │   ├── schemas.js     # Esquema Zod de entrada
│   │   └── http.js        # Helpers de fetch
│   ├── serverless.yml
│   └── package.json
├── db/
│   ├── schema.sql
│   └── seed.sql
├── docker-compose.yml
├── B2B-Orders-Backoffice.postman_collection.json
├── B2B-Orders-Backoffice.postman_environment.json
└── README.md
```

## Adjuntos

![alt text](<Screenshot 2026-04-23 at 23.38.39.png>)

![alt text](<Screenshot 2026-04-23 at 23.46.11.png>)

![alt text](<Screenshot 2026-04-23 at 23.46.29.png>)
