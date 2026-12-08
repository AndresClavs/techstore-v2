import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ApiError } from '../core/api.service';

/**
 * Validadores del formulario con su mensaje en español.
 * Son las mismas reglas que valida la API (backend/src/utils/contract.js).
 */
const msg = (mensaje: string): ValidationErrors => ({ mensaje });
const value = (c: AbstractControl) => (c.value ?? '').toString().trim();
const LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;

export const V = {
  required: (c: AbstractControl) =>
    value(c) === '' && c.value !== 0 ? msg('Este campo es obligatorio') : null,
  letters: (min = 2, max = 100): ValidatorFn => (c) => {
    const v = value(c);
    if (!v) return null;
    if (v.length < min) return msg(`Debe tener al menos ${min} caracteres`);
    if (v.length > max) return msg(`Máximo ${max} caracteres`);
    return LETRAS.test(v) ? null : msg('Solo se permiten letras y espacios (sin números ni símbolos)');
  },
  text: (min = 1, max = 255): ValidatorFn => (c) => {
    const v = value(c);
    if (!v) return null;
    if (v.length < min) return msg(`Debe tener al menos ${min} caracteres`);
    return v.length > max ? msg(`Máximo ${max} caracteres`) : null;
  },
  email: (c: AbstractControl) =>
    value(c) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value(c))
      ? msg('Ingresa un correo válido, por ejemplo nombre@dominio.com')
      : null,
  password: (c: AbstractControl) => {
    const v = (c.value ?? '').toString();
    if (!v) return null;
    if (v.length < 8) return msg('Debe tener al menos 8 caracteres');
    if (v.length > 72) return msg('Máximo 72 caracteres');
    if (!/[A-Za-z]/.test(v)) return msg('Debe incluir al menos una letra');
    if (!/\d/.test(v)) return msg('Debe incluir al menos un número');
    return null;
  },
  identificacion: (c: AbstractControl) =>
    value(c) && !/^(\d{10}|\d{13})$/.test(value(c))
      ? msg('Solo números: 10 dígitos (cédula) o 13 dígitos (RUC)')
      : null,
  ruc: (c: AbstractControl) =>
    value(c) && !/^\d{13}$/.test(value(c)) ? msg('El RUC debe tener exactamente 13 dígitos numéricos') : null,
  phone: (c: AbstractControl) =>
    value(c) && !/^\+?\d{7,15}$/.test(value(c)) ? msg('Solo números: entre 7 y 15 dígitos (puede iniciar con +)') : null,
  digits: (min: number, max: number): ValidatorFn => (c) =>
    value(c) && !new RegExp(`^\\d{${min},${max}}$`).test(value(c))
      ? msg(min === max ? `Debe tener ${min} dígitos` : `Solo números, entre ${min} y ${max} dígitos`)
      : null,
  code: (min = 3, max = 30): ValidatorFn => (c) =>
    value(c) && !new RegExp(`^[A-Za-z0-9-]{${min},${max}}$`).test(value(c))
      ? msg(`Solo letras, números y guiones (${min} a ${max} caracteres)`)
      : null,
  integer: (min = 1, max = Number.MAX_SAFE_INTEGER): ValidatorFn => (c) => {
    if (c.value === null || c.value === '' || c.value === undefined) return null;
    const n = Number(c.value);
    if (!Number.isFinite(n)) return msg('Ingresa un número');
    if (!Number.isInteger(n)) return msg('Debe ser un número entero, sin decimales');
    if (n < min) return msg(`El mínimo es ${min.toLocaleString('es-EC')}`);
    if (n > max) return msg(`El máximo es ${max.toLocaleString('es-EC')}`);
    return null;
  },
  decimal: (min = 0, max = 9999999999.99, decimals = 2): ValidatorFn => (c) => {
    if (c.value === null || c.value === '' || c.value === undefined) return null;
    const n = Number(c.value);
    if (!Number.isFinite(n)) return msg('Ingresa un número');
    if (n < min) return msg(min > 0 ? `Debe ser mayor o igual a ${min}` : 'No puede ser negativo');
    if (n > max) return msg(`El máximo es ${max.toLocaleString('es-EC')}`);
    if (!new RegExp(`^-?\\d+(\\.\\d{1,${decimals}})?$`).test(String(c.value)))
      return msg(`Máximo ${decimals} decimales`);
    return null;
  },
  pastDate: (c: AbstractControl) =>
    c.value && new Date(c.value) > new Date() ? msg('La fecha no puede ser futura') : null,
  futureDate: (c: AbstractControl) => {
    if (!c.value) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(c.value + 'T00:00:00') < today ? msg('La fecha no puede ser anterior a hoy') : null;
  },
  url: (c: AbstractControl) =>
    value(c) && !/^(https?:\/\/|assets\/)\S+$/.test(value(c))
      ? msg('Ingresa una dirección que empiece con https:// o assets/')
      : null,
};

/** Validador de grupo: dos campos deben coincidir (p. ej. contraseñas). */
const MISMATCH = 'Las contraseñas no coinciden';
export const sameAs = (a: string, b: string): ValidatorFn => (g) => {
  const x = g.get(a)?.value,
    y = g.get(b);
  if (!y) return null;
  const errs: ValidationErrors = { ...(y.errors || {}) };
  if (y.value && x !== y.value) {
    if (errs['mensaje'] !== MISMATCH) y.setErrors({ ...errs, mensaje: MISMATCH });
  } else if (errs['mensaje'] === MISMATCH) {
    delete errs['mensaje'];
    y.setErrors(Object.keys(errs).length ? errs : null);
  }
  return null;
};

/** Mensaje legible para un control con errores. */
export function errorText(c: AbstractControl | null): string | null {
  const e = c?.errors;
  if (!e) return null;
  if (e['server']) return e['server'];
  if (e['mensaje']) return e['mensaje'];
  if (e['required']) return 'Este campo es obligatorio';
  if (e['minlength']) return `Debe tener al menos ${e['minlength'].requiredLength} caracteres`;
  if (e['maxlength']) return `Máximo ${e['maxlength'].requiredLength} caracteres`;
  if (e['min']) return `El mínimo es ${e['min'].min}`;
  if (e['max']) return `El máximo es ${e['max'].max}`;
  if (e['email']) return 'Ingresa un correo válido';
  return 'Revisa este campo';
}

/**
 * Valida el formulario antes de enviarlo. Si hay errores, los muestra todos
 * y enfoca el primer campo con problema.
 */
export function checkForm(form: FormGroup, root?: HTMLElement | null): boolean {
  form.markAllAsTouched();
  form.updateValueAndValidity();
  if (form.valid) return true;
  setTimeout(() => {
    const el = (root || document).querySelector<HTMLElement>('.campo.invalido input, .campo.invalido select, .campo.invalido textarea');
    el?.focus();
  });
  return false;
}

/** Pasa los errores de campo que devuelve la API a los controles del formulario. */
export function applyServerErrors(form: FormGroup, e: unknown): boolean {
  if (!(e instanceof ApiError) || !e.fields.length) return false;
  let applied = false;
  for (const f of e.fields) {
    const c = form.get(f.campo.split('.')[0]);
    if (c) {
      c.setErrors({ server: f.mensaje });
      c.markAsTouched();
      applied = true;
    }
  }
  return applied;
}

export { Validators };
