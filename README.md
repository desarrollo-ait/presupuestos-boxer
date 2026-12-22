# Presupuestos - BOXER

Sistema de presupuestos para Boxer Gestión. Permite crear, configurar y gestionar presupuestos basados en planes de suscripción.

## Características

- **Login de usuarios** con roles (Administrador / Usuario)
- **Creación de presupuestos** con selección de planes, adicionales y descuentos
- **Generación de PDF** para cada presupuesto
- **Configuración de planes**, servicios adicionales, descuentos y datos de empresa
- **Gestión de usuarios** (solo administradores)
- **Diseño responsive** para PC y Mobile

## Credenciales por defecto

| Usuario | Contraseña | Rol |
|---------|-----------|-----|
| admin | admin123 | Administrador |
| usuario | usuario123 | Usuario |

## Tech Stack

- React 18
- Material UI 5
- React Router 6
- Supabase (base de datos PostgreSQL)
- jsPDF (generación de PDFs)
- Vercel (deploy, conectado a GitLab)

## Instalación

```bash
npm install
```

### Configurar Supabase

1. Crear un proyecto en [Supabase](https://app.supabase.com)
2. Ejecutar el archivo `supabase_schema.sql` en el SQL Editor de Supabase
3. Copiar `.env.example` a `.env.local` y completar con tus credenciales:

```bash
cp .env.example .env.local
```

Editar `.env.local`:
```
REACT_APP_SUPABASE_URL=https://tu-proyecto.supabase.co
REACT_APP_SUPABASE_ANON_KEY=tu-anon-key
```

4. Para los links de visualización de PDF, ejecutar `storage_pdf_links.sql` en el SQL Editor (crea el bucket público `presupuestos-pdf`)

5. Iniciar la aplicación:
```bash
npm start
```

La aplicación se abrirá en `http://localhost:3000`

### Deploy en Vercel

1. Conectar el repositorio de GitLab en Vercel
2. Configurar las variables de entorno en Vercel:
   - `REACT_APP_SUPABASE_URL`
   - `REACT_APP_SUPABASE_ANON_KEY`
3. Deploy automático en cada push a `main`

## Estructura del Proyecto

```
src/
├── components/
│   └── Sidebar.js            # Navegación lateral responsive
├── contexts/
│   └── AuthContext.js         # Autenticación con Supabase
├── pages/
│   ├── Login.js               # Pantalla de login
│   ├── NuevoPresupuesto.js    # Creador de presupuestos (wizard)
│   ├── Guardados.js           # Lista de presupuestos guardados
│   ├── Configuracion.js       # Configuración de planes/adicionales/descuentos
│   └── Usuarios.js            # Gestión de usuarios (admin)
├── services/
│   ├── supabaseClient.js      # Cliente de Supabase
│   ├── storage.js             # Operaciones CRUD con Supabase
│   └── pdfGenerator.js        # Generación de PDFs
├── styles/
│   └── index.css              # Estilos globales
├── App.js                     # Componente principal con rutas
└── index.js                   # Entry point
supabase_schema.sql            # Schema SQL para crear tablas en Supabase
vercel.json                    # Configuración de Vercel
```

## Roles

- **Administrador**: Acceso completo. Puede crear presupuestos, modificar configuración, gestionar usuarios.
- **Usuario**: Puede crear presupuestos y ver configuración (solo lectura en configuración).
