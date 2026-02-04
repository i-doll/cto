import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ExtensionBridge } from "./bridge.js";

const TAB_GROUP_COLORS = [
  "grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange",
] as const;

export function registerTools(server: McpServer, bridge: ExtensionBridge): void {
  server.tool(
    "open_tab_group",
    "Open URLs in a new named Chrome tab group",
    {
      urls: z.array(z.string().url()).min(1).describe("URLs to open"),
      title: z.string().describe("Name for the tab group"),
      color: z.enum(TAB_GROUP_COLORS).optional().describe("Tab group color"),
      active: z.boolean().optional().default(true).describe("Whether to activate the first tab"),
    },
    async (params) => {
      const response = await bridge.send("open_tab_group", params);
      if (!response.success) {
        return { content: [{ type: "text", text: response.error ?? "Unknown error" }], isError: true };
      }
      const data = response.data as { groupId: number; tabIds: number[] };
      return {
        content: [{
          type: "text",
          text: `Created tab group "${params.title}" (id: ${data.groupId}) with ${data.tabIds.length} tab(s)`,
        }],
      };
    }
  );

  server.tool(
    "list_tab_groups",
    "List existing Chrome tab groups with their tabs",
    {
      title: z.string().optional().describe("Filter by group title"),
      color: z.enum(TAB_GROUP_COLORS).optional().describe("Filter by group color"),
    },
    async (params) => {
      const response = await bridge.send("list_tab_groups", params);
      if (!response.success) {
        return { content: [{ type: "text", text: response.error ?? "Unknown error" }], isError: true };
      }
      const data = response.data as { groups: Array<{ id: number; title: string; color: string; collapsed: boolean; tabs: Array<{ id: number; url: string; title: string }> }> };
      if (data.groups.length === 0) {
        return { content: [{ type: "text", text: "No tab groups found" }] };
      }
      const lines = data.groups.map((g) => {
        const tabList = g.tabs.map((t) => `    - [${t.id}] ${t.title} (${t.url})`).join("\n");
        return `Group "${g.title}" (id: ${g.id}, color: ${g.color}, collapsed: ${g.collapsed})\n${tabList}`;
      });
      return { content: [{ type: "text", text: lines.join("\n\n") }] };
    }
  );

  server.tool(
    "add_tabs_to_group",
    "Add new tabs (by URL) to an existing Chrome tab group",
    {
      groupId: z.number().int().describe("ID of the target tab group"),
      urls: z.array(z.string().url()).min(1).describe("URLs to add"),
    },
    async (params) => {
      const response = await bridge.send("add_tabs_to_group", params);
      if (!response.success) {
        return { content: [{ type: "text", text: response.error ?? "Unknown error" }], isError: true };
      }
      const data = response.data as { groupId: number; tabIds: number[] };
      return {
        content: [{
          type: "text",
          text: `Added ${data.tabIds.length} tab(s) to group ${data.groupId}`,
        }],
      };
    }
  );

  server.tool(
    "close_tab_group",
    "Close all tabs in a Chrome tab group (removes the group)",
    {
      groupId: z.number().int().describe("ID of the tab group to close"),
    },
    async (params) => {
      const response = await bridge.send("close_tab_group", params);
      if (!response.success) {
        return { content: [{ type: "text", text: response.error ?? "Unknown error" }], isError: true };
      }
      const data = response.data as { closedTabIds: number[] };
      return {
        content: [{
          type: "text",
          text: `Closed ${data.closedTabIds.length} tab(s) from group ${params.groupId}`,
        }],
      };
    }
  );

  server.tool(
    "remove_tabs_from_group",
    "Ungroup tabs from a Chrome tab group without closing them",
    {
      groupId: z.number().int().describe("ID of the tab group"),
      tabIds: z.array(z.number().int()).optional().describe("Specific tab IDs to ungroup"),
      urlPatterns: z.array(z.string()).optional().describe("URL patterns to match tabs to ungroup"),
    },
    async (params) => {
      const response = await bridge.send("remove_tabs_from_group", params);
      if (!response.success) {
        return { content: [{ type: "text", text: response.error ?? "Unknown error" }], isError: true };
      }
      const data = response.data as { ungroupedTabIds: number[] };
      return {
        content: [{
          type: "text",
          text: `Ungrouped ${data.ungroupedTabIds.length} tab(s) from group ${params.groupId}`,
        }],
      };
    }
  );
}
