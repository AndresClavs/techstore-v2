import { z } from "zod";
// Mensajes de validación de Zod en español.
z.config(z.locales.es());

export const id = z.coerce
  .number({ error: "Debe ser un número" })
  .int("Debe ser un número entero")
  .positive("Debe ser mayor que cero")
  .max(4294967295);
export const str = (n) =>
  z
    .string({ error: "Este campo es obligatorio" })
    .trim()
    .min(1, "Este campo es obligatorio")
    .max(n, "Máximo " + n + " caracteres");
export const money = z
  .number({ error: "Debe ser un número" })
  .finite()
  .nonnegative("No puede ser negativo")
  .max(9999999999.99);

// ---- Validadores de datos de personas y empresas (mismos que el frontend) ----
const LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;
export const nombrePersona = (max = 100) =>
  str(max)
    .min(2, "Debe tener al menos 2 caracteres")
    .regex(LETRAS, "Solo se permiten letras y espacios");
export const textoLugar = (max = 100) =>
  str(max)
    .min(2, "Debe tener al menos 2 caracteres")
    .regex(LETRAS, "Solo se permiten letras y espacios");
export const identificacion = z
  .string({ error: "Este campo es obligatorio" })
  .trim()
  .regex(/^(\d{10}|\d{13})$/, "Debe tener 10 dígitos (cédula) o 13 dígitos (RUC)");
export const telefono = z
  .string()
  .trim()
  .regex(/^\+?\d{7,15}$/, "Ingresa entre 7 y 15 dígitos (puede iniciar con +)");
export const email = z
  .string({ error: "Este campo es obligatorio" })
  .trim()
  .email("Ingresa un correo válido, por ejemplo nombre@dominio.com")
  .max(150, "Máximo 150 caracteres")
  .transform((s) => s.toLowerCase());
export const password = z
  .string({ error: "Este campo es obligatorio" })
  .min(8, "Debe tener al menos 8 caracteres")
  .max(72, "Máximo 72 caracteres")
  .regex(/[A-Za-z]/, "Debe incluir al menos una letra")
  .regex(/\d/, "Debe incluir al menos un número");
export const ruc = z
  .string({ error: "Este campo es obligatorio" })
  .trim()
  .regex(/^\d{13}$/, "El RUC debe tener exactamente 13 dígitos");
export const cantidad = z
  .number({ error: "Debe ser un número" })
  .int("Debe ser un número entero")
  .positive("Debe ser mayor que cero");

// Política de la empresa: unidades máximas por orden de compra a un proveedor.
export const LIMITE_UNIDADES_PROVEEDOR = 10000;
export const failure = (status, message) =>
  Object.assign(new Error(message), { status });

// Roles del sistema. Un usuario puede tener varios (tabla usuario_rol).
export const ROLES_SISTEMA = ["Administrador", "Vendedor", "Bodeguero", "Cliente"];
export const roles = {
  client: ["Cliente", "Administrador"],
  sales: ["Vendedor", "Administrador"],
  warehouse: ["Bodeguero", "Administrador"],
  admin: ["Administrador"],
};
export const hasRole = (user, ...names) =>
  user?.roles?.some((r) => names.includes(r)) ?? false;

// Campos públicos del usuario: nunca incluye contrasena_hash.
export const safeUser = {
  id_usuario: true,
  nombres: true,
  apellidos: true,
  email: true,
  telefono: true,
  identificacion: true,
  fecha_nacimiento: true,
  fecha_registro: true,
  ultimo_acceso: true,
  estado: true,
  usuario_rol: {
    select: { rol: { select: { id_rol: true, nombre: true } } },
    orderBy: { id_rol: "asc" },
  },
};
// Convierte la relación N:M en una lista simple de nombres de rol.
export function userView(u) {
  if (!u) return u;
  const { usuario_rol = [], ...rest } = u;
  return {
    ...rest,
    roles: usuario_rol.map((x) => x.rol.nombre),
    roles_detalle: usuario_rol.map((x) => x.rol),
  };
}

export function page(query) {
  const pagina = id.parse(query.pagina ?? 1),
    limite = id.max(100).parse(query.limite ?? 12);
  return { pagina, limite, skip: (pagina - 1) * limite, take: limite };
}
export async function list(model, query, options = {}) {
  const { pagina, limite, skip, take } = page(query);
  const [data, total] = await Promise.all([
    model.findMany({ ...options, skip, take }),
    model.count({ where: options.where }),
  ]);
  return {
    data,
    meta: { pagina, limite, total, totalPaginas: Math.ceil(total / limite) },
  };
}
