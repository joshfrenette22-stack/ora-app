// Keep even auth-js's unused development fallback out of the static phone
// bundle. This loader only runs for its constants module during mobile export.
module.exports = function mobileAuthDefault(source) {
  return source.replaceAll("http://localhost:9999", "https://uncflxmdzoiqyfmoumpc.supabase.co/auth/v1");
};
