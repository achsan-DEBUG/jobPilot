import { definePrismaConfig } from "prisma/config";
import { defineConfig as ormConfig } from "@prisma/orm-sqlite/config";
import { DATABASE_URL } from "./lib/db-config";

export default definePrismaConfig({
  orm: ormConfig({
    contract: "prisma/schema.prisma",
    output: "generated/prisma",
    migrations: { dir: "prisma/migrations" },
    db: { connection: DATABASE_URL },
  }),
});
