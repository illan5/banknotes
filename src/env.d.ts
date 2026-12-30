declare namespace App {
  interface Locals {
    // Set by the middleware, only on /admin routes
    adminEmail?: string;
  }
}
