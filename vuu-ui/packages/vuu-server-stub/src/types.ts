import type {
  VuuClientMessage,
  VuuServerMessage,
  VuuTable,
  VuuTableMetaResponse,
  VuuViewportCreateSuccessResponse,
  VuuRange,
  VuuColumns,
  VuuSort,
  VuuFilter,
  VuuGroupBy,
  VuuAggregation,
  VuuRow,
  VuuDataRow,
} from "@vuu-ui/vuu-protocol-types";

export interface TableMetadata {
  columns: string[];
  dataTypes: Array<"int" | "long" | "double" | "string" | "char" | "boolean">;
  key: string;
}

export interface ViewportState {
  viewportId: string;
  table: VuuTable;
  columns: VuuColumns;
  range: VuuRange;
  sort: VuuSort;
  filterSpec: VuuFilter;
  groupBy: VuuGroupBy;
  aggregations: VuuAggregation[];
  rows: VuuDataRow[];
  selectedRows: Set<string>;
  disabled: boolean;
  suspended: boolean;
  frozen: boolean;
}

export interface SessionState {
  sessionId: string;
  token: string;
  user: string;
  viewports: Map<string, ViewportState>;
}

export interface ReceivedMessage {
  message: VuuClientMessage;
  timestamp: number;
  sessionId?: string;
}

export interface ViewportConfig {
  table: VuuTable;
  columns: VuuColumns;
  range?: VuuRange;
  sort?: VuuSort;
  filterSpec?: VuuFilter;
  groupBy?: VuuGroupBy;
  aggregations?: VuuAggregation[];
}

export type MessageMatcher = {
  type?: string;
  [key: string]: unknown;
};

