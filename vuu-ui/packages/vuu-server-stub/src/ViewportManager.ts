import type {
  VuuTable,
  VuuRange,
  VuuColumns,
  VuuSort,
  VuuFilter,
  VuuGroupBy,
  VuuAggregation,
  VuuDataRow,
  VuuRow,
} from "@vuu-ui/vuu-protocol-types";
import type { ViewportState, ViewportConfig } from "./types";

export class ViewportManager {
  private viewports = new Map<string, ViewportState>();
  private viewportIdCounter = 0;

  createViewport(
    sessionId: string,
    config: ViewportConfig,
  ): ViewportState {
    const viewportId = this.generateViewportId();
    const viewport: ViewportState = {
      viewportId,
      table: config.table,
      columns: config.columns,
      range: config.range || { from: 0, to: 20 },
      sort: config.sort || { sortDefs: [] },
      filterSpec: config.filterSpec || { filter: "" },
      groupBy: config.groupBy || [],
      aggregations: config.aggregations || [],
      rows: [],
      selectedRows: new Set(),
      disabled: false,
      suspended: false,
      frozen: false,
    };
    this.viewports.set(viewportId, viewport);
    return viewport;
  }

  getViewport(viewportId: string): ViewportState | undefined {
    return this.viewports.get(viewportId);
  }

  updateViewportRange(viewportId: string, range: VuuRange): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.range = range;
    return true;
  }

  updateViewportColumns(viewportId: string, columns: VuuColumns): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.columns = columns;
    return true;
  }

  updateViewportSort(viewportId: string, sort: VuuSort): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.sort = sort;
    return true;
  }

  updateViewportFilter(viewportId: string, filterSpec: VuuFilter): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.filterSpec = filterSpec;
    return true;
  }

  updateViewportGroupBy(viewportId: string, groupBy: VuuGroupBy): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.groupBy = groupBy;
    return true;
  }

  updateViewportAggregations(
    viewportId: string,
    aggregations: VuuAggregation[],
  ): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.aggregations = aggregations;
    return true;
  }

  setViewportRows(viewportId: string, rows: VuuDataRow[]): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.rows = rows;
    return true;
  }

  addViewportRows(viewportId: string, rows: VuuDataRow[]): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.rows.push(...rows);
    return true;
  }

  selectRow(viewportId: string, rowKey: string): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.selectedRows.add(rowKey);
    return true;
  }

  deselectRow(viewportId: string, rowKey: string): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.selectedRows.delete(rowKey);
    return true;
  }

  selectAllRows(viewportId: string): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.rows.forEach((row) => {
      // Assuming row[0] is the key - this may need adjustment based on actual row structure
      const rowKey = String(row[0]);
      viewport.selectedRows.add(rowKey);
    });
    return true;
  }

  deselectAllRows(viewportId: string): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.selectedRows.clear();
    return true;
  }

  setViewportDisabled(viewportId: string, disabled: boolean): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.disabled = disabled;
    return true;
  }

  setViewportSuspended(viewportId: string, suspended: boolean): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.suspended = suspended;
    return true;
  }

  setViewportFrozen(viewportId: string, frozen: boolean): boolean {
    const viewport = this.viewports.get(viewportId);
    if (!viewport) {
      return false;
    }
    viewport.frozen = frozen;
    return true;
  }

  removeViewport(viewportId: string): boolean {
    return this.viewports.delete(viewportId);
  }

  getAllViewports(): ViewportState[] {
    return Array.from(this.viewports.values());
  }

  private generateViewportId(): string {
    this.viewportIdCounter++;
    return `vp-${this.viewportIdCounter}-${Date.now()}`;
  }
}

