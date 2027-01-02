declare namespace App {
  interface Locals {
    i18n: import("./i18n").I18n; // set by the middleware from the domain
    // Set by the middleware, only on /admin routes
    adminEmail?: string;
  }
}
