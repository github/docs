// Integration tests run only against a disposable database named *_test, given in TEST_DATABASE_URL.
// Without it they are skipped (unit tests still run). They never touch DATABASE_URL from the environment.
const url = process.env.TEST_DATABASE_URL;
if (url) {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!name.endsWith("_test")) throw new Error(`TEST_DATABASE_URL must point to a database whose name ends with _test (got "${name}")`);
  process.env.DATABASE_URL = url;
} else {
  delete process.env.DATABASE_URL;
}
