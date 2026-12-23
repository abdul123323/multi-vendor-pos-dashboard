import { API_CONFIG } from '@/api/config';
import { realSettingsService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getBusinessId } from './session';
import { defaultSettings } from '@/mock-data/generators';

const mock = {
  async get() {
    await delay(120);
    const id = getBusinessId();
    const s = db.find('settings', id);
    if (s) return s;
    return db.insert('settings', defaultSettings(db.find('businesses', id)));
  },
  /** Update one settings section, e.g. update('receipt', {...}) */
  async update(section, data) {
    await delay(350);
    const id = getBusinessId();
    return db.update('settings', id, (s) => ({ ...s, [section]: { ...(s[section] || {}), ...data } }));
  },
};

export const settingsService = API_CONFIG.useMock ? mock : realSettingsService;
