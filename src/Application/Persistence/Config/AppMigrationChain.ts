import type { MigrationChain } from "../Interfaces/MigrationChain";
import { SchemaTableBookkeeping } from "../Migrations/SchemaTableBookkeeping";
import { MIGRATIONS } from "./Migrations";

export const APP_MIGRATION_CHAIN: MigrationChain = {
  migrations: MIGRATIONS,
  bookkeeping: new SchemaTableBookkeeping(),
};
