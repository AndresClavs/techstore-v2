// Migraciones de esquema aplicadas al arrancar. Son idempotentes: se pueden
// ejecutar muchas veces y solo cambian lo que falta.
import { prisma } from "./prisma.client.js";

const exists = async (sql, ...params) =>
  Number((await prisma.$queryRawUnsafe(sql, ...params))[0]?.n ?? 0) > 0;
const table = (name) =>
  exists(
    "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
    name,
  );
const column = (tableName, name) =>
  exists(
    "SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?",
    tableName,
    name,
  );
const foreignKey = (tableName, name) =>
  exists(
    "SELECT COUNT(*) AS n FROM information_schema.table_constraints WHERE table_schema = DATABASE() AND table_name = ? AND constraint_name = ? AND constraint_type = 'FOREIGN KEY'",
    tableName,
    name,
  );

// 001 · Roles de usuario N:M. Un usuario puede tener varios roles y un rol
// muchos usuarios; la tabla puente usuario_rol rompe la relación.
async function usuarioRol() {
  if (!(await table("usuario_rol"))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE usuario_rol (
        id_usuario       INT UNSIGNED NOT NULL,
        id_rol           INT UNSIGNED NOT NULL,
        fecha_asignacion DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id_usuario, id_rol),
        KEY fk_usuario_rol_rol (id_rol),
        CONSTRAINT fk_usuario_rol_usuario FOREIGN KEY (id_usuario)
          REFERENCES usuario (id_usuario) ON DELETE CASCADE,
        CONSTRAINT fk_usuario_rol_rol FOREIGN KEY (id_rol)
          REFERENCES rol (id_rol)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    console.log("Migración: tabla usuario_rol creada");
  }
  if (await column("usuario", "id_rol")) {
    await prisma.$executeRawUnsafe(
      "INSERT IGNORE INTO usuario_rol (id_usuario, id_rol) SELECT id_usuario, id_rol FROM usuario",
    );
    if (await foreignKey("usuario", "fk_usuario_rol"))
      await prisma.$executeRawUnsafe("ALTER TABLE usuario DROP FOREIGN KEY fk_usuario_rol");
    await prisma.$executeRawUnsafe("ALTER TABLE usuario DROP COLUMN id_rol");
    console.log("Migración: roles copiados a usuario_rol y columna usuario.id_rol retirada");
  }
}

export async function runMigrations() {
  await usuarioRol();
}

if (process.argv[1]?.endsWith("migrations.js")) {
  try {
    await runMigrations();
    console.log("Migraciones al día");
  } finally {
    await prisma.$disconnect();
  }
}
