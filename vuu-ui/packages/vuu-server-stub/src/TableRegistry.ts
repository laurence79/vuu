import type {
  VuuTable,
  VuuTableListResponse,
  VuuTableMetaResponse,
} from "@vuu-ui/vuu-protocol-types";
import type { TableMetadata } from "./types";

export class TableRegistry {
  private tables = new Map<string, TableMetadata>();

  registerTable(table: VuuTable, metadata: TableMetadata): void {
    const key = this.getTableKey(table);
    this.tables.set(key, metadata);
  }

  getTableMetadata(table: VuuTable): TableMetadata | undefined {
    const key = this.getTableKey(table);
    return this.tables.get(key);
  }

  getTableList(): VuuTableListResponse {
    const tables: VuuTable[] = [];
    for (const [key, _] of this.tables.entries()) {
      const [module, table] = key.split(":");
      tables.push({ module, table });
    }
    return {
      type: "TABLE_LIST_RESP",
      tables,
    };
  }

  getTableMetaResponse(table: VuuTable): VuuTableMetaResponse | undefined {
    const metadata = this.getTableMetadata(table);
    if (!metadata) {
      return undefined;
    }

    return {
      type: "TABLE_META_RESP",
      table,
      columns: metadata.columns,
      dataTypes: metadata.dataTypes,
      key: metadata.key,
    };
  }

  hasTable(table: VuuTable): boolean {
    const key = this.getTableKey(table);
    return this.tables.has(key);
  }

  private getTableKey(table: VuuTable): string {
    return `${table.module}:${table.table}`;
  }
}

