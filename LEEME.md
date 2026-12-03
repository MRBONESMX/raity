# Raity

Aplicación web para viajes compartidos entre estudiantes de la UABCS en La Paz, B.C.S.

## Requisitos

- Node.js 18 o superior
- PostgreSQL 14 o superior

## Instalación y ejecución local

1. Crear la base de datos en PostgreSQL:

```sql
CREATE DATABASE raity;
```

2. Ejecutar los scripts de la carpeta `base-de-datos/`:

```bash
psql -U postgres -d raity -f base-de-datos/crear-tablas.sql
psql -U postgres -d raity -f base-de-datos/datos-de-prueba.sql
```

3. Configurar `servidor/.env` tomando como base `servidor/.env.ejemplo`.

4. Instalar dependencias e iniciar el servidor:

```bash
cd servidor
npm install
npm start
```

Abrir en el navegador: `http://localhost:3000`
