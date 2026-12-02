import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";

export type MigrationTarget = Pick<DatabasePort, "execute" | "select" | "runTransaction">;
