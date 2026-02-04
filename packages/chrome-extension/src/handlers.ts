import type {
  CommandType,
  OpenTabGroupParams,
  ListTabGroupsParams,
  AddTabsToGroupParams,
  CloseTabGroupParams,
  RemoveTabsFromGroupParams,
  TabInfo,
  TabGroupInfo,
  TabGroupColor,
  OpenTabGroupResult,
  ListTabGroupsResult,
  AddTabsToGroupResult,
  CloseTabGroupResult,
  RemoveTabsFromGroupResult,
} from "shared";

type HandlerMap = {
  [C in CommandType]: (params: never) => Promise<unknown>;
};

function tabToInfo(tab: chrome.tabs.Tab): TabInfo {
  return {
    id: tab.id!,
    url: tab.url ?? "",
    title: tab.title ?? "",
    active: tab.active,
    groupId: tab.groupId,
  };
}

async function handleOpenTabGroup(params: OpenTabGroupParams): Promise<OpenTabGroupResult> {
  const { urls, title, color, active } = params;

  // Create all tabs (in the current window)
  const tabs = await Promise.all(
    urls.map((url, i) =>
      chrome.tabs.create({ url, active: active !== false && i === 0 })
    )
  );

  const tabIds = tabs.map((t) => t.id!);

  // Group them
  const groupId = await chrome.tabs.group({ tabIds });

  // Set title and color
  await chrome.tabGroups.update(groupId, {
    title,
    color: color ?? "blue",
  });

  return { groupId, tabIds };
}

async function handleListTabGroups(params: ListTabGroupsParams): Promise<ListTabGroupsResult> {
  const query: chrome.tabGroups.QueryInfo = {};
  if (params.title !== undefined) query.title = params.title;
  if (params.color !== undefined) query.color = params.color;

  const groups = await chrome.tabGroups.query(query);

  const result: TabGroupInfo[] = await Promise.all(
    groups.map(async (g) => {
      const tabs = await chrome.tabs.query({ groupId: g.id });
      return {
        id: g.id,
        title: g.title ?? "",
        color: g.color as TabGroupColor,
        collapsed: g.collapsed,
        tabs: tabs.map(tabToInfo),
      };
    })
  );

  return { groups: result };
}

async function handleAddTabsToGroup(params: AddTabsToGroupParams): Promise<AddTabsToGroupResult> {
  const { groupId, urls } = params;

  const tabs = await Promise.all(
    urls.map((url) => chrome.tabs.create({ url, active: false }))
  );

  const tabIds = tabs.map((t) => t.id!);
  await chrome.tabs.group({ tabIds, groupId });

  return { groupId, tabIds };
}

async function handleCloseTabGroup(params: CloseTabGroupParams): Promise<CloseTabGroupResult> {
  const { groupId } = params;

  const tabs = await chrome.tabs.query({ groupId });
  const tabIds = tabs.map((t) => t.id!);
  await chrome.tabs.remove(tabIds);

  return { closedTabIds: tabIds };
}

async function handleRemoveTabsFromGroup(params: RemoveTabsFromGroupParams): Promise<RemoveTabsFromGroupResult> {
  const { groupId, tabIds, urlPatterns } = params;

  let targetTabIds: number[];

  if (tabIds && tabIds.length > 0) {
    targetTabIds = tabIds;
  } else if (urlPatterns && urlPatterns.length > 0) {
    const tabs = await chrome.tabs.query({ groupId });
    targetTabIds = tabs
      .filter((t) => {
        const url = t.url ?? "";
        return urlPatterns.some((pattern) => url.includes(pattern));
      })
      .map((t) => t.id!);
  } else {
    // Ungroup all tabs in the group
    const tabs = await chrome.tabs.query({ groupId });
    targetTabIds = tabs.map((t) => t.id!);
  }

  if (targetTabIds.length > 0) {
    await chrome.tabs.ungroup(targetTabIds);
  }

  return { ungroupedTabIds: targetTabIds };
}

const handlers: HandlerMap = {
  open_tab_group: handleOpenTabGroup as HandlerMap["open_tab_group"],
  list_tab_groups: handleListTabGroups as HandlerMap["list_tab_groups"],
  add_tabs_to_group: handleAddTabsToGroup as HandlerMap["add_tabs_to_group"],
  close_tab_group: handleCloseTabGroup as HandlerMap["close_tab_group"],
  remove_tabs_from_group: handleRemoveTabsFromGroup as HandlerMap["remove_tabs_from_group"],
};

export async function dispatch(command: CommandType, params: unknown): Promise<unknown> {
  const handler = handlers[command];
  if (!handler) {
    throw new Error(`Unknown command: ${command}`);
  }
  return handler(params as never);
}
