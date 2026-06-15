const MATERIAL_COMMUNITY_ICON_ALIASES: Record<string, string> = {
  'map-marker-clock': 'map-clock',
};

export function materialCommunityIconName(name: string) {
  return MATERIAL_COMMUNITY_ICON_ALIASES[name] ?? name;
}
