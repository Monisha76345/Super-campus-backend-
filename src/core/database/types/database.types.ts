import { NamespaceDbConfig } from "../../../config/database.config";

export type DatabaseConfigResolver = {
  getConnectionConfig: (namespace: string) => NamespaceDbConfig;
};
