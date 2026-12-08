import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { repos, transaction } from "../models/base.repository.js";
import {
  safeUser,
  failure,
  list,
  userView,
  hasRole,
  ROLES_SISTEMA,
} from "../utils/contract.js";

// Costo del hash bcrypt (2^10 rondas). La contraseña nunca se guarda en claro.
const HASH_ROUNDS = 10;
export const hashPassword = (plain) => bcrypt.hash(plain, HASH_ROUNDS);

function owner(user, idUsuario) {
  if (user.id_usuario !== idUsuario && !hasRole(user, "Administrador"))
    throw failure(403, "No puedes acceder a datos de otro usuario");
}

// JWT firmado (HS256): sub = id del usuario, roles = lista de roles.
function session(row) {
  const usuario = userView(row);
  return {
    usuario,
    token: jwt.sign({ roles: usuario.roles }, process.env.JWT_SECRET, {
      subject: String(usuario.id_usuario),
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "8h",
    }),
  };
}

async function uniqueUser(tx, { email, identificacion }, except) {
  const dup = await repos.usuario(tx).findFirst({
    where: {
      OR: [email ? { email } : undefined, identificacion ? { identificacion } : undefined].filter(Boolean),
      NOT: except ? { id_usuario: except } : undefined,
    },
    select: { email: true, identificacion: true },
  });
  if (!dup) return;
  throw failure(
    409,
    dup.email === email
      ? "Ya existe una cuenta con ese correo"
      : "Ya existe una cuenta con esa identificación",
  );
}

export const postAuthRegistro = ({ body }) =>
  transaction(async (tx) => {
    const { password, ...data } = body;
    await uniqueUser(tx, data);
    const usuario = await repos.usuario(tx).create({
      data: {
        ...data,
        contrasena_hash: await hashPassword(password),
        usuario_rol: { create: { rol: { connect: { nombre: "Cliente" } } } },
      },
      select: safeUser,
    });
    return session(usuario);
  });

export const postAuthLogin = async ({ body }) => {
  const u = await repos.usuario().findUnique({ where: { email: body.email } });
  if (!u || !(await bcrypt.compare(body.password, u.contrasena_hash)))
    throw failure(401, "Correo o contraseña incorrectos");
  if (u.estado !== "activo")
    throw failure(401, "Tu cuenta está " + { inactivo: "inactiva", bloqueado: "bloqueada" }[u.estado] + ". Contacta al administrador.");
  return session(
    await repos.usuario().update({
      where: { id_usuario: u.id_usuario },
      data: { ultimo_acceso: new Date() },
      select: safeUser,
    }),
  );
};

export const getAuthMe = ({ user }) => user;

export const getUsuarios = async ({ user, params }) => {
  owner(user, params.id);
  return userView(
    await repos.usuario().findUniqueOrThrow({ where: { id_usuario: params.id }, select: safeUser }),
  );
};

export const putUsuarios = async ({ user, params, body }) => {
  owner(user, params.id);
  const { password, password_actual, ...data } = body;
  if (password) {
    const current = await repos.usuario().findUniqueOrThrow({ where: { id_usuario: params.id } });
    if (user.id_usuario === params.id && !(await bcrypt.compare(password_actual || "", current.contrasena_hash)))
      throw failure(422, "La contraseña actual no es correcta");
    data.contrasena_hash = await hashPassword(password);
  }
  return userView(
    await repos.usuario().update({ where: { id_usuario: params.id }, data, select: safeUser }),
  );
};

export const listarDirecciones = ({ user, params }) => {
  owner(user, params.id);
  return repos.direccion().findMany({ where: { id_usuario: params.id } });
};
export const modificarDireccion =
  (method) =>
  ({ user, params, body }) => {
    owner(user, params.id);
    return transaction(async (tx) => {
      const model = repos.direccion(tx),
        where = { id_usuario: params.id, id_direccion: params.dir };
      if (params.dir) await model.findFirstOrThrow({ where });
      if (method === "delete") return model.delete({ where });
      if (body.es_predeterminada)
        await model.updateMany({
          where: { id_usuario: params.id },
          data: { es_predeterminada: false },
        });
      return params.dir
        ? model.update({ where, data: body })
        : model.create({ data: { ...body, id_usuario: params.id } });
    });
  };

/* ------------------------- Administración de roles ------------------------- */
export const getAdminRoles = async () =>
  (
    await repos.rol().findMany({
      orderBy: { id_rol: "asc" },
      include: { _count: { select: { usuario_rol: true } } },
    })
  ).map(({ _count, ...r }) => ({
    ...r,
    usuarios: _count.usuario_rol,
    sistema: ROLES_SISTEMA.includes(r.nombre),
  }));

export const postAdminRoles = async ({ body }) => {
  if (await repos.rol().findUnique({ where: { nombre: body.nombre } }))
    throw failure(409, "Ya existe un rol con ese nombre");
  return repos.rol().create({ data: body });
};

export const putAdminRoles = async ({ params, body }) => {
  const r = await repos.rol().findUniqueOrThrow({ where: { id_rol: params.id } });
  if (ROLES_SISTEMA.includes(r.nombre) && body.nombre && body.nombre !== r.nombre)
    throw failure(409, "Los roles del sistema no se pueden renombrar");
  return repos.rol().update({ where: { id_rol: params.id }, data: body });
};

export const deleteAdminRoles = async ({ params }) => {
  const r = await repos.rol().findUniqueOrThrow({
    where: { id_rol: params.id },
    include: { _count: { select: { usuario_rol: true } } },
  });
  if (ROLES_SISTEMA.includes(r.nombre)) throw failure(409, "Los roles del sistema no se pueden eliminar");
  if (r._count.usuario_rol) throw failure(409, "El rol tiene usuarios asignados; quítalos primero");
  await repos.rol().delete({ where: { id_rol: params.id } });
};

/* ----------------------- Administración de usuarios ------------------------ */
export const getAdminUsuarios = async ({ query }) => {
  const q = query.q || "";
  const result = await list(repos.usuario(), query, {
    where: {
      estado: query.estado,
      usuario_rol: query.rol ? { some: { rol: { nombre: query.rol } } } : undefined,
      OR: [
        { email: { contains: q } },
        { nombres: { contains: q } },
        { apellidos: { contains: q } },
        { identificacion: { contains: q } },
      ],
    },
    select: safeUser,
    orderBy: { id_usuario: "asc" },
  });
  return { ...result, data: result.data.map(userView) };
};

async function rolesExist(tx, ids) {
  const found = await repos.rol(tx).findMany({ where: { id_rol: { in: ids } } });
  if (found.length !== new Set(ids).size) throw failure(422, "Alguno de los roles no existe");
  return found;
}

export const postAdminUsuarios = ({ body }) =>
  transaction(async (tx) => {
    const { password, roles: ids, ...data } = body;
    await uniqueUser(tx, data);
    await rolesExist(tx, ids);
    return userView(
      await repos.usuario(tx).create({
        data: {
          ...data,
          contrasena_hash: await hashPassword(password),
          usuario_rol: { create: [...new Set(ids)].map((id_rol) => ({ id_rol })) },
        },
        select: safeUser,
      }),
    );
  });

export const putAdminUsuarios = ({ user, params, body }) =>
  transaction(async (tx) => {
    const { roles: ids, password, ...data } = body;
    if (user.id_usuario === params.id) {
      if (data.estado && data.estado !== "activo")
        throw failure(409, "No puedes desactivar tu propia cuenta");
      if (ids) {
        const found = await rolesExist(tx, ids);
        if (!found.some((r) => r.nombre === "Administrador"))
          throw failure(409, "No puedes quitarte el rol de Administrador");
      }
    }
    await uniqueUser(tx, data, params.id);
    if (password) data.contrasena_hash = await hashPassword(password);
    if (ids) {
      await rolesExist(tx, ids);
      await repos.usuario_rol(tx).deleteMany({ where: { id_usuario: params.id } });
      await repos.usuario_rol(tx).createMany({
        data: [...new Set(ids)].map((id_rol) => ({ id_usuario: params.id, id_rol })),
      });
    }
    return userView(
      await repos.usuario(tx).update({ where: { id_usuario: params.id }, data, select: safeUser }),
    );
  });
