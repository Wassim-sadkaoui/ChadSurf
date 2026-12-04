import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { Writable } from "node:stream";
import { createUser } from "./auth.ts";
import { openDatabase } from "./db.ts";

if (process.env.NODE_ENV === "production")
  throw new Error("Development command only");
const [email, firstName, lastName] = process.argv.slice(2);
if (!email || !firstName || !lastName || !stdin.isTTY)
  throw new Error(
    "Run npm run admin -- email firstName lastName in an interactive terminal",
  );
const silent = new Writable({
  write(_data, _encoding, done) {
    done();
  },
});
const terminal = createInterface({
  input: stdin,
  output: silent,
  terminal: true,
});
stdout.write("Administrator password (hidden): ");
const password = await terminal.question("").finally(() => {
  terminal.close();
  stdout.write("\n");
});
const db = await openDatabase();
try {
  await createUser(db, { email, firstName, lastName, password }, "ADMIN");
  stdout.write("Administrator created.\n");
} finally {
  await db.end();
}
