import { defineStore, storeToRefs } from 'pinia';
import * as R from 'ramda';

import {
  type DisplaySettings,
  type DisplaySettingsValue,
  repairDisplaySettings,
  resolveDisplaySettings,
} from '~/lib/viewer/displaySettings';

export const useSettingStore = defineStore(
  'viewer-settings',
  () => {
    const showDisabledAddonsInBackpack = ref<boolean>(false);
    const hideImagesInBackpack = ref<boolean>(false);
    const hideTextInBackpack = ref<boolean>(false);
    const lockBackpackObjects = ref<boolean>(true);
    const fullWidthBackpack = ref<boolean>(false);
    const loadProjectOnStartup = ref<string>('');
    const lightThemeUI = ref<boolean>(false);
    const hideRemoteImages = ref<boolean>(false);
    const displaySettings = ref<DisplaySettingsValue>({
      type: 'preset',
      name: 'default',
    });

    watch(displaySettings, (newVal, oldValue) => {
      console.log(
        `displaySettings changed from ${JSON.stringify(oldValue)} to ${JSON.stringify(newVal)}`,
      );
    });

    const hasPreference = (): boolean => {
      return R.isNotEmpty(loadProjectOnStartup.value);
    };

    const resolve = (overrides?: Partial<DisplaySettings>): DisplaySettings =>
      resolveDisplaySettings(displaySettings.value, overrides);

    return {
      showDisabledAddonsInBackpack,
      hideImagesInBackpack,
      hideTextInBackpack,
      lockBackpackObjects,
      fullWidthBackpack,
      loadProjectOnStartup,
      lightThemeUI,
      hideRemoteImages,
      displaySettings,
      resolveDisplaySettings: resolve,
      hasPreference,
    };
  },
  {
    persist: {
      storage: {
        getItem: (key: string) => {
          const data = localStorage.getItem(key);
          console.log(`getItem: ${key}`, data);
          return data;
        },
        setItem: (key: string, value: string) => {
          console.log(`setItem: ${key}`, value);
          localStorage.setItem(key, value);
        },
      },
      afterHydrate: (ctx) => {
        ctx.store.displaySettings = repairDisplaySettings(
          ctx.store.displaySettings,
        );
      },
    },
  },
);

export const useSettingRefs = () => storeToRefs(useSettingStore());
