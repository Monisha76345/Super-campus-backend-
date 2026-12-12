import { NamespaceDbConfig } from "src/config/database.config";

export interface RoleSchemaDatabaseConfig {
  namespaces: string[];
  getConnectionConfig: (namespace: string) => NamespaceDbConfig;
}

export interface MigrationFile {
  name: string;
  statements: string[];
}