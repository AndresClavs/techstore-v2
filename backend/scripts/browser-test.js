// Prueba de interfaz (Angular) con Chrome/Edge local.
// Uso: npm run test:browser   (BASE_URL para otro servidor, BROWSER_PATH para otro navegador)
import "dotenv/config";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";

const binary =
  process.env.BROWSER_PATH ||
  ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const browser = await chromium.launch({ executablePath: binary, headless: true });
const checks = [];
const ok = (name) => checks.push(name);
try {
  const context = await browser.newContext({
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("Failed to load resource") && errors.push(m.text()));

  // Catálogo y detalle de producto
  await page.goto("/");
  await page.locator(".producto-card").first().waitFor();
  await page.locator(".producto-card h3 a").first().click();
  await page.locator(".detalle-producto h1").waitFor();
  ok("catálogo y detalle");

  // Validaciones del registro (sin enviar datos válidos)
  await page.goto("/registro");
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await page.locator(".campo-error").first().waitFor();
  await page.locator("[formcontrolname=identificacion]").fill("12ab");
  await page.locator("[formcontrolname=identificacion]").blur();
  assert.match(await page.locator(".campo.invalido .campo-error").nth(2).innerText(), /dígitos/);
  ok("validaciones con mensajes");

  // Sesión de administrador
  await page.goto("/ingresar");
  await page.locator("[formcontrolname=email]").fill(process.env.ADMIN_EMAIL);
  await page.locator("[formcontrolname=password]").fill(process.env.ADMIN_PASSWORD);
  await page.locator("[formcontrolname=password]").press("Enter");
  await page.waitForURL("**/gestion");
  await page.locator(".tareas").waitFor();
  ok("login y panel");

  // Todas las secciones de gestión abren sin errores
  for (const [path, title] of [
    ["ventas", "Órdenes de venta"],
    ["productos", "Productos"],
    ["categorias", "Categorías"],
    ["marcas", "Marcas"],
    ["cupones", "Cupones"],
    ["resenas", "Reseñas"],
    ["devoluciones", "Devoluciones"],
    ["compras", "Órdenes de compra"],
    ["kardex", "Kardex de inventario"],
    ["inventario", "Inventario"],
    ["proveedores", "Proveedores"],
    ["recepciones", "Recepciones"],
    ["usuarios", "Usuarios"],
    ["roles", "Roles"],
    ["bases-distribuidas", "Bases de datos distribuidas"],
  ]) {
    await page.locator(".sidebar-link", { hasText: path === "kardex" ? "Kardex" : path === "bases-distribuidas" ? "Bases distribuidas" : title }).first().click();
    await page.waitForURL("**/gestion/" + path);
    await page.locator("h1", { hasText: title }).waitFor();
    assert.equal(await page.locator(".notificacion.error").count(), 0, "error al abrir " + path);
  }
  ok("15 secciones de gestión");

  // Kardex cuadra con inventario
  await page.goto("/gestion/kardex");
  await page.locator(".nota-ok, .nota-error, .vacio-seccion").first().waitFor();
  assert.equal(await page.locator(".nota-error").count(), 0, "el kardex no cuadra");
  ok("kardex");

  // Política de 10.000 unidades en una orden de compra
  await page.goto("/gestion/compras/nueva");
  await page.locator("select[formcontrolname=id_proveedor]").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continuar a productos →" }).click();
  await page.locator("select[formcontrolname=id_producto]").selectOption({ index: 1 });
  await page.locator("[formcontrolname=cantidad]").fill("10001");
  await page.locator("[formcontrolname=costo]").fill("5");
  await page.getByRole("button", { name: "+ Agregar" }).click();
  await page.locator("[formcontrolname=cantidad]").locator("xpath=ancestor::div[contains(@class,'campo')]").locator(".campo-error").waitFor();
  await page.locator("[formcontrolname=cantidad]").fill("9000");
  await page.getByRole("button", { name: "+ Agregar" }).click();
  await page.locator("select[formcontrolname=id_producto]").selectOption({ index: 2 });
  await page.locator("[formcontrolname=cantidad]").fill("1500");
  await page.locator("[formcontrolname=costo]").fill("5");
  await page.getByRole("button", { name: "+ Agregar" }).click();
  await page.locator("dialog[open]", { hasText: "Política de la empresa" }).waitFor();
  await page.getByRole("button", { name: "Entendido" }).click();
  ok("política de 10.000 unidades");

  // Salir
  await page.locator(".topbar-usuario .btn-peligro-suave").click();
  await page.getByRole("button", { name: "Sí, salir" }).click();
  await page.waitForURL("**/ingresar");

  // Cliente: añadir al carrito y avanzar en el asistente de compra
  if (process.env.DEMO_USERS_PASSWORD) {
    await page.locator("[formcontrolname=email]").fill("cliente@techstore.local");
    await page.locator("[formcontrolname=password]").fill(process.env.DEMO_USERS_PASSWORD);
    await page.locator("[formcontrolname=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.includes("ingresar"));
    await page.goto("/");
    await page.locator(".producto-card .btn-primario:not([disabled])").first().click();
    await page.locator(".notificacion.exito", { hasText: "añadido al carrito" }).first().waitFor();
    await page.goto("/carrito");
    await page.getByRole("button", { name: "Continuar con la entrega →" }).click();
    await page.locator("h2", { hasText: "¿Dónde lo entregamos?" }).waitFor();
    ok("carrito y asistente de compra");
  }
  assert.deepEqual(errors, []);
  console.log("Navegador (Angular): " + checks.join(", ") + ".");
} finally {
  await browser.close();
}
