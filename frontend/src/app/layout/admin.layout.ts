import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { DialogService } from '../core/dialog.service';

interface Item {
  path: string;
  label: string;
  icon: string;
  roles: string[];
  hint?: string;
}
const V = ['Administrador', 'Vendedor'],
  B = ['Administrador', 'Bodeguero'],
  A = ['Administrador'],
  G = ['Administrador', 'Vendedor', 'Bodeguero'];

const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'Inicio', items: [{ path: '/gestion', label: 'Panel principal', icon: '🏠', roles: G }] },
  {
    title: 'Ventas',
    items: [
      { path: '/gestion/ventas', label: 'Órdenes de venta', icon: '🧾', roles: V, hint: 'Pedidos de clientes y pagos' },
      { path: '/gestion/productos', label: 'Productos', icon: '📦', roles: V },
      { path: '/gestion/categorias', label: 'Categorías', icon: '🗂', roles: V },
      { path: '/gestion/marcas', label: 'Marcas', icon: '🏷', roles: V },
      { path: '/gestion/cupones', label: 'Cupones', icon: '🎟', roles: V },
      { path: '/gestion/resenas', label: 'Reseñas', icon: '⭐', roles: V },
      { path: '/gestion/devoluciones', label: 'Devoluciones', icon: '↩', roles: V },
    ],
  },
  {
    title: 'Bodega',
    items: [
      { path: '/gestion/compras', label: 'Órdenes de compra', icon: '🚚', roles: B, hint: 'Pedidos a proveedores' },
      { path: '/gestion/kardex', label: 'Kardex', icon: '📊', roles: B },
      { path: '/gestion/inventario', label: 'Inventario', icon: '🏬', roles: B },
      { path: '/gestion/proveedores', label: 'Proveedores', icon: '🏭', roles: B },
      { path: '/gestion/recepciones', label: 'Recepciones', icon: '📥', roles: B },
    ],
  },
  {
    title: 'Administración',
    items: [
      { path: '/gestion/usuarios', label: 'Usuarios', icon: '👥', roles: A },
      { path: '/gestion/roles', label: 'Roles', icon: '🔐', roles: A },
      { path: '/gestion/bases-distribuidas', label: 'Bases distribuidas', icon: '🌐', roles: G },
    ],
  },
];

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="admin-shell" [class.menu-abierto]="open()">
      <aside class="admin-sidebar" aria-label="Menú de gestión">
        <a class="logo logo-admin" routerLink="/gestion">
          <span class="logo-marca" aria-hidden="true">⚡</span> TechStore <span class="logo-pro">Gestión</span>
        </a>
        <nav>
          @for (g of groups(); track g.title) {
            <p class="sidebar-grupo">{{ g.title }}</p>
            @for (i of g.items; track i.path) {
              <a [routerLink]="i.path" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: i.path === '/gestion' }" class="sidebar-link" [attr.title]="i.hint || i.label" (click)="open.set(false)">
                <span class="sidebar-icono" aria-hidden="true">{{ i.icon }}</span>{{ i.label }}
              </a>
            }
          }
        </nav>
      </aside>
      <div class="admin-main">
        <header class="admin-topbar">
          <button type="button" class="btn-menu" aria-label="Abrir menú" (click)="open.update((v) => !v)">☰</button>
          <a routerLink="/" class="enlace">← Ver tienda</a>
          @if (auth.user(); as u) {
            <div class="topbar-usuario">
              <span class="avatar-mini" aria-hidden="true">{{ u.nombres[0] }}{{ u.apellidos[0] }}</span>
              <span><strong>{{ u.nombres }} {{ u.apellidos }}</strong><small>{{ u.roles.join(' · ') }}</small></span>
              <button type="button" class="btn btn-peligro-suave btn-sm" (click)="logout()">Salir</button>
            </div>
          }
        </header>
        <main id="contenido" class="admin-contenido">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class AdminLayout {
  readonly auth = inject(AuthService);
  private dialog = inject(DialogService);
  readonly open = signal(false);
  readonly groups = computed(() =>
    GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => this.auth.hasRole(...i.roles)) })).filter((g) => g.items.length),
  );
  async logout() {
    if (await this.dialog.confirm({ title: '¿Cerrar sesión?', accept: 'Sí, salir', tone: 'peligro' })) this.auth.logout('/ingresar');
  }
}
