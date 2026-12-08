import { z } from "zod";
import {
  endpoint,
  id,
  str,
  roles,
  nombrePersona,
  textoLugar,
  identificacion,
  telefono,
  email,
  password,
} from "../middleware/http.js";
import * as service from "../services/auth.service.js";

const address = z.object({
  alias: str(50).optional(),
  destinatario: nombrePersona(150),
  telefono_contacto: telefono.optional(),
  calle_principal: str(150).min(3, "Debe tener al menos 3 caracteres"),
  calle_secundaria: str(150).optional(),
  numeracion: str(20).optional(),
  referencia: str(255).optional(),
  ciudad: textoLugar(100),
  provincia: textoLugar(100),
  pais: textoLugar(100).optional(),
  codigo_postal: z.string().trim().regex(/^\d{4,10}$/, "Entre 4 y 10 dígitos").optional(),
  es_predeterminada: z.boolean().optional(),
});
const profile = z.object({
  nombres: nombrePersona(),
  apellidos: nombrePersona(),
  telefono: telefono.optional(),
  fecha_nacimiento: z.coerce
    .date({ error: "Fecha inválida" })
    .max(new Date(), "La fecha no puede ser futura")
    .optional(),
});
const rolBody = z.object({
  nombre: str(50)
    .min(3, "Debe tener al menos 3 caracteres")
    .regex(/^[A-Za-zÁÉÍÓÚÑáéíóúñ ]+$/, "Solo letras y espacios"),
  descripcion: str(255).optional(),
});
const roleIds = z.array(id).min(1, "Asigna al menos un rol");

export function authRoutes(r) {
  const route = (...args) => endpoint(r, ...args);
  // Públicas: registro (siempre como Cliente) e inicio de sesión → devuelven JWT.
  route(
    "post",
    "/auth/registro",
    null,
    profile.extend({ identificacion, email, password }).strict(),
    service.postAuthRegistro,
    201,
  );
  route(
    "post",
    "/auth/login",
    null,
    z.object({ email, password: z.string().min(1, "Ingresa tu contraseña").max(128) }).strict(),
    service.postAuthLogin,
  );
  // Autenticadas (cualquier rol): perfil propio y direcciones.
  route("get", "/auth/me", [], null, service.getAuthMe);
  route("get", "/usuarios/:id", [], null, service.getUsuarios);
  route(
    "put",
    "/usuarios/:id",
    [],
    profile
      .partial()
      .extend({ password: password.optional(), password_actual: z.string().max(128).optional() })
      .strict(),
    service.putUsuarios,
  );
  const path = "/usuarios/:id/direcciones";
  route("get", path, [], null, service.listarDirecciones);
  for (const method of ["post", "put", "delete"])
    route(
      method,
      path + (method === "post" ? "" : "/:dir"),
      [],
      method === "delete" ? null : method === "post" ? address.strict() : address.partial().strict(),
      service.modificarDireccion(method),
      method === "delete" ? 204 : method === "post" ? 201 : 200,
    );
  // Solo Administrador: roles y usuarios (relación N:M usuario_rol).
  route("get", "/admin/roles", roles.admin, null, service.getAdminRoles);
  route("post", "/admin/roles", roles.admin, rolBody.strict(), service.postAdminRoles, 201);
  route("put", "/admin/roles/:id", roles.admin, rolBody.partial().strict(), service.putAdminRoles);
  route("delete", "/admin/roles/:id", roles.admin, null, service.deleteAdminRoles, 204);
  route("get", "/admin/usuarios", roles.admin, null, service.getAdminUsuarios);
  route(
    "post",
    "/admin/usuarios",
    roles.admin,
    profile
      .extend({
        identificacion,
        email,
        password,
        roles: roleIds,
        estado: z.enum(["activo", "inactivo", "bloqueado"]).optional(),
      })
      .strict(),
    service.postAdminUsuarios,
    201,
  );
  route(
    "put",
    "/admin/usuarios/:id",
    roles.admin,
    profile
      .partial()
      .extend({
        identificacion: identificacion.optional(),
        email: email.optional(),
        password: password.optional(),
        roles: roleIds.optional(),
        estado: z.enum(["activo", "inactivo", "bloqueado"]).optional(),
      })
      .strict(),
    service.putAdminUsuarios,
  );
}
