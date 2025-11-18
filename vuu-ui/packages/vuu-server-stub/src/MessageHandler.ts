import type {
  VuuClientMessage,
  VuuServerMessage,
  VuuLoginRequest,
  VuuViewportCreateRequest,
  VuuViewportChangeRequest,
  VuuViewportRangeRequest,
  VuuViewportRemoveRequest,
  VuuViewportDisableRequest,
  VuuViewportEnableRequest,
  VuuViewportFreezeRequest,
  VuuViewportUnfreezeRequest,
  VuuTableListRequest,
  VuuTableMetaRequest,
  SelectRequest,
  VuuRpcRequest,
  VuuViewportMenusRequest,
  VuuViewportVisualLinksRequest,
  VuuCreateVisualLink,
  VuuRemoveVisualLink,
} from "@vuu-ui/vuu-protocol-types";
import { TableRegistry } from "./TableRegistry";
import { SessionManager } from "./SessionManager";
import { ViewportManager } from "./ViewportManager";
import type { ReceivedMessage } from "./types";

export type MessageHandlerCallback = (
  message: VuuServerMessage,
  sessionId: string,
) => void;

export class MessageHandler {
  private tableRegistry: TableRegistry;
  private sessionManager: SessionManager;
  private viewportManager: ViewportManager;
  private sendResponse: MessageHandlerCallback;
  private receivedMessages: ReceivedMessage[] = [];

  constructor(
    tableRegistry: TableRegistry,
    sessionManager: SessionManager,
    viewportManager: ViewportManager,
    sendResponse: MessageHandlerCallback,
  ) {
    this.tableRegistry = tableRegistry;
    this.sessionManager = sessionManager;
    this.viewportManager = viewportManager;
    this.sendResponse = sendResponse;
  }

  handleMessage(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    // Store received message
    this.receivedMessages.push({
      message,
      timestamp: Date.now(),
      sessionId,
    });

    const { body } = message;

    switch (body.type) {
      case "AUTH":
        this.handleAuth(message);
        break;
      case "LOGIN":
        this.handleLogin(message);
        break;
      case "HB_RESP":
        // Heartbeat response - no action needed, just acknowledge
        break;
      case "GET_TABLE_LIST":
        this.handleGetTableList(message);
        break;
      case "GET_TABLE_META":
        this.handleGetTableMeta(message);
        break;
      case "CREATE_VP":
        this.handleCreateViewport(message, sessionId);
        break;
      case "CHANGE_VP":
        this.handleChangeViewport(message, sessionId);
        break;
      case "CHANGE_VP_RANGE":
        this.handleChangeViewportRange(message, sessionId);
        break;
      case "REMOVE_VP":
        this.handleRemoveViewport(message, sessionId);
        break;
      case "DISABLE_VP":
        this.handleDisableViewport(message, sessionId);
        break;
      case "ENABLE_VP":
        this.handleEnableViewport(message, sessionId);
        break;
      case "SELECT_ROW":
      case "DESELECT_ROW":
      case "SELECT_ROW_RANGE":
      case "SELECT_ALL":
      case "DESELECT_ALL":
        this.handleSelect(message, sessionId);
        break;
      case "GET_VIEW_PORT_MENUS":
        this.handleGetViewportMenus(message, sessionId);
        break;
      case "GET_VP_VISUAL_LINKS":
        this.handleGetVisualLinks(message, sessionId);
        break;
      case "OPEN_TREE_NODE":
        this.handleOpenTreeNode(message, sessionId);
        break;
      case "CLOSE_TREE_NODE":
        this.handleCloseTreeNode(message, sessionId);
        break;
      case "CREATE_VISUAL_LINK":
        this.handleCreateVisualLink(message, sessionId);
        break;
      case "REMOVE_VISUAL_LINK":
        this.handleRemoveVisualLink(message, sessionId);
        break;
      case "RPC_REQUEST":
      case "VIEW_PORT_MENUS_SELECT_RPC":
      case "VIEW_PORT_MENU_TABLE_RPC":
      case "VIEW_PORT_MENU_ROW_RPC":
      case "VIEW_PORT_MENU_CELL_RPC":
      case "VP_EDIT_CELL_RPC":
      case "VP_EDIT_ROW_RPC":
      case "VP_EDIT_ADD_ROW_RPC":
      case "VP_EDIT_DELETE_ROW_RPC":
      case "VP_EDIT_SUBMIT_FORM_RPC":
        this.handleRpc(message, sessionId);
        break;
      default:
        // Handle FREEZE_VP/UNFREEZE_VP which exist in protocol but not in ClientMessageBody type
        const messageType = (body as { type: string }).type;
        if (messageType === "FREEZE_VP") {
          this.handleFreezeViewport(message, sessionId);
        } else if (messageType === "UNFREEZE_VP") {
          this.handleUnfreezeViewport(message, sessionId);
        } else {
          console.warn(`Unhandled message type: ${messageType}`);
        }
        break;
    }
  }

  private handleAuth(message: VuuClientMessage): void {
    // AUTH is typically handled before WebSocket connection
    // For stub purposes, we can create a session directly
    // The token will be used in subsequent LOGIN request
    // No response needed for AUTH in WebSocket context
  }

  private handleLogin(message: VuuClientMessage): void {
    const loginBody = message.body as VuuLoginRequest;
    const session = this.sessionManager.createSession(
      loginBody.token,
      loginBody.user,
    );

    this.sendResponse(
      {
        body: {
          type: "LOGIN_SUCCESS",
          token: session.token,
          vuuServerId: "vuu-server-stub",
        },
        module: message.module,
        requestId: message.requestId,
        sessionId: session.sessionId,
        token: session.token,
        user: session.user,
      },
      session.sessionId,
    );
  }

  private handleGetTableList(message: VuuClientMessage): void {
    const response = this.tableRegistry.getTableList();
    this.sendResponse(
      {
        body: response,
        module: message.module,
        requestId: message.requestId,
        sessionId: message.sessionId,
        token: message.token,
        user: message.user,
      },
      message.sessionId,
    );
  }

  private handleGetTableMeta(message: VuuClientMessage): void {
    const metaBody = message.body as VuuTableMetaRequest;
    const response = this.tableRegistry.getTableMetaResponse(metaBody.table);

    if (response) {
      this.sendResponse(
        {
          body: response,
          module: message.module,
          requestId: message.requestId,
          sessionId: message.sessionId,
          token: message.token,
          user: message.user,
        },
        message.sessionId,
      );
    } else {
      this.sendError(
        message,
        `Table ${metaBody.table.module}:${metaBody.table.table} not found`,
      );
    }
  }

  private handleCreateViewport(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const session = this.sessionManager.getSession(sessionId);
    if (!session) {
      this.sendError(message, "Session not found");
      return;
    }

    const createBody = message.body as VuuViewportCreateRequest;

    // Check if table exists
    if (!this.tableRegistry.hasTable(createBody.table)) {
      this.sendResponse(
        {
          body: {
            type: "CREATE_VP_REJECT",
            table: `${createBody.table.module}:${createBody.table.table}`,
            viewPortId: "",
            aggregations: createBody.aggregations,
            columns: createBody.columns,
            filterSpec: createBody.filterSpec,
            groupBy: createBody.groupBy,
            range: createBody.range,
            sort: createBody.sort,
          },
          module: message.module,
          requestId: message.requestId,
          sessionId,
          token: message.token,
          user: message.user,
        },
        sessionId,
      );
      return;
    }

    const viewport = this.viewportManager.createViewport(sessionId, {
      table: createBody.table,
      columns: createBody.columns,
      range: createBody.range,
      sort: createBody.sort,
      filterSpec: createBody.filterSpec,
      groupBy: createBody.groupBy,
      aggregations: createBody.aggregations,
    });

    session.viewports.set(viewport.viewportId, viewport);

    this.sendResponse(
      {
        body: {
          type: "CREATE_VP_SUCCESS",
          table: `${createBody.table.module}:${createBody.table.table}`,
          viewPortId: viewport.viewportId,
          aggregations: viewport.aggregations,
          columns: viewport.columns,
          filterSpec: viewport.filterSpec,
          groupBy: viewport.groupBy,
          range: viewport.range,
          sort: viewport.sort,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleChangeViewport(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const changeBody = message.body as VuuViewportChangeRequest;
    const viewport = this.viewportManager.getViewport(changeBody.viewPortId);

    if (!viewport) {
      this.sendError(message, `Viewport ${changeBody.viewPortId} not found`);
      return;
    }

    this.viewportManager.updateViewportColumns(
      changeBody.viewPortId,
      changeBody.columns,
    );
    this.viewportManager.updateViewportSort(
      changeBody.viewPortId,
      changeBody.sort,
    );
    this.viewportManager.updateViewportFilter(
      changeBody.viewPortId,
      changeBody.filterSpec,
    );
    this.viewportManager.updateViewportGroupBy(
      changeBody.viewPortId,
      changeBody.groupBy,
    );
    this.viewportManager.updateViewportAggregations(
      changeBody.viewPortId,
      changeBody.aggregations,
    );

    this.sendResponse(
      {
        body: {
          type: "CHANGE_VP_SUCCESS",
          viewPortId: changeBody.viewPortId,
          aggregations: changeBody.aggregations,
          columns: changeBody.columns,
          filterSpec: changeBody.filterSpec,
          groupBy: changeBody.groupBy,
          sort: changeBody.sort,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleChangeViewportRange(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const rangeBody = message.body as VuuViewportRangeRequest;
    const success = this.viewportManager.updateViewportRange(
      rangeBody.viewPortId,
      { from: rangeBody.from, to: rangeBody.to },
    );

    if (!success) {
      this.sendError(message, `Viewport ${rangeBody.viewPortId} not found`);
      return;
    }

    this.sendResponse(
      {
        body: {
          type: "CHANGE_VP_RANGE_SUCCESS",
          viewPortId: rangeBody.viewPortId,
          from: rangeBody.from,
          to: rangeBody.to,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleRemoveViewport(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const removeBody = message.body as VuuViewportRemoveRequest;
    const session = this.sessionManager.getSession(sessionId);
    if (session) {
      session.viewports.delete(removeBody.viewPortId);
    }
    this.viewportManager.removeViewport(removeBody.viewPortId);

    this.sendResponse(
      {
        body: {
          type: "REMOVE_VP_SUCCESS",
          viewPortId: removeBody.viewPortId,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleDisableViewport(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const disableBody = message.body as VuuViewportDisableRequest;
    this.viewportManager.setViewportDisabled(disableBody.viewPortId, true);

    this.sendResponse(
      {
        body: {
          type: "DISABLE_VP_SUCCESS",
          viewPortId: disableBody.viewPortId,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleEnableViewport(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const enableBody = message.body as VuuViewportEnableRequest;
    this.viewportManager.setViewportDisabled(enableBody.viewPortId, false);

    this.sendResponse(
      {
        body: {
          type: "ENABLE_VP_SUCCESS",
          viewPortId: enableBody.viewPortId,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleFreezeViewport(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    // FREEZE_VP not in ClientMessageBody type, use type assertion
    const freezeBody = message.body as unknown as VuuViewportFreezeRequest;
    this.viewportManager.setViewportFrozen(freezeBody.viewPortId, true);

    // FREEZE_VP_SUCCESS not in ServerMessageBody type, use type assertion
    this.sendResponse(
      {
        body: {
          type: "FREEZE_VP_SUCCESS",
          viewPortId: freezeBody.viewPortId,
        } as any,
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleUnfreezeViewport(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    // UNFREEZE_VP not in ClientMessageBody type, use type assertion
    const unfreezeBody = message.body as unknown as VuuViewportUnfreezeRequest;
    this.viewportManager.setViewportFrozen(unfreezeBody.viewPortId, false);

    // UNFREEZE_VP_SUCCESS not in ServerMessageBody type, use type assertion
    this.sendResponse(
      {
        body: {
          type: "UNFREEZE_VP_SUCCESS",
          viewPortId: unfreezeBody.viewPortId,
        } as any,
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleSelect(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const selectBody = message.body as SelectRequest;
    const viewport = this.viewportManager.getViewport(selectBody.vpId);

    if (!viewport) {
      this.sendError(message, `Viewport ${selectBody.vpId} not found`);
      return;
    }

    let success = false;
    let selectedRowCount = viewport.selectedRows.size;

    switch (selectBody.type) {
      case "SELECT_ROW":
        success = this.viewportManager.selectRow(
          selectBody.vpId,
          selectBody.rowKey,
        );
        selectedRowCount = viewport.selectedRows.size;
        this.sendResponse(
          {
            body: {
              type: "SELECT_ROW_SUCCESS",
              vpId: selectBody.vpId,
              selectedRowCount,
            },
            module: message.module,
            requestId: message.requestId,
            sessionId,
            token: message.token,
            user: message.user,
          },
          sessionId,
        );
        break;
      case "DESELECT_ROW":
        success = this.viewportManager.deselectRow(
          selectBody.vpId,
          selectBody.rowKey,
        );
        selectedRowCount = viewport.selectedRows.size;
        this.sendResponse(
          {
            body: {
              type: "DESELECT_ROW_SUCCESS",
              vpId: selectBody.vpId,
              selectedRowCount,
            },
            module: message.module,
            requestId: message.requestId,
            sessionId,
            token: message.token,
            user: message.user,
          },
          sessionId,
        );
        break;
      case "SELECT_ROW_RANGE":
        if (selectBody.type === "SELECT_ROW_RANGE") {
          // Select all rows in range
          const fromIndex = viewport.rows.findIndex(
            (row) => String(row[0]) === selectBody.fromRowKey
          );
          const toIndex = viewport.rows.findIndex(
            (row) => String(row[0]) === selectBody.toRowKey
          );
          if (fromIndex >= 0 && toIndex >= 0) {
            const start = Math.min(fromIndex, toIndex);
            const end = Math.max(fromIndex, toIndex);
            for (let i = start; i <= end; i++) {
              const rowKey = String(viewport.rows[i][0]);
              this.viewportManager.selectRow(selectBody.vpId, rowKey);
            }
          }
          selectedRowCount = viewport.selectedRows.size;
          this.sendResponse(
            {
              body: {
                type: "SELECT_ROW_RANGE_SUCCESS",
                vpId: selectBody.vpId,
                selectedRowCount,
              },
              module: message.module,
              requestId: message.requestId,
              sessionId,
              token: message.token,
              user: message.user,
            },
            sessionId,
          );
        }
        break;
      case "SELECT_ALL":
        success = this.viewportManager.selectAllRows(selectBody.vpId);
        selectedRowCount = viewport.selectedRows.size;
        this.sendResponse(
          {
            body: {
              type: "SELECT_ALL_SUCCESS",
              vpId: selectBody.vpId,
              selectedRowCount,
            },
            module: message.module,
            requestId: message.requestId,
            sessionId,
            token: message.token,
            user: message.user,
          },
          sessionId,
        );
        break;
      case "DESELECT_ALL":
        success = this.viewportManager.deselectAllRows(selectBody.vpId);
        this.sendResponse(
          {
            body: {
              type: "DESELECT_ALL_SUCCESS",
              vpId: selectBody.vpId,
            },
            module: message.module,
            requestId: message.requestId,
            sessionId,
            token: message.token,
            user: message.user,
          },
          sessionId,
        );
        break;
    }
  }

  private handleGetViewportMenus(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const menusBody = message.body as VuuViewportMenusRequest;
    // Stub returns empty menu - can be extended for testing
    this.sendResponse(
      {
        body: {
          type: "VIEW_PORT_MENUS_RESP",
          vpId: menusBody.vpId,
          menu: {
            name: "root",
            menus: [],
          },
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleGetVisualLinks(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const linksBody = message.body as VuuViewportVisualLinksRequest;
    // Stub returns empty links - can be extended for testing
    this.sendResponse(
      {
        body: {
          type: "VP_VISUAL_LINKS_RESP",
          vpId: linksBody.vpId,
          links: [],
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleOpenTreeNode(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    this.sendResponse(
      {
        body: {
          type: "OPEN_TREE_SUCCESS",
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleCloseTreeNode(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    this.sendResponse(
      {
        body: {
          type: "CLOSE_TREE_SUCCESS",
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleCreateVisualLink(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const linkBody = message.body as VuuCreateVisualLink;
    this.sendResponse(
      {
        body: {
          type: "CREATE_VISUAL_LINK_SUCCESS",
          childVpId: linkBody.childVpId,
          childColumnName: linkBody.childColumnName,
          parentVpId: linkBody.parentVpId,
          parentColumnName: linkBody.parentColumnName,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleRemoveVisualLink(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    const linkBody = message.body as VuuRemoveVisualLink;
    this.sendResponse(
      {
        body: {
          type: "REMOVE_VISUAL_LINK_SUCCESS",
          childVpId: linkBody.childVpId,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId,
        token: message.token,
        user: message.user,
      },
      sessionId,
    );
  }

  private handleRpc(
    message: VuuClientMessage,
    sessionId?: string,
  ): void {
    if (!sessionId) {
      this.sendError(message, "No session ID");
      return;
    }

    // Stub RPC handler - returns success with no action
    // Can be extended for testing specific RPC calls
    const body = message.body as VuuRpcRequest;
    const rpcName =
      "rpcName" in body ? (body as { rpcName: string }).rpcName : "unknown";
    const vpId =
      "vpId" in body ? (body as { vpId: string }).vpId : undefined;

    if (vpId) {
      // Menu RPC
      this.sendResponse(
        {
          body: {
            type: "VIEW_PORT_MENU_RESP",
            vpId,
            rpcName,
            action: {
              type: "NO_ACTION",
            },
          },
          module: message.module,
          requestId: message.requestId,
          sessionId,
          token: message.token,
          user: message.user,
        },
        sessionId,
      );
    } else {
      // Service RPC
      this.sendResponse(
        {
          body: {
            type: "RPC_RESPONSE",
            rpcName: rpcName as any,
            result: {
              type: "SUCCESS_RESULT",
              data: {},
            },
            action: null,
            error: null,
          },
          module: message.module,
          requestId: message.requestId,
          sessionId,
          token: message.token,
          user: message.user,
        },
        sessionId,
      );
    }
  }

  private sendError(message: VuuClientMessage, errorMsg: string): void {
    this.sendResponse(
      {
        body: {
          type: "ERROR",
          msg: errorMsg,
        },
        module: message.module,
        requestId: message.requestId,
        sessionId: message.sessionId,
        token: message.token,
        user: message.user,
      },
      message.sessionId || "",
    );
  }

  getReceivedMessages(): ReceivedMessage[] {
    return [...this.receivedMessages];
  }

  clearMessages(): void {
    this.receivedMessages = [];
  }
}

