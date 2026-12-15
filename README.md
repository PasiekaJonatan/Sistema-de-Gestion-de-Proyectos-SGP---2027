# Sistema de Gestión de Proyectos PMI

Sistema web para gestión de proyectos basado en metodología PMI (Project Management Institute).

## Características

- **Gestión de Proyectos** con fases PMI (Inicio, Planificación, Ejecución, Cierre)
- **EDT (Estructura de Desglose del Trabajo)** jerárquico
- **Gestión de Riesgos** con matriz de probabilidad/impacto
- **Dashboard** con KPIs y métricas
- **Sistema de notificaciones** en-app
- **Exportación** a PDF y Excel
- **Multi-usuario** con roles (Director PMO, Project Manager, Miembro, Stakeholder)
- **Dark/Light mode**

## Tech Stack

- Next.js 14 (App Router)
- PostgreSQL
- Prisma ORM
- NextAuth.js
- Tailwind CSS + Shadcn/UI
- Docker

## Requisitos

- Docker y Docker Compose
- Node.js 20+ (para desarrollo local)

## Instalación con Docker

```bash
# 1. Clonar/copiar el proyecto
cd "Gestion de Proyectos"

# 2. Crear archivo .env
cp .env.example .env

# 3. Generar un secreto para NextAuth
# Linux/Mac:
openssl rand -base64 32
# Windows PowerShell:
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }) -as [byte[]])

# 4. Editar .env y poner el secreto generado en NEXTAUTH_SECRET

# 5. Asegurarse de que la red docker externa i+d-network existe y db-center está corriendo en ella
docker network inspect i+d-network --format '{{range .Containers}}{{.Name}} {{end}}'

# 6. Iniciar con Docker Compose
docker-compose up -d --build

# 7. (Opcional) Ejecutar migraciones manualmente — el contenedor ya las aplica al arrancar
docker-compose exec app npx prisma migrate deploy
docker-compose exec app npx prisma db seed
```

> **Nota**: la base de datos PostgreSQL es centralizada (contenedor `db-center` en la red `i+d-network`). Este proyecto ya no levanta su propio postgres.

## Acceso

- **URL:** http://localhost:3011
- **Usuario admin:** admin@empresa.com / admin123

## Usuarios de prueba

| Email | Contraseña | Rol |
|-------|------------|-----|
| admin@empresa.com | admin123 | Director PMO |
| pm@empresa.com | pm123456 | Project Manager |
| equipo@empresa.com | member123 | Miembro Equipo |
| stakeholder@cliente.com | stake123 | Stakeholder |

## Desarrollo Local

```bash
# Instalar dependencias
npm install

# La BD ya corre en db-center (red i+d-network). Para desarrollo desde host
# usá el puerto mapeado en el host (5433) y el usuario pmo_app.

# Configurar .env para desarrollo
DATABASE_URL="postgresql://pmo_app:<TU_PASSWORD>@localhost:5433/pmo_db"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="tu-secreto"

# Ejecutar migraciones
npx prisma migrate dev

# Seed de datos
npx prisma db seed

# Iniciar servidor de desarrollo
npm run dev
```

## Estructura del Proyecto

```
├── app/                    # Next.js App Router
│   ├── (auth)/            # Rutas de autenticación
│   ├── (dashboard)/       # Rutas protegidas
│   └── api/               # API Routes
├── components/            # Componentes React
│   ├── layout/            # Sidebar, Header
│   ├── providers/         # Context providers
│   └── ui/                # Componentes Shadcn/UI
├── lib/                   # Utilidades
│   ├── auth.ts            # Configuración NextAuth
│   ├── prisma.ts          # Cliente Prisma
│   └── exporters/         # Exportación PDF/Excel
├── prisma/               # Schema y migraciones
├── types/                # TypeScript types
└── docker-compose.yml    # Docker config
```

## Comandos Útiles

```bash
# Ver logs
docker-compose logs -f app

# Reiniciar servicios
docker-compose restart

# Acceder a la base de datos (desde el contenedor centralizado)
docker exec -it db-center psql -U pmo_app -d pmo_db

# Prisma Studio (visualizar datos)
npx prisma studio

# Regenerar cliente Prisma
npx prisma generate
```

## Roles y Permisos

| Acción | Director PMO | Project Manager | Miembro | Stakeholder |
|--------|:------------:|:---------------:|:-------:|:-----------:|
| Ver dashboard | ✓ | ✓ | ✓ | ✓ |
| Crear proyectos | ✓ | ✓ | - | - |
| Editar proyectos | ✓ | ✓* | - | - |
| Gestionar usuarios | ✓ | ✓** | - | - |
| Ver todos los proyectos | ✓ | - | - | - |
| Editar tareas | ✓ | ✓ | ✓*** | - |
| Exportar reportes | ✓ | ✓ | ✓ | ✓ |

\* Solo proyectos donde es manager
\*\* Solo crear miembros y stakeholders
\*\*\* Solo tareas asignadas

## Licencia

MIT
