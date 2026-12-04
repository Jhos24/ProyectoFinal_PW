-- ==============================================================================
-- ECOLIFE - Sistema de Gestión y Remediación de Vertederos en Huancayo, Perú
-- Esquema Relacional Normalizado hasta Tercera Forma Normal (3FN) - SQL Server
-- ==============================================================================
-- Verificación de Normalización:
--   1FN: Todos los atributos son atómicos, sin grupos repetitivos y con PK definida.
--   2FN: Todas las tablas tienen claves primarias simples; ningún atributo no clave
--        depende parcialmente de una clave compuesta.
--   3FN: Se eliminaron dependencias transitivas:
--        - IncidenteAmbiental -> tipo_residuo -> gravedad se separa en TipoResiduo
--          y NivelGravedad.
--        - Distrito, EstadoIncidente y Rol se extraen a tablas catálogo propias.
--        - Usuario referencia a Rol y opcionalmente a Persona (DNI).
--        - SeguimientoIncidente registra el historial de cambios de estado e
--          intervenciones del fiscalizador sin duplicar datos en IncidenteAmbiental.
-- ==============================================================================

IF DB_ID(N'EcoLifeDB') IS NULL
BEGIN
    CREATE DATABASE EcoLifeDB;
END
GO

USE EcoLifeDB;
GO

-- 1. Catálogo de Roles del Sistema
IF OBJECT_ID(N'dbo.Rol', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Rol (
        idRol INT IDENTITY(1,1) PRIMARY KEY,
        nombre NVARCHAR(50) NOT NULL UNIQUE,
        descripcion NVARCHAR(200) NOT NULL
    );
END
GO

-- 2. Padrón de Personas (Ciudadanos y Colaboradores)
IF OBJECT_ID(N'dbo.Persona', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Persona (
        dni CHAR(8) NOT NULL PRIMARY KEY,
        nombre NVARCHAR(100) NOT NULL,
        fechaNacimiento DATE NOT NULL,
        fechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        CONSTRAINT CK_Persona_DniFormato CHECK (dni LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]')
    );
END
GO

-- 3. Cuentas de Usuario (Autenticación Argon2 + JWT)
IF OBJECT_ID(N'dbo.Usuario', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Usuario (
        idUsuario INT IDENTITY(1,1) PRIMARY KEY,
        email NVARCHAR(150) NOT NULL UNIQUE,
        password NVARCHAR(255) NOT NULL,
        idRol INT NOT NULL,
        dniPersona CHAR(8) NULL,
        activo BIT NOT NULL DEFAULT 1,
        fechaCreacion DATETIME2 NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_Usuario_Rol FOREIGN KEY (idRol) REFERENCES dbo.Rol(idRol),
        CONSTRAINT FK_Usuario_Persona FOREIGN KEY (dniPersona) REFERENCES dbo.Persona(dni) ON DELETE SET NULL
    );
END
GO

-- 4. Catálogo de Distritos de Huancayo Metropolitano
IF OBJECT_ID(N'dbo.Distrito', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Distrito (
        idDistrito INT IDENTITY(1,1) PRIMARY KEY,
        nombre NVARCHAR(100) NOT NULL UNIQUE,
        codigoUbigeo CHAR(6) NOT NULL UNIQUE,
        latitudCentro FLOAT NOT NULL,
        longitudCentro FLOAT NOT NULL,
        activo BIT NOT NULL DEFAULT 1
    );
END
GO

-- 5. Catálogo de Niveles de Gravedad Ambiental
IF OBJECT_ID(N'dbo.NivelGravedad', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.NivelGravedad (
        idGravedad INT IDENTITY(1,1) PRIMARY KEY,
        nombre NVARCHAR(50) NOT NULL UNIQUE,
        nivelPrioridad TINYINT NOT NULL UNIQUE,
        colorHex NVARCHAR(10) NOT NULL
    );
END
GO

-- 6. Catálogo de Tipos de Residuo (asociado a su NivelGravedad -> elimina dependencia transitiva)
IF OBJECT_ID(N'dbo.TipoResiduo', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.TipoResiduo (
        idTipoResiduo INT IDENTITY(1,1) PRIMARY KEY,
        nombre NVARCHAR(100) NOT NULL UNIQUE,
        idGravedadDefault INT NOT NULL,
        descripcion NVARCHAR(255) NOT NULL,
        CONSTRAINT FK_TipoResiduo_Gravedad FOREIGN KEY (idGravedadDefault) REFERENCES dbo.NivelGravedad(idGravedad)
    );
END
GO

-- 7. Catálogo de Estados del Ciclo de Vida del Incidente
IF OBJECT_ID(N'dbo.EstadoIncidente', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.EstadoIncidente (
        idEstado INT IDENTITY(1,1) PRIMARY KEY,
        nombre NVARCHAR(50) NOT NULL UNIQUE,
        esEstadoFinal BIT NOT NULL DEFAULT 0,
        ordenFlujo TINYINT NOT NULL
    );
END
GO

-- 8. Entidad Principal: IncidenteAmbiental (3FN estricta, sin columnas repetidas de catálogos)
IF OBJECT_ID(N'dbo.IncidenteAmbiental', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.IncidenteAmbiental (
        id INT IDENTITY(1,1) PRIMARY KEY,
        codigo_alerta NVARCHAR(50) NOT NULL UNIQUE,
        latitud FLOAT NOT NULL,
        longitud FLOAT NOT NULL,
        direccion_referencia NVARCHAR(255) NOT NULL,
        idDistrito INT NOT NULL,
        idTipoResiduo INT NOT NULL,
        idEstado INT NOT NULL,
        detalles NVARCHAR(MAX) NOT NULL,
        evidencia_url NVARCHAR(MAX) NULL,
        dniReportante CHAR(8) NULL,
        idUsuarioFiscalizador INT NULL,
        fecha_registro DATETIME2 NOT NULL DEFAULT GETDATE(),
        fecha_atencion DATETIME2 NULL,
        observaciones_fiscalizacion NVARCHAR(MAX) NULL,
        CONSTRAINT CK_Incidente_Latitud CHECK (latitud BETWEEN -90.0 AND 90.0),
        CONSTRAINT CK_Incidente_Longitud CHECK (longitud BETWEEN -180.0 AND 180.0),
        CONSTRAINT FK_Incidente_Distrito FOREIGN KEY (idDistrito) REFERENCES dbo.Distrito(idDistrito),
        CONSTRAINT FK_Incidente_TipoResiduo FOREIGN KEY (idTipoResiduo) REFERENCES dbo.TipoResiduo(idTipoResiduo),
        CONSTRAINT FK_Incidente_Estado FOREIGN KEY (idEstado) REFERENCES dbo.EstadoIncidente(idEstado),
        CONSTRAINT FK_Incidente_Reportante FOREIGN KEY (dniReportante) REFERENCES dbo.Persona(dni) ON DELETE SET NULL,
        CONSTRAINT FK_Incidente_Fiscalizador FOREIGN KEY (idUsuarioFiscalizador) REFERENCES dbo.Usuario(idUsuario) ON DELETE SET NULL
    );

    CREATE NONCLUSTERED INDEX IX_Incidente_Estado ON dbo.IncidenteAmbiental(idEstado);
    CREATE NONCLUSTERED INDEX IX_Incidente_Distrito ON dbo.IncidenteAmbiental(idDistrito);
    CREATE NONCLUSTERED INDEX IX_Incidente_TipoResiduo ON dbo.IncidenteAmbiental(idTipoResiduo);
    CREATE NONCLUSTERED INDEX IX_Incidente_FechaRegistro ON dbo.IncidenteAmbiental(fecha_registro DESC);
END
GO

-- 9. Historial de Seguimiento / Auditoría de Estados de Fiscalización
IF OBJECT_ID(N'dbo.SeguimientoIncidente', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.SeguimientoIncidente (
        idSeguimiento INT IDENTITY(1,1) PRIMARY KEY,
        idIncidente INT NOT NULL,
        idEstadoAnterior INT NULL,
        idEstadoNuevo INT NOT NULL,
        idUsuario INT NULL,
        observaciones NVARCHAR(1000) NULL,
        fechaCambio DATETIME2 NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_Seguimiento_Incidente FOREIGN KEY (idIncidente) REFERENCES dbo.IncidenteAmbiental(id) ON DELETE CASCADE,
        CONSTRAINT FK_Seguimiento_EstadoAnt FOREIGN KEY (idEstadoAnterior) REFERENCES dbo.EstadoIncidente(idEstado),
        CONSTRAINT FK_Seguimiento_EstadoNuevo FOREIGN KEY (idEstadoNuevo) REFERENCES dbo.EstadoIncidente(idEstado),
        CONSTRAINT FK_Seguimiento_Usuario FOREIGN KEY (idUsuario) REFERENCES dbo.Usuario(idUsuario) ON DELETE SET NULL
    );

    CREATE NONCLUSTERED INDEX IX_Seguimiento_Incidente ON dbo.SeguimientoIncidente(idIncidente, fechaCambio DESC);
END
GO

-- Vista Consolidada para Consultas de Lectura con JOINs 3FN
CREATE OR ALTER VIEW dbo.vw_IncidentesDetalle AS
SELECT
    i.id,
    i.codigo_alerta,
    i.latitud,
    i.longitud,
    i.direccion_referencia,
    d.nombre AS distrito,
    tr.nombre AS tipo_residuo,
    ng.nombre AS gravedad,
    e.nombre AS estado,
    i.detalles,
    i.evidencia_url,
    i.dniReportante AS dni_reportante,
    p.nombre AS nombre_reportante,
    u.email AS fiscalizador_email,
    i.fecha_registro,
    i.fecha_atencion,
    i.observaciones_fiscalizacion
FROM dbo.IncidenteAmbiental i
INNER JOIN dbo.Distrito d ON d.idDistrito = i.idDistrito
INNER JOIN dbo.TipoResiduo tr ON tr.idTipoResiduo = i.idTipoResiduo
INNER JOIN dbo.NivelGravedad ng ON ng.idGravedad = tr.idGravedadDefault
INNER JOIN dbo.EstadoIncidente e ON e.idEstado = i.idEstado
LEFT JOIN dbo.Persona p ON p.dni = i.dniReportante
LEFT JOIN dbo.Usuario u ON u.idUsuario = i.idUsuarioFiscalizador;
GO

-- ==============================================================================
-- DATOS SEMILLA DE CATÁLOGOS ECOLIFE (Idempotentes)
-- ==============================================================================
MERGE dbo.Rol AS target
USING (VALUES
    (N'Ciudadano', N'Ciudadano reportante de incidentes ambientales'),
    (N'Fiscalizador', N'Inspector municipal encargado de atender alertas'),
    (N'Administrador', N'Administrador general de la plataforma ECOLIFE')
) AS src(nombre, descripcion)
ON target.nombre = src.nombre
WHEN NOT MATCHED THEN
    INSERT (nombre, descripcion) VALUES (src.nombre, src.descripcion);

MERGE dbo.Distrito AS target
USING (VALUES
    (N'Huancayo Centro', '120101', -12.0653, -75.2049),
    (N'El Tambo', '120114', -12.0543, -75.2165),
    (N'Chilca', '120107', -12.0812, -75.1983),
    (N'Pilcomayo', '120124', -12.0589, -75.2410),
    (N'San Agustín de Cajas', '120129', -11.9885, -75.2442),
    (N'Huancán', '120116', -12.1045, -75.1945)
) AS src(nombre, codigoUbigeo, latitudCentro, longitudCentro)
ON target.nombre = src.nombre
WHEN NOT MATCHED THEN
    INSERT (nombre, codigoUbigeo, latitudCentro, longitudCentro)
    VALUES (src.nombre, src.codigoUbigeo, src.latitudCentro, src.longitudCentro);

MERGE dbo.NivelGravedad AS target
USING (VALUES
    (N'Baja', 1, '#64748B'),
    (N'Media', 2, '#F59E0B'),
    (N'Alta', 3, '#EA580C'),
    (N'Crítica', 4, '#EF4444')
) AS src(nombre, nivelPrioridad, colorHex)
ON target.nombre = src.nombre
WHEN NOT MATCHED THEN
    INSERT (nombre, nivelPrioridad, colorHex)
    VALUES (src.nombre, src.nivelPrioridad, src.colorHex);

MERGE dbo.TipoResiduo AS target
USING (
    SELECT v.nombre, ng.idGravedad, v.descripcion
    FROM (VALUES
        (N'Plásticos y Microplásticos', N'Media', N'Botellas, envases, bolsas y polímeros no biodegradables'),
        (N'Escombros y Construcción', N'Alta', N'Desmonte, concreto, ladrillos y residuos de obra'),
        (N'Orgánicos y Agrícolas', N'Media', N'Desechos vegetales, mercados y materia orgánica en descomposición'),
        (N'Residuos Peligrosos y Hospitalarios', N'Crítica', N'Punzocortantes, químicos, baterías y desechos biocontaminados'),
        (N'Basura Domiciliaria Voluminosa', N'Alta', N'Colchones, muebles, electrodomésticos y basura acumulada'),
        (N'Neumáticos y Llantas', N'Alta', N'Llantas fuera de uso con riesgo de quema o vectores'),
        (N'Otros Residuos Contaminantes', N'Baja', N'Otros focos de contaminación urbana o rural')
    ) AS v(nombre, gravedadNombre, descripcion)
    INNER JOIN dbo.NivelGravedad ng ON ng.nombre = v.gravedadNombre
) AS src(nombre, idGravedadDefault, descripcion)
ON target.nombre = src.nombre
WHEN NOT MATCHED THEN
    INSERT (nombre, idGravedadDefault, descripcion)
    VALUES (src.nombre, src.idGravedadDefault, src.descripcion);

MERGE dbo.EstadoIncidente AS target
USING (VALUES
    (N'Pendiente', 0, 1),
    (N'En proceso', 0, 2),
    (N'Resuelto', 1, 3)
) AS src(nombre, esEstadoFinal, ordenFlujo)
ON target.nombre = src.nombre
WHEN NOT MATCHED THEN
    INSERT (nombre, esEstadoFinal, ordenFlujo)
    VALUES (src.nombre, src.esEstadoFinal, src.ordenFlujo);
GO
