import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Connection, createConnection, RowDataPacket } from "mysql2/promise";
import { NamespaceDbConfig } from "src/config/database.config";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  IGNORABLE_MIGRATION_ERROR_CODES,
  IGNORABLE_MIGRATION_ERRNOS,
  MIGRATION_LOG_PREVIEW_LENGTH,
  SCHEMA_MIGRATIONS_TABLE,
} from "../constants/user.constants";
import type { MysqlDriverError, SchemaDatabaseConfig, SchemaMigrationFile } from "../types/user.types";

@Injectable()
export class RoleSchemaService implements OnModuleInit {
  private readonly logger = new Logger(RoleSchemaService.name);

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    try {
      this.logger.debug("Applying schema migrations to every campus database");
      const database = this.config.get<SchemaDatabaseConfig>("database");
      if (!database?.namespaces?.length) {
        this.logger.warn("NAMESPACES is empty. Schema scripts were not applied.");
        return;
      }
      const migrations = this.migrations();
      // Each namespace is a separate MySQL database, so migrations are applied one database at a time.
      for (const namespace of database.namespaces) {
        const cfg = database.getConnectionConfig(namespace);
        await this.apply(namespace, cfg, migrations);
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, "RoleSchemaService.onModuleInit", "Could not apply the schema migrations");
    }
  }

  private migrations(): SchemaMigrationFile[] {
    const candidates = [
      join(process.cwd(), "scripts/migrations"),
      join(__dirname, "../../../../scripts/migrations"),
    ];
    const directory = candidates.find((candidate) => {
      try {
        return readdirSync(candidate).some((name) => name.endsWith(".sql"));
      } catch {
        this.logger.debug(`Migration folder candidate ${candidate} is not readable; trying the next one`);
        return false;
      }
    });
    if (!directory) {
      throw new Error("Migration folder was not found");
    }
    return readdirSync(directory)
      .filter((name) => name.endsWith(".sql"))
      .sort()
      .map((name) => ({
        name,
        statements: this.parse(readFileSync(join(directory, name), "utf8")),
      }))
      .filter((migration) => migration.statements.length > 0);
  }

  private parse(sql: string): string[] {
    return sql
      .split(";")
      .map((statement) =>
        statement
          .split("\n")
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n")
          .trim(),
      )
      .filter(Boolean);
  }

  private async apply(
    namespace: string,
    cfg: NamespaceDbConfig,
    migrations: SchemaMigrationFile[],
  ): Promise<void> {
    try {
      this.logger.debug(`Applying ${migrations.length} schema migration file(s) on ${cfg.database} (${namespace})`);
      const connection = await createConnection({
        host: cfg.host,
        port: cfg.port,
        user: cfg.username,
        password: cfg.password,
        database: cfg.database,
        multipleStatements: false,
      });
      try {
        await this.ensureMigrationsTable(connection);
        const applied = await this.appliedMigrations(connection);
        let ran = 0;

        // Migration statements must run in order; DDL cannot be batched into one query.
        for (const migration of migrations) {
          if (applied.has(migration.name)) {
            continue;
          }
          for (const statement of migration.statements) {
            await this.runStatement(connection, statement);
          }
          await connection.query(
            `INSERT INTO \`${SCHEMA_MIGRATIONS_TABLE}\` (\`name\`, \`appliedAt\`) VALUES (?, CURRENT_TIMESTAMP(6))`,
            [migration.name],
          );
          ran += 1;
        }

        if (ran > 0) {
          this.logger.log(
            `Applied ${ran} schema migration(s) on ${cfg.database} (${namespace})`,
          );
        } else {
          this.logger.log(`Schema scripts are ready on ${cfg.database} (${namespace})`);
        }
      } finally {
        await connection.end();
      }
    } catch (error) {
      // One unreachable campus database must not stop the API from booting for the others.
      const message = error instanceof Error ? error.message : "unknown error";
      this.logger.error(`Schema scripts were not applied on ${namespace}: ${message}`);
    }
  }

  private async ensureMigrationsTable(connection: Connection): Promise<void> {
    try {
      this.logger.debug(`Ensuring the ${SCHEMA_MIGRATIONS_TABLE} table exists`);
      await connection.query(`
        CREATE TABLE IF NOT EXISTS \`${SCHEMA_MIGRATIONS_TABLE}\` (
          \`name\` varchar(255) NOT NULL,
          \`appliedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          PRIMARY KEY (\`name\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    } catch (error) {
      rethrowServiceError(error, this.logger, "RoleSchemaService.ensureMigrationsTable", "Could not prepare the migrations table");
    }
  }

  private async appliedMigrations(connection: Connection): Promise<Set<string>> {
    try {
      this.logger.debug("Loading applied schema migrations");
      const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT \`name\` FROM \`${SCHEMA_MIGRATIONS_TABLE}\``,
      );
      return new Set(rows.map((row) => String(row.name)));
    } catch (error) {
      rethrowServiceError(error, this.logger, "RoleSchemaService.appliedMigrations", "Could not load the applied migrations");
    }
  }

  private async runStatement(connection: Connection, statement: string): Promise<void> {
    try {
      this.logger.debug(`Running migration statement: ${statement.slice(0, MIGRATION_LOG_PREVIEW_LENGTH)}`);
      try {
        await connection.query(statement);
      } catch (stmtError) {
        // Expected when an older ALTER is applied to a table that already has the change.
        const driverError = stmtError as MysqlDriverError;
        if (
          (driverError?.errno !== undefined && IGNORABLE_MIGRATION_ERRNOS.includes(driverError.errno)) ||
          (driverError?.code !== undefined && IGNORABLE_MIGRATION_ERROR_CODES.includes(driverError.code))
        ) {
          return;
        }
        throw stmtError;
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, "RoleSchemaService.runStatement", "Could not run the migration statement");
    }
  }
}
