import {
  clone,
  isNil,
  isNotEmpty,
  mergeDeepRight,
  symmetricDifference,
} from 'ramda';

export type DisplaySettings = {
  hideRowImages: boolean;
  hideRowText: boolean;

  hideObjectImages: boolean;
  hideObjectScores: boolean;
  hideObjectRequirements: boolean;
  hideObjectRequirementStatus: boolean;
  hideObjectRequirementMore: boolean;
  hideObjectText: boolean;
  showObjectControls: 'auto' | 'always' | 'never';
  showObjectOverflow: boolean;
  showObjectAddons: boolean;

  hideDisabledAddons: boolean;

  hideAddonRequirements: boolean;
  hideAddonText: boolean;
};

export type DisplaySettingsValue =
  | { type: 'custom'; settings: DisplaySettings }
  | { type: 'preset'; name: string };

export const DefaultDisplaySettings: DisplaySettings = Object.freeze({
  hideRowImages: false,
  hideRowText: false,
  hideObjectImages: false,
  hideObjectScores: false,
  hideObjectRequirements: false,
  hideObjectRequirementStatus: false,
  hideObjectRequirementMore: false,
  hideObjectText: false,
  showObjectControls: 'auto',
  showObjectOverflow: false,
  showObjectAddons: false,
  hideDisabledAddons: false,
  hideAddonRequirements: false,
  hideAddonText: false,
});

export const DisplaySettingsPresets: Record<
  string,
  DisplaySettings & { name: string }
> = Object.freeze({
  default: Object.freeze({
    name: 'Default',
    ...DefaultDisplaySettings,
  }),
  extended: Object.freeze({
    name: 'Extended',
    ...DefaultDisplaySettings,
    showObjectControls: 'never',
    showObjectOverflow: true,
    showObjectAddons: true,
  }),
  minimal: Object.freeze({
    name: 'Minimal',
    hideRowImages: true,
    hideRowText: true,
    hideObjectImages: true,
    hideObjectScores: false,
    hideObjectRequirements: false,
    hideObjectRequirementStatus: false,
    hideObjectRequirementMore: false,
    hideObjectText: true,
    showObjectControls: 'always',
    showObjectOverflow: false,
    showObjectAddons: false,
    hideDisabledAddons: false,
    hideAddonRequirements: false,
    hideAddonText: true,
  }),
});

export function resolveDisplaySettings(
  value: DisplaySettingsValue,
  overrides?: Partial<DisplaySettings>,
): DisplaySettings {
  const base =
    value.type === 'preset'
      ? DisplaySettingsPresets[value.name]
      : value.settings;

  return mergeDeepRight<DisplaySettings, Partial<DisplaySettings>>(
    base,
    overrides ?? {},
  );
}

/** Repairs values persisted by older versions of the app. */
export function repairDisplaySettings(
  value: DisplaySettingsValue,
): DisplaySettingsValue {
  const repaired: any = { ...value };

  if (repaired.type === 'custom') {
    // Strip leaked keys from deep merge (e.g. 'name' from preset initial state)
    delete repaired.name;

    // Ensure settings keys match the expected shape
    const invalid =
      isNil(repaired.settings) ||
      isNotEmpty(
        symmetricDifference(
          Object.keys(repaired.settings),
          Object.keys(DefaultDisplaySettings),
        ),
      );
    if (invalid) {
      return { type: 'custom', settings: clone(DefaultDisplaySettings) };
    }
  } else if (repaired.type === 'preset') {
    // Strip leaked keys from deep merge (e.g. 'settings' from custom state)
    delete repaired.settings;
  }

  return repaired;
}
