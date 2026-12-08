import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';

export interface Usuario {
  id_usuario: number;
  nombres: string;
  apellidos: string;
  email: string;
  telefono?: string | null;
  identificacion: string;
  estado: string;
  roles: string[];
  roles_detalle?: { id_rol: number; nombre: string }[];
}
interface Sesion {
  token: string;
  usuario: Usuario;
}
const KEY = 'techstore.session';

/** Sesión del usuario: guarda el JWT y expone los roles como signals. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);
  private state = signal<Sesion | null>(this.read());

  readonly user = computed(() => this.state()?.usuario ?? null);
  readonly token = computed(() => this.state()?.token ?? null);
  readonly loggedIn = computed(() => !!this.state());
  readonly isAdminArea = computed(() => this.hasRole('Administrador', 'Vendedor', 'Bodeguero'));
  readonly canBuy = computed(() => this.hasRole('Cliente', 'Administrador'));

  private read(): Sesion | null {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!s?.token) return null;
      // El JWT expira: si ya venció, se descarta.
      const payload = JSON.parse(atob(s.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload.exp * 1000 < Date.now()) return null;
      if (!Array.isArray(s.usuario?.roles)) return null;
      return s;
    } catch {
      return null;
    }
  }
  private save(s: Sesion | null) {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
    this.state.set(s);
  }

  hasRole(...roles: string[]) {
    return this.user()?.roles.some((r) => roles.includes(r)) ?? false;
  }

  async login(email: string, password: string) {
    this.save(await this.api.post<Sesion>('/auth/login', { email, password }));
    return this.user()!;
  }
  async register(body: any) {
    this.save(await this.api.post<Sesion>('/auth/registro', body));
    return this.user()!;
  }
  async refresh() {
    if (!this.state()) return;
    const usuario = await this.api.get<Usuario>('/auth/me');
    this.save({ ...this.state()!, usuario });
  }
  logout(redirect = '/') {
    this.save(null);
    this.router.navigateByUrl(redirect);
  }
  /** Llamado por el interceptor cuando la API responde 401. */
  expire() {
    this.save(null);
    this.router.navigate(['/ingresar'], { queryParams: { expirada: 1 } });
  }
}
