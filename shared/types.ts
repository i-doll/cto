// Command types supported by the bridge
export type CommandType =
  | "open_tab_group"
  | "list_tab_groups"
  | "add_tabs_to_group"
  | "close_tab_group"
  | "remove_tabs_from_group";

// Tab group colors supported by Chrome
export type TabGroupColor =
  | "grey"
  | "blue"
  | "red"
  | "yellow"
  | "green"
  | "pink"
  | "purple"
  | "cyan"
  | "orange";

// Per-command parameter interfaces
export interface OpenTabGroupParams {
  urls: string[];
  title: string;
  color?: TabGroupColor;
  active?: boolean;
}

export interface ListTabGroupsParams {
  title?: string;
  color?: TabGroupColor;
}

export interface AddTabsToGroupParams {
  groupId: number;
  urls: string[];
}

export interface CloseTabGroupParams {
  groupId: number;
}

export interface RemoveTabsFromGroupParams {
  groupId: number;
  tabIds?: number[];
  urlPatterns?: string[];
}

// Map from command to its params
export interface CommandParamMap {
  open_tab_group: OpenTabGroupParams;
  list_tab_groups: ListTabGroupsParams;
  add_tabs_to_group: AddTabsToGroupParams;
  close_tab_group: CloseTabGroupParams;
  remove_tabs_from_group: RemoveTabsFromGroupParams;
}

// Bridge request envelope
export interface BridgeRequest<C extends CommandType = CommandType> {
  id: string;
  command: C;
  params: CommandParamMap[C];
}

// Bridge response envelope
export interface BridgeResponse<T = unknown> {
  id: string;
  success: boolean;
  data?: T;
  error?: string;
}

// Response data types
export interface TabInfo {
  id: number;
  url: string;
  title: string;
  active: boolean;
  groupId: number;
}

export interface TabGroupInfo {
  id: number;
  title: string;
  color: TabGroupColor;
  collapsed: boolean;
  tabs: TabInfo[];
}

export interface OpenTabGroupResult {
  groupId: number;
  tabIds: number[];
}

export interface ListTabGroupsResult {
  groups: TabGroupInfo[];
}

export interface AddTabsToGroupResult {
  groupId: number;
  tabIds: number[];
}

export interface CloseTabGroupResult {
  closedTabIds: number[];
}

export interface RemoveTabsFromGroupResult {
  ungroupedTabIds: number[];
}
